import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, posix } from "node:path";

const baseUrl=(process.env.JARVIS_API_URL||process.env.JARVIS_WORKER_URL||"").replace(/\/+$/,"");
const agentKey=process.env.JARVIS_AGENT_KEY||"";
const ghToken=process.env.GITHUB_TOKEN||"";
const repo=process.env.GITHUB_REPOSITORY||"";
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:180000});
const parse=(s,f)=>{try{return JSON.parse(s)}catch(e){return f}};
function redactSecrets(text){
 return String(text)
  .replace(/((?:api[_-]?key|access[_-]?token|client[_-]?secret|password)\s*[:=]\s*)["'][^"']{8,}["']/gi,'$1"[REDACTED]"')
  .replace(/(?:AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,})/g,"[REDACTED]")
  .replace(/-----BEGIN (?:RSA|OPENSSH|EC) PRIVATE KEY-----/g,"[PRIVATE KEY REDACTED]");
}
async function call(path,method,body){
 const r=await fetch(baseUrl+path,{method,headers:{authorization:"Bearer "+agentKey,"content-type":"application/json"},body:body?JSON.stringify(body):undefined});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Worker request failed");return d;
}
function allowed(path,scope){
 const p=posix.normalize(path);
 if(p.startsWith("/")||p.split("/").includes(".."))return false;
 const yes=(scope.include||[]).some(x=>p===x||p.startsWith(String(x).replace(/\/+$/,"")+"/"));
 const no=(scope.exclude||[]).some(x=>p===x||p.startsWith(String(x).replace(/\/+$/,"")+"/"));
 return yes&&!no&&!/(^|\/)(\.env|secrets|credentials|[^/]+\.pem|[^/]+\.key|wrangler\.toml)(\/|$)/i.test(p);
}
if(!baseUrl||!agentKey||!ghToken||!repo){console.log("JARVIS Builder secrets are not configured; skipping.");process.exit(0)}
let id="";
try{
 const claimed=await call("/api/builder/agent/claim","POST",{agent:"jarvis-builder"});
 if(!claimed.task){console.log("No approved JARVIS task.");process.exit(0)}
 const task=claimed.task;id=task.id;
 const scope=parse(task.scope_json,task.scope||{});
 const acceptance=parse(task.acceptance_json,task.acceptance_criteria||[]),required=parse(task.required_checks_json,task.required_checks||[]);
 if(!scope.include||!scope.include.length||!acceptance.length)throw Error("Task scope or acceptance criteria missing.");
 const files=[];
 const branch="jarvis/task-"+id.slice(0,8);
 const base=String(task.base_ref||"main");
  run("git",["fetch","origin",base]);run("git",["checkout","-B",branch,"origin/"+base]);
  const tracked=run("git",["ls-files"]).split("\n").filter(Boolean);
  let contextSize=0;
  for(const path of tracked){
   if(!allowed(path,scope))continue;
   const content=await readFile(path,"utf8").catch(e=>"");
   if(!content||content.length>=12000)continue;
   if(contextSize+content.length>150000)break;
   files.push({path,content:redactSecrets(content)});contextSize+=content.length;
   if(files.length>=25)break;
  }
 const generated=await call("/api/builder/agent/generate","POST",{task_id:id,files});
  let generatedText=String(generated.generated||"").trim();
  if(generatedText.startsWith("```")){generatedText=generatedText.slice(generatedText.indexOf("\n")+1);if(generatedText.endsWith("```"))generatedText=generatedText.slice(0,-3).trim()}
  const proposal=JSON.parse(generatedText);
  const changes=Array.isArray(proposal.files)?proposal.files:[];
  if(!Array.isArray(proposal.risks)||!Array.isArray(proposal.blockers))throw Error("Agent response did not match the required JSON contract.");
 if(proposal.blockers.length||!changes.length){await call("/api/builder/agent/report","POST",{task_id:id,status:"blocked",summary:proposal.summary||"Builder blocked.",risks:proposal.risks,blockers:proposal.blockers});process.exit(0)}
  if(changes.length>10)throw Error("Builder proposal exceeds the 10-file limit.");
 const changed=[];
 for(const file of changes){
  if(!allowed(String(file.path||""),scope)||typeof file.content!=="string"||file.content.length>80000)throw Error("Proposed file is outside scope or invalid.");
  if(/(?:AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|-----BEGIN (?:RSA|OPENSSH|EC) PRIVATE KEY-----)/.test(file.content))throw Error("Generated file contains a possible credential or private key.");
  await mkdir(dirname(file.path),{recursive:true});await writeFile(file.path,file.content,"utf8");changed.push(file.path);
 }
 const allow={
  "node --check sam-worker/src/index.js":["node",["--check","sam-worker/src/index.js"]],
  "node --check sam-web/app.js":["node",["--check","sam-web/app.js"]],
  "node --check builder-core/runner.mjs":["node",["--check","builder-core/runner.mjs"]],
  "python builder-core/tests/check-schema.py":["python",["builder-core/tests/check-schema.py"]],
  "python builder-core/tests/check-supabase.py":["python",["builder-core/tests/check-supabase.py"]],\n  "python builder-core/tests/check-supabase.py":["python",["builder-core/tests/check-supabase.py"]],
 };
 const commands=Array.from(new Set(["node --check sam-worker/src/index.js","node --check sam-web/app.js",...required.map(String)]));
 const results=[];
 for(const command of commands){
  const item=allow[command];
  if(!item){results.push({command,exit_code:null,result:"not_run",evidence:"Not in the approved check allowlist."});continue}
  try{run(item[0],item[1]);results.push({command,exit_code:0,result:"passed",evidence:"Command completed successfully."})}
  catch(e){results.push({command,exit_code:Number.isInteger(e.status)?e.status:1,result:"failed",evidence:String(e.stderr||e.stdout||e.message).slice(0,1000)})}
 }
  if(results.some(x=>x.result!=="passed")){const failed=results.some(x=>x.result==="failed");await call("/api/builder/agent/report","POST",{task_id:id,status:failed?"failed":"blocked",summary:"Automated checks did not all pass.",changed_files:changed,checks:results,risks:proposal.risks,blockers:results.filter(x=>x.result!=="passed").map(x=>x.command+": "+x.result)});process.exit(0)}
 run("git",["config","user.name","JARVIS Builder"]);run("git",["config","user.email","jarvis-builder@users.noreply.github.com"]);
 run("git",["add","--",...changed]);run("git",["commit","-m","JARVIS Builder task "+id.slice(0,8)]);run("git",["push","origin",branch]);
 const sha=run("git",["rev-parse","HEAD"]).trim();
 const prResponse=await fetch("https://api.github.com/repos/"+repo+"/pulls",{method:"POST",headers:{authorization:"Bearer "+ghToken,accept:"application/vnd.github+json","content-type":"application/json"},body:JSON.stringify({title:"JARVIS Builder: "+task.title,head:branch,base,draft:true,body:"Automated changes for review. No merge or deployment was performed."})});
 const pr=await prResponse.json();if(!prResponse.ok)throw Error(pr.message||"Could not create pull request.");
 const ciResponse=await fetch("https://api.github.com/repos/"+repo+"/actions/workflows/jarvis-builder-checks.yml/dispatches",{method:"POST",headers:{authorization:"Bearer "+ghToken,accept:"application/vnd.github+json","content-type":"application/json"},body:JSON.stringify({ref:branch})});
 if(!ciResponse.ok)risks.push("Could not dispatch the independent GitHub Actions check; inspect the repository Actions tab.");
 await call("/api/builder/agent/report","POST",{task_id:id,status:"completed",summary:proposal.summary||"Changes prepared for review.",branch,commit_sha:sha,pull_request_url:pr.html_url,changed_files:changed,checks:results,risks:proposal.risks,blockers:[]});
 console.log("JARVIS Builder completed "+id+" "+pr.html_url);
}catch(e){
 console.error("JARVIS Builder failed:",e.message);
 if(id)await call("/api/builder/agent/report","POST",{task_id:id,status:"failed",summary:"Runner failed.",risks:[],blockers:[e.message]}).catch(()=>{});
 process.exitCode=1;
}
