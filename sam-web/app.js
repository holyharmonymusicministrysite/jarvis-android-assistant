(async () => {
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let KEY='sam.operator.workspace.v1';
let state=load();
let currentUser=null;
let currentProfile=null;
const SUPABASE_URL='https://kxbcylxmgqgwgadjvbzv.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_MfRmODPJo1hQASY7UMKwfQ_cRH8q5oQ';
const supabaseClient=window.supabase?.createClient?window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY):null;
function load(){try{return {...{notes:[],records:[],tasks:[],messages:[],settings:{apiUrl:'',apiKey:''}},...JSON.parse(localStorage.getItem(KEY))}}catch{return{notes:[],records:[],tasks:[],messages:[],settings:{apiUrl:'',apiKey:''}}}}
function save(){localStorage.setItem(KEY,JSON.stringify(state));renderAll()}

function showAuth(message){$('#authGate').hidden=false;$('#appShell').hidden=true;if(message)$('#authStatus').textContent=message}
async function activateUser(user){
 if(!user)return;
 if(currentUser?.id===user.id&& !$('#appShell').hidden)return;
 currentUser=user;
 const legacyKey='sam.operator.workspace.v1';
 KEY=legacyKey+':'+user.id;
 if(!localStorage.getItem(KEY)&&localStorage.getItem(legacyKey))localStorage.setItem(KEY,localStorage.getItem(legacyKey));
 state=load();
 currentProfile=null;
 try{
  const {data}=await supabaseClient.from('jarvis_profiles').select('display_name,role').eq('id',user.id).maybeSingle();
  currentProfile=data||null;
 }catch(e){console.warn('Could not load JARVIS profile',e)}
 $('#authGate').hidden=true;
 $('#appShell').hidden=false;
 $('#userInfo').textContent=(currentProfile?.display_name||user.email||'Account')+' · '+(currentProfile?.role||'member');
 state.settings.apiUrl=state.settings.apiUrl||SUPABASE_URL+'/functions/v1/jarvis-api';
 $('#apiUrl').value=state.settings.apiUrl;

 renderAll();renderChat();
}
function deactivateUser(){
 currentUser=null;currentProfile=null;
 $('#appShell').hidden=true;
 $('#authGate').hidden=false;
 $('#userInfo').textContent='';
}
let authMode='signin';
function setAuthMode(mode){
 authMode=mode;
 const signup=mode==='signup',reset=mode==='reset';
 $('#authHeading').textContent=signup?'Create your JARVIS account':reset?'Choose a new password':'Welcome back';
 $('#authDescription').textContent=signup?'Register with your email to create a private JARVIS workspace.':reset?'Set a new password for your JARVIS account.':'Sign in to open your private JARVIS workspace.';
 $('#authNameField').hidden=!signup;
 $('#authEmailField').hidden=reset;
 $('#authName').required=signup;
 $('#authPassword').autocomplete=signup||reset?'new-password':'current-password';
 $('#authPassword').placeholder=reset?'Enter your new password':'At least 8 characters';
 $('#authSubmit').textContent=signup?'Create account':reset?'Update password':'Sign in securely';
 $('#authModeToggle').hidden=reset;
 $('#authModeToggle').textContent=signup?'I already have an account':'Create an account';
 $('#authForgot').hidden=signup||reset;
}
async function initAuth(){
 showAuth('Checking your secure JARVIS session…');
 if(!window.supabase?.createClient){showAuth('Supabase client could not load. Refresh this page when you have internet access.');return}
 if(!supabaseClient){showAuth('Supabase client could not load. Refresh this page when you have internet access.');return}
 const {data,error}=await supabaseClient.auth.getSession();
 if(error){showAuth('Session check failed: '+error.message);return}
 const recoveryLink=location.hash.includes('type=recovery')||new URLSearchParams(location.search).get('type')==='recovery';
 if(data.session?.user&&!recoveryLink)await activateUser(data.session.user);
 else if(recoveryLink){setAuthMode('reset');showAuth('Enter a new password to finish account recovery.');}
 else showAuth('Sign in or create an account to access JARVIS.');
 supabaseClient.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY'){setAuthMode('reset');showAuth('Enter a new password to finish account recovery.');return}
  if(event==='SIGNED_OUT'||!session?.user){deactivateUser();return}
  if(event==='SIGNED_IN')void activateUser(session.user);
 });
}
$('#authForm').onsubmit=async e=>{
 e.preventDefault();
 const email=$('#authEmail').value.trim();
 const password=$('#authPassword').value;
 const button=$('#authSubmit');
 button.disabled=true;button.textContent=authMode==='signup'?'Creating account…':'Signing in…';
 try{
  if(authMode==='signup'){
   const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{full_name:$('#authName').value.trim()}}});
   if(error)throw error;
   if(data.session?.user)await activateUser(data.session.user);
   else $('#authStatus').textContent='Account created. Check your email for the verification link, then return here to sign in.';
  }else if(authMode==='reset'){
   const {error}=await supabaseClient.auth.updateUser({password});
   if(error)throw error;
   await supabaseClient.auth.signOut();
   setAuthMode('signin');
   $('#authStatus').textContent='Password updated. Sign in with your new password.';
  }else{
   const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});
   if(error)throw error;
   await activateUser(data.user);
  }
 }catch(err){$('#authStatus').textContent=err.message||'Authentication failed.'}
 finally{button.disabled=false;button.textContent=authMode==='signup'?'Create account':authMode==='reset'?'Update password':'Sign in securely'}
};
$('#authModeToggle').onclick=()=>setAuthMode(authMode==='signin'?'signup':'signin');
$('#authForgot').onclick=async()=>{
 const email=$('#authEmail').value.trim();
 if(!email){$('#authStatus').textContent='Enter your email address first.';return}
 const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
 $('#authStatus').textContent=error?'Password reset failed: '+error.message:'If this email is registered, a password reset link has been sent.';
};
$('#signOutBtn').onclick=async()=>{
 const {error}=await supabaseClient.auth.signOut();
 if(error)toast('Sign out failed: '+error.message);
};

