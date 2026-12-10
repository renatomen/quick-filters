# Build log

Flight recorder for the build of Bases Quick Filters. Dated, factual, short. Updated after every increment so work can resume after a break or a lost context.

## How to resume

1. Read this file top to bottom.
2. In `docs/plans/2026-12-10-001-feat-bases-quick-filters-plan.md` read `Goal Capsule`, KTD13, `Verification Contract`, `Definition of Done`, and only the unit you are in.
3. Run `git log --oneline` and compare with the ledger below; the first increment without a commit is next.
4. Run the gates that exist (`npm run build`, `npm run lint`, `npm run test:unit`, `npm run test:acceptance`) before building on top.

## Working agreements (owner decisions, 2026-12-10)

- Trunk-based development: every commit goes straight to `main`. No feature branches, no pull requests. (The owner first chose a feature branch, then small pull requests, then replaced both with trunk-based the same day.) Nothing is pushed; the repository has no remote. Creating one and pushing is the owner's step.
- One increment (one numbered scenario, such as U3.2) per isolated commit (KTD13). `main` passes every gate after every commit.
- Never land a whole unit at once. Build nothing before a scenario needs it.
- A scenario too large for one small commit: land its specification as an expected failure, grow toward it in small commits, remove the marker when it passes. Never skip or deselect a specification.
- Work autonomously until done. Stop only on a stop condition in the Goal Capsule, or on something only the owner can do.
- Commit subjects name the increment, for example `feat(U1.2): ...`.
- Do not edit `.compound-engineering/`. No personal data in requests to outside services.

## Environment

- Windows 11, Node v22.23.2, npm 10.9.8. Git Bash and PowerShell available.
- Obsidian 1.15.1 is the minimum supported and latest public version; the acceptance harness downloads it into a git-ignored cache.

## Increment ledger

Status values: todo, in progress, done (with commit), blocked.

| Increment | Status | Commit | Note |
|---|---|---|---|
| Plan and research | done | `60f5a2c` | on `main` |
| Plan review settled, re-cut into 125 increments | done | `5e26da2` | |
| U1.1 plugin shell builds and lints | done | `9dfded0` | gates not yet re-run by the orchestrator |
| U1.2 walking skeleton: plugin loads | in progress | | build session, started 2026-12-10 |
| U1.3 base shows its notes | todo | | |
| U1.4 unit-test command | todo | | |
| U1.5 CI workflow | todo | | cannot be run locally |
| U2.1 to U2.9 characterize Bases | todo | | plugin disabled; stop conditions depend on these |
| U3.1 to U3.10 narrow a view | todo | | feasibility proof; see U3 execution note |

Later units are added to this table when they start.

## Findings

One line each, newest last.

- 2026-12-10: Git warns that LF will become CRLF on checkout in this repo. Byte-identical assertions run on the sandbox copy of the vault, so they are not affected; revisit if a seed `.base` file is ever compared against the repository copy.

## Open items for the owner

- Create a hosted remote and push `main` when CI, the canary and releases are wanted.
- Open question recorded in the plan: is a write-on-switch setting deferred or outside the product's identity.
- A canary against early-access Obsidian needs a Catalyst account.
