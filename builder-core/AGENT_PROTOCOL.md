# JARVIS Builder Agent Protocol

## Task envelope

A task sent to a builder agent must include:

- `task_id`: stable identifier.
- `title`: short description.
- `objective`: expected outcome.
- `scope.include`: allowed repository paths.
- `scope.exclude`: protected or out-of-scope paths.
- `acceptance_criteria`: observable conditions for success.
- `base_ref`: approved starting branch or commit.
- `required_checks`: commands/checks that must be attempted.
- `approval_state`: must be approved before execution.

## Agent rules

1. Confirm the task is approved and assigned to you.
2. Inspect the current branch and relevant files.
3. Return a short implementation plan before making changes.
4. Do not expand scope without requesting approval.
5. Never read or expose secrets or unrelated personal data.
6. Never modify protected workflows, authentication, permission policy, or production configuration unless explicitly included and separately approved.
7. Make small, reviewable commits on the assigned task branch.
8. Run required checks; preserve their real exit codes and outputs.
9. Report every changed path and summarize the diff.
10. Open a pull request only when the runner has the required permission.
11. Do not merge or deploy.

## Completion report

Return structured data with:

- `task_id`
- `status`: `completed`, `blocked`, or `failed`
- `summary`
- `branch`
- `commit_sha`
- `pull_request_url` (if created)
- `changed_files`
- `checks` (command, exit code, result, evidence)
- `risks`
- `blockers`
- `next_recommendation`

A report must distinguish completed work from proposed work. Missing test evidence must be labelled `not_run`.