function id(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function addMessage(role,text,plan){state.messages.push({role,text,plan:plan||null});save();renderChat()}
function renderChat(){const c=$('#conversation');c.innerHTML=state.messages.map(m=>'<div class="message '+m.role+'">'+esc(m.text)+(m.plan?planHTML(m.plan):'')+'</div>').join('');c.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>act(b.dataset.action,b.dataset.id)));c.scrollTop=c.scrollHeight}
function planHTML(p){return '<div class="plan-card"><h3>Proposed action · '+esc(p.kind)+'</h3><p>'+esc(p.description)+'</p><div class="plan-actions"><button class="send-btn" data-action="approve" data-id="'+p.id+'">Approve & run</button><button class="danger-btn" data-action="reject" data-id="'+p.id+'">Reject</button></div></div>'}
function propose(kind,description,payload){const t={id:id(),kind,description,payload,status:'pending',created:new Date().toISOString()};state.tasks.unshift(t);save();return t}
function planFor(text){
const q=text.trim(),low=q.toLowerCase();
if(/^(note:|save (a )?note|remember )/.test(low)){
 const note=q.replace(/^(note:|save (a )?note:?|remember:?)/i,'').trim();
 return {kind:'Save note',description:'Save this note to JARVIS local memory: '+(note||q),payload:{type:'note',value:note||q}};
}
if(/^(search|research|look up|find information|google)\b/.test(low)){
 const term=q.replace(/^(search|research|look up|find information|google)\s*(for|about)?\s*/i,'').trim()||q;
 return {kind:'Web research',description:'Open a web search for: '+term,payload:{type:'search',value:term}};
}
if(/^(wikipedia|wiki)\b/.test(low)){
 const term=q.replace(/^(wikipedia|wiki)\s*/i,'').trim();
 return {kind:'Wikipedia lookup',description:'Fetch a short public encyclopedia summary for: '+term,payload:{type:'wiki',value:term}};
}
if(/^(create|make|build|plan|prepare)\b/.test(low)){
 return {kind:'Create project checklist',description:'Create a saved checklist from this goal: '+q,payload:{type:'checklist',value:q}};
}
if(/^(open|visit)\s+(https?:\/\/|www\.)/i.test(q)){
 const url=q.replace(/^(open|visit)\s+/i,'');
 return {kind:'Open website',description:'Open '+url,payload:{type:'url',value:url}};
}
return {kind:'Prepare work plan',description:'Break this request into a clear checklist for you to review: '+q,payload:{type:'checklist',value:q}};
}
async function send(text){if(!text.trim())return;const q=text.trim();state.messages.push({role:'user',text:q});save();renderChat();if(state.settings.apiUrl&&currentUser){state.messages.push({role:'sam',text:'JARVIS is thinking…'});save();renderChat();try{const base=state.settings.apiUrl.replace(/\/+$/,'');const {data:{session}}=await supabaseClient.auth.getSession();if(!session?.access_token)throw Error('Your secure session expired. Sign in again.');const res=await fetch(base+'/api/chat',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+session.access_token},body:JSON.stringify({message:q})});const data=await res.json();if(!res.ok)throw Error(data.error||'JARVIS API request failed');const last=state.messages[state.messages.length-1];if(last&&last.text==='JARVIS is thinking…')state.messages.pop();state.messages.push({role:'sam',text:data.reply||'No response returned.'});save();renderChat()}catch(e){const last=state.messages[state.messages.length-1];if(last&&last.text==='JARVIS is thinking…')state.messages.pop();state.messages.push({role:'sam',text:'I could not reach the JARVIS AI backend: '+e.message+'. Check Connections & WhatsApp.'});save();renderChat()}return}const p=planFor(q);const task={id:id(),...p,status:'pending',created:new Date().toISOString()};state.tasks.unshift(task);state.messages.push({role:'sam',text:'I have prepared a proposed action. Review the details and approve it before I execute anything. Connect the JARVIS AI backend in Connections & WhatsApp to enable model-powered conversations.',plan:task});save();renderChat()}
async function act(action,taskId){const t=state.tasks.find(x=>x.id===taskId);if(!t)return;if(action==='reject'){t.status='rejected';save();renderChat();toast('Action rejected');return}if(action!=='approve')return;
const p=t.payload||{};try{if(p.type==='note'){state.notes.unshift({id:id(),text:p.value,created:new Date().toISOString()});t.status='completed';toast('Note saved')}
else if(p.type==='search'){t.status='completed';window.open('https://duckduckgo.com/?q='+encodeURIComponent(p.value),'_blank','noopener');toast('Search opened in a new tab')}
else if(p.type==='url'){let u=p.value;if(u.startsWith('www.'))u='https://'+u;const parsed=new URL(u);if(!['http:','https:'].includes(parsed.protocol))throw Error('Only web links are supported');t.status='completed';window.open(parsed.href,'_blank','noopener');toast('Website opened')}
else if(p.type==='wiki'){const res=await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(p.value));if(!res.ok)throw Error('No Wikipedia result found');const data=await res.json();const summary=(data.extract||'No summary available')+'\n\nSource: '+(data.content_urls?.desktop?.page||'Wikipedia');state.notes.unshift({id:id(),text:summary,created:new Date().toISOString()});t.status='completed';addMessage('sam','Research summary saved to Memory & notes:\n'+summary);toast('Summary saved')}
else if(p.type==='checklist'){const lines=p.value.split(/[.!?\n]+/).filter(Boolean);const items=lines.length>1?lines:[p.value];const text='PROJECT: '+p.value+'\n\nNEXT STEPS\n'+items.map((x,i)=>(i+1)+'. Clarify and complete: '+x.trim()).join('\n')+'\n'+(items.length===1?'2. Identify the required resources\n3. Set a deadline and success measure\n4. Review the result':'');state.notes.unshift({id:id(),text,created:new Date().toISOString()});t.status='completed';toast('Checklist saved to notes')}
save();renderChat()}catch(e){t.status='failed';t.error=e.message;save();toast(e.message)}}
function renderTasks(){$('#pendingBadge').textContent=state.tasks.filter(t=>t.status==='pending').length;const el=$('#taskList');el.innerHTML=state.tasks.length?state.tasks.map(t=>'<article class="panel-item"><div><h3>'+esc(t.kind)+' <span class="tag">· '+esc(t.status.toUpperCase())+'</span></h3><p>'+esc(t.description)+(t.error?'\nError: '+esc(t.error):'')+'</p><time>'+new Date(t.created).toLocaleString()+'</time></div>'+(t.status==='pending'?'<div class="item-actions"><button class="send-btn" data-task="approve" data-id="'+t.id+'">Approve</button><button class="danger-btn" data-task="reject" data-id="'+t.id+'">Reject</button></div>':'')+'</article>').join(''):'<div class="empty">No actions yet. Ask JARVIS to prepare a task.</div>';el.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>act(b.dataset.task,b.dataset.id))}
function renderNotes(){$('#notesList').innerHTML=state.notes.length?state.notes.map(n=>'<article class="panel-item"><div><p>'+esc(n.text)+'</p><time>'+new Date(n.created).toLocaleString()+'</time></div><button class="danger-btn" data-delete-note="'+n.id+'">Delete</button></article>').join(''):'<div class="empty">No saved notes yet.</div>';$$('[data-delete-note]').forEach(b=>b.onclick=()=>{state.notes=state.notes.filter(n=>n.id!==b.dataset.deleteNote);save()})}
function renderBusiness(){$('#businessList').innerHTML=state.records.length?state.records.map(r=>'<article class="panel-item"><div><h3>'+esc(r.name)+' <span class="tag">· '+esc(r.type)+'</span></h3><p>'+esc(r.detail||'No details')+'</p><time>'+new Date(r.created).toLocaleString()+'</time></div><button class="danger-btn" data-delete-record="'+r.id+'">Delete</button></article>').join(''):'<div class="empty">No business records yet. Add a customer, project or follow-up.</div>';$$('[data-delete-record]').forEach(b=>b.onclick=()=>{state.records=state.records.filter(r=>r.id!==b.dataset.deleteRecord);save()})}
function renderAll(){renderTasks();renderNotes();renderBusiness()}
$('#connectionForm').onsubmit=e=>{e.preventDefault();state.settings={...state.settings,apiUrl:$('#apiUrl').value.trim().replace(/\/+$/,''),apiKey:''};save();$('#connectionStatus').textContent='Connection URL saved. Your signed-in Supabase session will authorize protected API requests.';toast('JARVIS connection saved')};
$('#testConnection').onclick=async()=>{if(!state.settings.apiUrl){toast('Save the JARVIS API URL and owner key first');return}try{const r=await fetch(state.settings.apiUrl.replace(/\/+$/,'')+'/health');const d=await r.json();$('#connectionStatus').textContent=d.ok?'API online · Supabase database '+(d.database?'connected':'not connected')+' · AI provider '+(d.ai?'configured':'not configured'):'API responded but is not ready';toast(d.ok?'JARVIS backend is online':'Backend not ready')}catch(e){$('#connectionStatus').textContent='Connection failed: '+e.message;toast('Could not reach JARVIS backend')}};
$('#whatsappSendForm').onsubmit=e=>{e.preventDefault();toast('WhatsApp sending is not enabled in this Supabase API yet.')};
$('#apiUrl').value=state.settings.apiUrl||'';

