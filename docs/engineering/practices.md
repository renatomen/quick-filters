# Taking one example to main

Start with the [project guide](../../AGENTS.md), [architecture](../../ARCHITECTURE.md) and [ledger](../build-log.md#development-workflow-2026-12-13). Only baseline work proceeds until the whole project passes. The owner decides behaviour, publication and releases.

## Work in small steps

1. Check the active plan and relevant notes in `docs/solutions/` when present. Use `ce-brainstorm` to agree the observable outcome, then `ce-plan` to carry the same example IDs, boundaries and verification into one story plan. Return changes in meaning to the owner.
2. Use `ce-work` for one numbered increment. In a pipeline pass a bounded work statement with the plan, example, constraints and tests in `mode:return-to-caller`. The caller handles integration. Keep LFG's test and verification steps. Avoid combined branches, stacked PRs, review receipts and separate review workflows.
3. Follow the [example rule](../../compound-packs/atdd/examples.md), [four layers](../../compound-packs/atdd/layers.md) and [verification rule](../../compound-packs/atdd/verification.md). Compound Engineering discovers these from the root [manifest](../../compound.yaml) without personal settings. Run the failing example first, then add the smallest passing change. Capture why it failed and how it passed.
4. Verify, record the ledger row and commit explicit paths under a subject such as `fix(U3.1): reject a driver error`. One commit on trunk per increment. No agent or co-author attribution on commits or PRs. Use `ce-compound` for a verified lesson that would save another investigation. Routine runs belong in the ledger and PR.

**Trace a real example.** In [narrowing](../../test/acceptance/specs/narrowing.spec.ts), a project tag belongs to Alpha alone. The [domain language](../../test/acceptance/dsl/quick-filters.ts) translates `switchOn('Project')` into `switchOnQuickFilter` on the [driver interface](../../test/acceptance/drivers/obsidian-driver.ts). The [Obsidian driver](../../test/acceptance/drivers/wdio-obsidian-driver.ts) clicks the toggle. The [view assertion](../../test/acceptance/dsl/bases.ts) reads the displayed names. A separate example compares the base bytes throughout the save window. Merely checking for Alpha would miss a visible Beta or a silent write.

| Principle | Stop and correct this example of a breach |
|---|---|
| Keep each step releasable | A polling fix depends on a future picker rewrite. Split the changes. |
| Own test data | A spec relies on a previous spec's notes or switches. Reset the sandbox and create only what this example needs. |
| Keep feedback fast | A parser edge case requires launching Obsidian to reproduce. Add a focused unit test and retain the host example. |
| Diagnose flaky checks | A retry or longer sleep hides an intermittent stale view. Identify the missing state transition and wait for it. |
| Avoid speculative abstractions | A new driver API arrives with no example calling it. Introduce the operation when an example requires it. |

## Verify the candidate

Use Node 22.12 or newer in the 22 line. Run `npm ci` in a fresh checkout. Verify `git config core.hooksPath` prints `.githooks`. Keep environment files private and leave personal configuration alone.

```sh
npm run build
npm run lint
npm run test:unit
node --test test/sonar/verdict.test.mjs
npm run test:coverage
```

Run `npm run test:acceptance` on an isolated display with the complete suite. The command starts real Obsidian windows. On a shared desktop use Linux CI's virtual display for this step and require success before merging. Never control the owner's desktop, open a personal vault or stop Obsidian processes by name. Use the seeded sandbox with local trash. Phone and tablet profiles exercise layouts inside desktop Obsidian.

For a difficult example, keep it selected and require a marker that distinguishes the intended assertion from all other failures. A message substring is insufficient. An unexpected pass fails the run. Remove the marker when the example works. Never skip a failing check.

## Integrate and recover

- Fetch the published trunk. Compare `git log --oneline origin/main..HEAD` and `git diff --stat origin/main...HEAD` with the intended scope. Keep one short-lived branch per increment from current `origin/main`. Keep unrelated local commits out of its history.
- Without push authorization, retain the verified commit and report its SHA and checks. To resume, inspect the existing branch, ledger and outgoing history. Publish that commit once authorized. If the base moved, update from trunk and repeat verification.
- Open one small PR with its example or repair reason, initial failure and evidence. Address substantive native Codex feedback. Its response is advisory. Check workflow edits, dependency results and credential boundaries by inspection.
- Require **Build, lint, unit and acceptance (Linux)** and **SonarQube verdict** from GitHub Actions on the current revision against up-to-date main. Require an explicit passing gate with zero new issues at every severity. Failed, skipped, cancelled, stale, neutral or missing evidence blocks integration. Fix the cause and rerun on the new revision. Forks lack OIDC. Inspect the full contribution before an authorized maintainer puts it on a trusted same-repository branch for normal checks.
- With merge authorization, squash only the checked head and retire its branch. Confirm [Linux](https://github.com/renatomen/quick-filters/actions/workflows/ci.yml) and the [analysis](https://github.com/renatomen/quick-filters/actions/workflows/sonar.yml) for the actual merged SHA. Compare the [full open count](https://sonarcloud.io/project/issues?id=renatomen_quick-filters) with that analysis and confirm the latest revision again.
- During initial cleanup, only known outstanding issues may keep the overall gate red while repairs continue. A broken build, new regression or unknown result takes priority. Resume features only after all checks and zero overall issues on the same revision. If trunk breaks later, restore it first. Never exclude supported code, suppress findings, weaken assertions or change a gate to land a change.
- Coverage is diagnostic. Use 80% as guidance when looking for missing examples. Choose tests for risks and observable outcomes. Keep the daily canary independent and leave tag creation and draft release publication to the owner.