function builderReady(){return !!(state.settings.apiUrl&&currentUser)}
async function builderRequest(path,method='GET',body){
 if(!builderReady())throw Error('Connect the JARVIS API URL and sign in first.');
  const base=state.settings.apiUrl.replace(/\/+$/,'');
 const {data:{session}}=await supabaseClient.auth.getSession();
 if(!session?.access_token)throw Error('Your secure session expired. Sign in again.');
 const response=await fetch(base+path,{method,headers:{'content-type':'application/json','authorization':'Bearer '+session.access_token},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(data.error||'Builder API request failed ('+response.status+').');
 return data;
}
function parseList(value){if(Array.isArray(value))return value;try{const x=JSON.parse(value||'[]');return Array.isArray(x)?x:[]}catch{return[]}}
function renderBuilderTasks(items){
 const el=$('#builderTaskList');
 if(!items.length){el.innerHTML='<div class="empty">No Builder tasks yet. Create the first task above.</div>';return}
 el.innerHTML=items.map(t=>{
  const checks=parseList(t.checks_json),files=parseList(t.changed_files_json),risks=parseList(t.risks_json),blockers=parseList(t.blockers_json);
  const report=[t.summary||'',files.length?'Changed files: '+files.join(', '):'',checks.length?'Checks:\n'+checks.map(x=>(x.result||'unknown').toUpperCase()+' — '+x.command).join('\n'):'',risks.length?'Risks: '+risks.join('; '):'',blockers.length?'Blockers: '+blockers.join('; '):''].filter(Boolean).join('\n\n');
  const actions=(t.status==='pending_approval'?'<button class="send-btn" data-builder-action="approve" data-id="'+esc(t.id)+'">Approve task</button>':'')+(['pending_approval','approved','queued','blocked','failed'].includes(t.status)?'<button class="danger-btn" data-builder-action="cancel" data-id="'+esc(t.id)+'">Cancel</button>':'');
  const pr=t.pull_request_url?'<a class="builder-task-link" href="'+esc(t.pull_request_url)+'" target="_blank" rel="noopener">Open draft pull request</a>':'';
  return '<article class="panel-item"><div><h3>'+esc(t.title)+' <span class="builder-task-status">'+esc(String(t.status||'').toUpperCase())+'</span></h3><p>'+esc(t.objective||'')+'</p><div class="builder-task-meta">Created '+esc(new Date(t.created_at).toLocaleString())+(t.assigned_agent?' · Agent: '+esc(t.assigned_agent):'')+(t.branch_name?' · Branch: '+esc(t.branch_name):'')+'</div>'+(report?'<div class="builder-task-report">'+esc(report)+'</div>':'')+pr+'</div><div class="item-actions">'+actions+'</div></article>';
 }).join('');
 el.querySelectorAll('[data-builder-action]').forEach(b=>b.onclick=()=>builderAction(b.dataset.builderAction,b.dataset.id));
}
async function loadBuilderTasks(){
 const status=$('#builderStatus');
 if(!builderReady()){status.textContent='Connect the backend in Connections & WhatsApp first.';return}
 status.textContent='Loading Builder tasks…';
 try{const data=await builderRequest('/api/builder/tasks');renderBuilderTasks(data.items||[]);status.textContent='Connected · '+(data.items||[]).length+' development tasks'}
 catch(e){status.textContent=e.message;$('#builderTaskList').innerHTML='<div class="empty">'+esc(e.message)+'</div>'}
}
async function builderAction(action,id){
 const status=$('#builderStatus');
 try{await builderRequest('/api/builder/tasks/'+encodeURIComponent(id)+'/'+action,'POST',{});status.textContent=action==='approve'?'Task approved. JARVIS will claim it when the agent runner is active.':'Task cancelled.';await loadBuilderTasks()}
 catch(e){status.textContent=e.message;toast(e.message)}
}
$('#builderForm').onsubmit=async e=>{
 e.preventDefault();
 const status=$('#builderStatus');
  const list=id=>$('#'+id).value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const payload={
  title:$('#builderTitle').value.trim(),
  objective:$('#builderObjective').value.trim(),
  scope:{include:list('builderInclude'),exclude:list('builderExclude')},
  acceptance_criteria:list('builderAcceptance'),
  required_checks:list('builderChecks'),
  base_ref:$('#builderBase').value.trim()||'main'
 };
  try{const data=await builderRequest('/api/builder/tasks','POST',payload);status.textContent='Task created and waiting for your approval · '+data.task.id;e.target.reset();$('#builderInclude').value='builder-core/';$('#builderExclude').value='.github/workflows/';$('#builderChecks').value='node --check sam-worker/src/index.js\npython builder-core/tests/check-schema.py';await loadBuilderTasks()}
 catch(err){status.textContent=err.message;toast(err.message)}
};
$('#refreshBuilder').onclick=loadBuilderTasks;

function view(name){if(!currentUser)return;$('.view').forEach(v=>v.classList.toggle('active',v.id===name+'View'));$$('.nav').forEach(b=>b.classList.toggle('active',b.dataset.view===name));$('#viewTitle').textContent=({chat:'Command centre',tasks:'Task approvals',memory:'Memory & notes',business:'Business desk',connections:'Connections & WhatsApp',files:'Files & exports',builder:'JARVIS Builder'})[name];$('#sidebar').classList.remove('open');if(name==='builder')loadBuilderTasks()}
$$('.nav').forEach(b=>b.onclick=()=>view(b.dataset.view));$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');$('#newChat').onclick=()=>{state.messages=[];save();renderChat();view('chat')};
$('#composer').onsubmit=e=>{e.preventDefault();const p=$('#prompt');send(p.value);p.value=''};
$$('.suggestion').forEach(b=>b.onclick=()=>send(b.dataset.prompt));
$('#noteForm').onsubmit=e=>{e.preventDefault();state.notes.unshift({id:id(),text:$('#noteInput').value,created:new Date().toISOString()});$('#noteInput').value='';save();toast('Note saved')};
$('#businessForm').onsubmit=e=>{e.preventDefault();state.records.unshift({id:id(),name:$('#businessName').value,type:$('#businessType').value,detail:$('#businessDetail').value,created:new Date().toISOString()});e.target.reset();save();toast('Record added')};
function download(name,content,type='application/json'){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
$('#exportAll').onclick=()=>download('jarvis-workspace-backup.json',JSON.stringify(state,null,2));$('#downloadNotes').onclick=()=>download('jarvis-notes.txt',state.notes.map(n=>n.text).join('\n\n---\n\n'),'text/plain');
$('#filePicker').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('#filePreview').textContent=await f.text()};
$('#voiceBtn').onclick=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('Voice input is not supported in this browser');return}const r=new SR();r.lang='en-KE';r.interimResults=false;r.onresult=e=>{$('#prompt').value=e.results[0][0].transcript;$('#prompt').focus()};r.onerror=()=>toast('Voice input failed. Check microphone permission.');r.start()};
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
let installPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#installBtn').classList.remove('hidden')});$('#installBtn').onclick=async()=>{if(installPrompt){installPrompt.prompt();installPrompt=null}else toast('Use your browser menu and choose Install app')};
setAuthMode('signin');
await initAuth();
})();