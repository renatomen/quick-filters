---
title: Everyday development for Quick Filters - Plan
type: chore
date: 2026-12-13
topic: development-workflow
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
deepened: 2026-12-13
---

# Everyday development for Quick Filters - Plan

## Goal Capsule

- **Objective** A contributor starting from a fresh checkout can take one approved example to a releasable change and verify that the plugin still works and has no open SonarQube issues.
- **Means** Acceptance test driven development (ATDD) with Compound Engineering and checked integration under KTD1–KTD6.
- **Authority** The owner decides product behaviour and releases. R8 replaces direct integration in the [build log](../build-log.md#working-agreements-owner-decisions-2026-12-10) and [original plan](2026-12-10-001-feat-bases-quick-filters-plan.md) KTD13. AE7 qualifies the green-trunk rule only during remediation of known debt. Guidance may name the tools this workflow requires. Keep the other owner agreements, including the restrictions on attribution and unrelated projects.
- **Open blockers** None for planning. Feature work waits for the clean baseline in R13.
- **Execution profile** Seven ordered groups of short PRs. Each numbered increment gets one isolated commit and PR under R8. The contributor verifies locally and checks the integrated revision under F1 and F2. The authorized maintainer publishes and merges, then confirms that evidence before lifting the freeze. One person can fill both roles.
- **Stop conditions** Hold publication without owner authorization. Hold integration on uncertain evidence, a change to approved behaviour or an unresolved conflict with the Product Contract. Preserve unrelated local work.

---

## Product Contract

### Summary

Give contributors one set of instructions for taking a small change from an approved example through a real Obsidian test and a checked merge. Make the architecture rules easy to find during review. Clear the existing SonarQube findings and keep the trunk clean.

### Problem Frame

The original build finished all 31 units. Its build log still serves as the working agreement and tells contributors to bypass the PR where review would happen. The first scan of `881496b` on 13 December 2026 reported 109 open issues, including 91 in tests. GitHub reported “Quality Gate not computed” for that revision. The owner has since tightened the gate. A fresh scan must demonstrate its effect.

### Key Decisions

- **One small PR per increment.** This keeps feedback close to the change. Governs R8, R9. (session-settled: user-approved - chosen over direct commits to main: review and checks can happen before integration)
- **Native Codex review.** A second review workflow adds maintenance and waiting time. Governs R10. (session-settled: user-approved - chosen over a custom Codex CI gate: the existing GitHub integration provides the review)
- **Clean the whole project.** A PR verdict alone leaves existing issues invisible. Governs R12, R13, R14. (session-settled: user-approved - chosen over a new-code-only baseline: the owner wants zero open issues before more features)
- **Short-lived credentials.** The scan can use the repository's identity. Governs R11. (session-settled: user-approved - chosen over a permanent repository token: avoid storing and rotating a shared credential)

### Requirements

**Finding and applying the rules**

- R1. Provide a concise `AGENTS.md` entry point to current engineering practices, architecture, verification commands and review guidance. A new contributor must be able to distinguish current rules from the historical build record.
- R2. Make the repository's ATDD rules discoverable as a local Compound Engineering pack from a clean checkout. Leave personal settings in `.compound-engineering/` untouched.
- R3. Carry the approved examples from `ce-brainstorm` through `ce-plan` in one story plan, then use `ce-work` to implement and verify each increment for review. Consult prior solutions and use `ce-compound` when a verified lesson would save a future investigation.

**Examples and engineering practice**

- R4. Agree one observable outcome per example with the owner before building new behaviour. A change in the intended outcome goes back to the owner.
- R5. Turn an approved example into a runnable specification and observe the intended failure before writing the least code that passes. Prove an already working behaviour by showing that the check detects its absence.
- R6. Keep each specification independent, with its own data in a sandbox vault. Preserve the four layers of domain specification, domain language, driver interface and concrete Obsidian driver.
- R7. Keep every specification running. When an example spans increments, its expected-failure marker must reject a different failure or an unexpected pass and leave with the change that makes it pass.

**Trunk and review**

- R8. Keep `main` as the only long-lived development branch and integrate each releasable increment through a short-lived PR. Keep the existing owner-only authorship and explicit push authorization rules.
- R9. Require successful build, lint, unit, Obsidian acceptance and SonarQube checks for the current PR revision before merging. Keep the daily canary and tag-driven draft release working.
- R10. Use the native Codex GitHub app as the sole automated code reviewer. Address substantive findings, with no required Codex status, review receipt or wait for a bot response.

**SonarQube Cloud**

- R11. Analyze PRs and pushes to `main` for `renatomen_quick-filters` in `renatomen` using GitHub Actions OIDC. Keep local credentials, including `.env`, out of version control.
- R12. A PR must introduce zero open issues across all severities and pass the quality gate. A missing, stale, skipped, neutral or failed verdict cannot establish a pass.
- R13. Resolve the initial findings and verify a passing gate with zero open issues across all of `main` before resuming feature work. If the trunk turns red again, restore it before unrelated work continues.
- R14. Keep production code, tests and supported workflow files in scope. Fix findings without hiding them through exclusions, suppressions, weakened assertions or skipped checks.
- R15. Publish unit test coverage to SonarQube for information, with no minimum percentage.

**Architecture**

- R16. Record each principle in `ARCHITECTURE.md` with a concrete way to spot a violation in a review or test. Keep private Bases access behind `src/bases/` and keep the UI independent of those internals.
- R17. Keep switching local to the device and preserve base and note bytes. Only explicit authoring actions change a base, through the live Bases model and its own save path.
- R18. Keep selectors, host internals and automation calls in the concrete acceptance driver. Observe user-visible results and wait for the expected state without fixed sleeps.

### Key Flows

- F1. **Behaviour change.** The owner agrees the example. The contributor demonstrates the failure, implements the increment, checks the result and links the example to the PR. After an authorized push, GitHub runs the required checks and the app can review the change. The contributor verifies the merged revision on `main`. Covers R1–R12, R16–R18.
- F2. **Existing findings.** The contributor confirms the findings under CI analysis, fixes them in small behaviour-preserving changes, and checks the overall result after integration. During cleanup, only work needed to establish the clean baseline proceeds. Covers R9, R11–R15.

```mermaid
flowchart TB
  A[Approved example] --> B[Failing specification]
  B --> C[Passing increment]
  C --> D[Short-lived PR]
  D --> E[Native review, advisory]
  D --> F{CI green and zero new issues?}
  F -->|No or unknown| C
  F -->|Yes| G[Merge into main]
  G --> H{Main verified clean?}
  H -->|No or unknown| I[Restore or verify trunk]
  I --> D
  H -->|Yes| J[Ready for the next feature]
```

### Acceptance Examples

- AE1. **Fresh checkout.** Given a contributor with no personal project settings or sibling checkout, when they start a story, they can find the rules and the Compound Engineering resolver loads the ATDD pack. Covers R1–R3.
- AE2. **A switch with a side effect.** Given a filter that narrows the correct rows, when switching it also changes the base bytes, the acceptance test fails even though the screen looks right. Covers R4–R6, R16–R18.
- AE3. **Unexpected success.** Given a marked specification, when the behaviour starts working, the suite fails until the contributor removes the marker. A driver crash also fails the suite. Covers R7.
- AE4. **One finding in a test.** Given passing functional checks, when SonarQube reports one minor new issue in a driver, the PR cannot merge. Removing the driver from analysis is unacceptable. Covers R9, R12, R14.
- AE5. **No verdict.** Given a PR whose scan cannot authenticate or whose gate was never computed, GitHub blocks integration even if the scan step finished. Covers R9, R11, R12.
- AE6. **No review response.** Given all required checks pass on the current revision, the absence of a Codex response alone leaves the PR eligible to merge. Covers R8–R10.
- AE7. **Clean change, outstanding debt.** Given a cleanup PR introduces no issues and passes its checks, when the merged trunk still has an open issue, the next change continues cleanup. Feature work resumes only after the full scan verifies zero. Covers R12–R14.
- AE8. **Coverage falls.** Given a clean PR with all tests passing, when measured unit coverage falls, the report shows the change and the percentage alone does not block the merge. Covers R15.

### Scope Boundaries

- No plugin feature changes, authoring redesign, test framework replacement or release in this work.
- No separate review service, reviewer benchmarking, mandatory example-only PR or new backlog system.
- Keep local environment files and unpublished work out of setup changes.

### Dependencies and Assumptions

The owner reports the stricter gate is configured. Confirm the project binding, secretless access, CI analysis mode and effective gate on fresh PR and trunk analyses. The [authentication action](https://github.com/SonarSource/sonarqube-auth-action#security) documents the restriction on fork PRs. A fork contribution needs a trusted route to the same checks before integration.

### Sources

- [Working agreements and verification rules](../build-log.md#rules-for-every-increment), [Bases characterization](../research/bases-characterization.md) and [existing CI](../../.github/workflows/ci.yml).
- [First analyzed revision](https://github.com/renatomen/quick-filters/commit/881496bc3147b544c4a00d1e83fc0249d48c4c6e), [project findings](https://sonarcloud.io/project/issues?id=renatomen_quick-filters) and [quality gate scope](https://docs.sonarsource.com/sonarqube-cloud/standards/managing-quality-gates/introduction-to-quality-gates).
- [Native GitHub review](https://developers.openai.com/codex/integrations/github/).

---

## Planning Contract

Product Contract unchanged.

### Key Technical Decisions

- KTD1. **Start from the published trunk.** Use an isolated branch based on the current remote `main`. Carry this plan explicitly. Leave the unpublished UX report commit, personal settings and environment files in the original checkout. Compare the entire outgoing history and diff to the remote base before publication. This prevents an unrelated local commit travelling with a clean working tree. Applies to R8, R9. (session-settled: user-approved - chosen over direct commits to main: the intended increment can be checked in isolation)
- KTD2. **Separate local work from publication.** The installed Compound Engineering 3.40.0 standalone shipping flow expects an independent review receipt. Use its return-to-caller mode with a bounded work statement naming one approved increment, its plan, rules and verification. Passing the whole plan in that mode would combine units on one branch. The caller owns the authorized push, PR, review response and integration. Applies to R3, R8, R10. (session-settled: user-approved - chosen over a custom Codex CI gate: keep the native review advisory)
- KTD3. **Separate coverage from scan permissions.** Keep normal Linux verification on GitHub's merge result. In a separate workflow, produce LCOV without credentials on the PR head or pushed commit. Only the analysis job gets `id-token: write`. Use the supplied [auth](https://github.com/SonarSource/sonarqube-auth-action/tree/v1.2.0) and [scan](https://github.com/SonarSource/sonarqube-scan-action/tree/v8.5.1) actions pinned to verified full revisions. Compare the returned identity to R11 before scanning. Execute no checkout-provided scripts in this job. Applies to R11, R15. (session-settled: user-approved - chosen over a permanent repository token: use the bound project's short-lived credential)
- KTD4. **Use the result of this submission.** Submit from a clean, full-history checkout of the same revision as coverage, with the target branch available. Use the scanner's fresh task ID to await successful computation and query the [quality gate](https://sonarcloud.io/web_api/api/qualitygates/project_status) by its resulting analysis ID. Validate the project and PR or branch, and tie the run to the event revision. Use fixed service endpoints and bounded waits. Accept only explicit `OK` with the applicable issue condition evaluated at zero. Reject missing values, ignored conditions needed for the verdict, mismatched identity, stale evidence and uncomputed results. This avoids trusting a green upload or another run's result. Applies to R12, R13, R14. (session-settled: user-approved - chosen over a new-code-only baseline: a clean PR cannot certify the merged trunk)
- KTD5. **Require two named Actions checks.** Use the existing `Build, lint, unit and acceptance (Linux)` and a unique `SonarQube verdict`. The latter runs even when a prerequisite fails or skips, explicitly checks dependency results and requires positive evidence from KTD4. Bind observed contexts to GitHub Actions in an active `main` ruleset with PRs required, zero approvals, up-to-date branches and no bypass. [GitHub accepts neutral and skipped checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks), so keep both required jobs unconditional and review changes to their definitions. Applies to R8–R12.
- KTD6. **Keep the four test layers.** Use approved examples as the stable contract. Make the expected-failure helper recognize only a specific assertion failure identified by the example. Ordinary driver errors must escape even when they contain identical words. The current substring match cannot make this distinction. Applies to R5–R7, R18.

### High-Level Technical Design

The diagrams show where verification runs and which result permits each action. KTD3–KTD5 govern the implementation.

**Checks and permissions**

```mermaid
flowchart LR
  PR[PR targeting main] --> CI[Linux verification]
  PR --> C[Read-only unit coverage]
  C -->|LCOV from this run| S[OIDC scan]
  S -->|Task identity| V[SonarQube verdict]
  C -->|Job result| V
  CI --> M[GitHub ruleset]
  V --> M
  PR -. advisory .-> R[Native review]
```

**Evidence for one revision**

```mermaid
sequenceDiagram
  participant W as Workflow
  participant S as SonarQube Cloud
  participant G as GitHub
  W->>S: Submit checkout and matching LCOV
  S-->>W: Compute task ID
  W->>S: Poll this task to completion
  S-->>W: Analysis ID and target
  W->>S: Read gate for this analysis
  S-->>W: Outcome and evaluated conditions
  W->>G: Conclude check on originating run
```

**Decision by event**

| Event | Evidence to inspect | Consequence |
|---|---|---|
| Same-repository PR | Current head, current base, Linux result and new-code gate | Eligible only under R9 and R12 |
| Fork without OIDC | Unprivileged CI only | Block, follow the trusted contribution route below |
| Push to main | Actual integrated SHA, full CI, gate and total open issues | Apply R13 |
| Daily canary | Reusable read-only Linux verification | Investigate host regressions separately |
| Version tag | Existing version checks and build | Draft release remains owner-controlled |

**Trunk lifecycle**

```mermaid
stateDiagram-v2
  [*] --> Unverified
  Unverified --> Repair: Confirmed issues or regression
  Unverified --> Clean: Current green CI and gate with zero issues
  Repair --> Unverified: Repair integrated
  Clean --> Unverified: New main revision
  Clean --> Repair: Confirmed regression
```

**Coverage path**

Locked unit suite → LCOV with repository-relative source paths → same-run artifact → matching source checkout → imported coverage on the project. A missing report is a broken handoff. A low percentage is information per R15.

### System-Wide Impact and Rollout

1. Check the bound project, target revision, active gate and access to [secretless analysis](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/secretless-analysis). Confirm the owner's gate has issue limits of zero on both new and overall code and no coverage floor. Do not change a shared gate or organization-wide trust without authorization.
2. Coordinate the switch from automatic to CI analysis with the first trusted PR. Preserve the last comparable main analysis. If stale, refresh it before switching. Record the original settings before changing anything. Verify the [PR prerequisites](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/pull-request-analysis) and avoid concurrent analysis modes.
3. Observe both check names and their producing app on the setup PR. Activate protection before merging it. Demonstrate blocked and successful revisions on GitHub. If the cutover fails, hold merges, correct the configuration and rerun. If abandoned, restore the previous analysis mode and report any protection gap.
4. Check the resulting `main` SHA independently after every merge. Compare the full issue total with the latest analysis for that SHA and recheck freshness after reading it. Unknown evidence keeps the freeze in place. Allow routine cleanup under AE7 only when CI passed and all failed conditions trace to known debt. A broken build, new regression or incomplete analysis takes priority even when old findings remain.
5. Keep the freeze visible in the engineering instructions and current handoff. A PR gate evaluates new code, so enforcing the pause on unrelated features remains a maintainer responsibility. Never infer a clean trunk from an eligible PR.

**Forks and trust.** Keep ordinary fork CI unprivileged. Do not run fork code through a privileged event. After inspection of the full diff, an owner-authorized change may enter a trusted branch and repeat normal verification. The scan permission is project-scoped, but enabling the [organization setting](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/secretless-analysis) can affect other bound repositories.

**Execution-time checks.** Verify OIDC exchange, access to compute-task metadata and gate conditions on the first real run. The previous public analysis returned `NONE`. If the service cannot prove the required condition for a documentation-only change, capture its response and resolve the integration before merging. Never substitute an older result or silently add a stored token.

**Alternatives considered.** A scan inside the existing Linux job would grant authentication permissions to installs and tests and complicate the reusable canary. A separate coverage run costs one extra unit run and keeps those permissions isolated. Requiring a clean overall result on repair PRs would prevent incremental cleanup under AE7.

---

## Implementation Units

The PR headings identify delivery groups, not a fixed PR count. Each group starts with its first numbered increment, such as U1.1. Use the next unused suffix for each further independently verifiable outcome. Apply each group's wait to its first increment and integrate the rest in order. Never batch independent repairs to finish a group.

For every increment, include its numbered entry in `docs/build-log.md` with the local evidence and any remaining blocker. Use PR and run links for later evidence so that recording the result does not invalidate the checked commit. Paths below are relative to the repository root.

### PR1: Establish enforceable checks

Waits on: No earlier PR. The rollout prerequisites govern activation.

### U1. Require a trustworthy analysis

**Goal** Make one checked PR establish the same merge rule that will judge future changes.

**Requirements** R8–R15, F1, F2, AE4–AE8. **Dependencies** None.

**Files** Create `.github/workflows/sonar.yml`, `sonar-project.properties`, `scripts/sonar-verdict.mjs` and `test/sonar/verdict.test.mjs`. Update `.gitignore`, `package.json`, `package-lock.json` and `vitest.config.ts`. Check `.github/workflows/ci.yml` and `.github/workflows/canary.yml` for compatibility.

**Approach**

1. Apply KTD1. Ignore local environment files, scanner output and coverage before staging. Include this plan explicitly. Preserve the tracked test plugin's `main.js`.
2. Add `test:coverage` using the V8 provider matching locked Vitest 5.1.2 on Node 22.12+ within the 22 line. Install locked dependencies with lifecycle scripts disabled in the new coverage job from the outset. Keep the existing unit selection, include unimported production TypeScript, and import [LCOV](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/test-coverage/javascript-typescript-test-coverage) from `coverage/lcov.info`.
3. Limit TEST classification to actual test cases such as `*.spec.ts` and `*.test.ts` and their JavaScript equivalents. Retain MAIN rules for drivers, DSL helpers, `expected-failure.ts`, the verdict logic and tracked fixture code. Keep the sets disjoint. [SonarJS classification](https://github.com/SonarSource/SonarJS/blob/master/docs/file-classification.md) would otherwise drop source-only checks from those helpers. Reconcile findings by file and rule across the switch, including root styles, build and lint configuration, supported workflows and hidden fixture paths. Ignore generated output only.
4. Trigger on PRs targeting main and pushes to main without path filters. Apply KTD3. Run the verdict as an unconditional final job under KTD4–KTD5. Keep credentials out of that job by passing only validated, non-secret task and gate evidence from the scanner. Keep the verdict reader dependency-free and run its Node tests without OIDC.
5. Complete the rollout above. Keep the scanner job responsible for fetching evidence even when existing debt makes the main gate red. Report the failed condition separately from transport failures. Run both deliberate failures below on a separate authorized probe PR targeting main with the setup workflow present and protection active. Close it unmerged, keep the run links and verify the clean setup PR independently.

**Patterns** Use the existing Linux job name and the release workflow's explicit failure messages. The Node tests exercise decision logic. Only a hosted run proves the binding and branch protection.

**Test scenarios**

- A matching task, successful computation, zero relevant issues and an explicit passing verdict produce success.
- Covers AE4. On an authorized, disposable PR revision, introduce a known minor driver finding with passing functional checks. Verify GitHub blocks it, remove the probe and require fresh results.
- Covers AE5. With protection active, deliberately skip the scan on a disposable revision. Verify the verdict job runs, fails and blocks merging. Restore the workflow and require both checks again.
- Simulate denied authentication, missing task data, timeout, cancelled coverage, `NONE`, wrong PR, stale SHA and missing issue condition in the Node suite. Reject empty or whitespace-only counts before numeric conversion.
- Use the documentation-only PR in U2 to verify the no-new-code case under the deployed workflow. A positive issue count alongside an unrelated failed condition must not be reported as routine debt.
- Covers AE6. Observe merge eligibility on a clean, current PR with no required review status or approval.
- Covers AE7. Compare a clean repair PR with the resulting main analysis that still reports debt.
- Covers AE8. Verify a lower valid LCOV percentage imports without a threshold. An absent or unmappable report must be diagnosed.

**Verification** Record current check URLs, active rules, scan identity, coverage import, negative controls and the post-merge baseline. No probe code reaches main.

### PR2: Make the workflow discoverable

Waits on: PR1 merged before starting, because the instructions must name the verified checks. R8 separates the contributor workflow from analysis setup.

### U2. Publish the engineering and architecture rules

**Goal** Let a contributor follow one example from a fresh checkout using only tracked project guidance.

**Requirements** R1–R10, R13, R16–R18, F1, AE1, AE2, AE6. **Dependencies** U1.

**Files** Create `AGENTS.md`, `ARCHITECTURE.md`, `docs/engineering/practices.md`, `compound.yaml` and `compound-packs/atdd/{examples,layers,verification}.md`. Update the resume and working-agreement sections of `docs/build-log.md`. Inspect `test/acceptance/specs/narrowing.spec.ts`, `test/acceptance/specs/authoring.spec.ts` and `test/acceptance/specs/switch-state.spec.ts`.

**Approach**

1. Make the root guide a short index with native review guidelines. Point to the active plan, practices, architecture and current evidence. Align the log's current instructions with the Goal Capsule, including the limited AE7 exception. Preserve the original plan and dated records.
2. Declare the local pack in the root manifest's `uses` list using the repository-relative source `compound-packs/atdd`. Give each rule a title and applicability criteria. Put R4–R7 and R18 in these rules and link them from practices. Keep the project self-contained.
3. Describe the R3 workflow and KTD2 handoff, the owner checkpoints, the recovery path after failed checks and when to record a durable solution. Document meaningful engineering principles with a breach example for each, including small releasable steps, test-owned data, fast feedback, root-cause fixes for flakes and no speculative abstractions.
4. Map plugin composition, definitions, switch state, authoring, UI and host access to their current owners. Link each invariant to a review check or test. Distinguish the targeted lint restrictions from what reviewers must inspect.

**Patterns** Follow the [characterization record](../research/bases-characterization.md), `eslint.config.mjs`, `src/main.ts` and `src/bases/change-in-memory.ts`. Use the existing narrowing spec to trace domain calls to the concrete driver.

**Test scenarios**

- Covers AE1. From a clean checkout with the installed CE resolver and no personal configuration, verify one local pack resolves without warnings and an example-first request finds the intended rules.
- Covers AE2. In a disposable sandbox, demonstrate that the existing byte-preservation check detects a change with identical visible rows. Restore the fixture and verify the normal scenario.
- Resume a locally verified increment with no push authorization. The contributor can identify the next action without duplicating the commit or publishing anything.

**Verification** Trace an approved example through the four layers and the local-to-hosted handoff. Verify all links, the absence of contradictory current instructions and native review configuration without making its response mandatory.

### PR3: Protect expected failures

Waits on: PR2 merged first for merge order. R8 isolates a change to what counts as a passing specification.

### U3. Reject unrelated errors in marked specifications

**Goal** Ensure an expected failure proves precisely the known gap.

**Requirements** R5, R7, R14, R18, F1, AE3. **Dependencies** U2.

**Files** `test/acceptance/specs/expected-failure.ts` and new `test/unit/expected-failure.test.ts`.

**Approach** Extract the decision from Mocha registration so Vitest can exercise it. Require an explicit, nonempty expectation tied to the intended assertion at its point of failure. Match the assertion identity and reason. Propagate other exceptions with their causes. Keep registration and visible reporting in the existing helper.

**Patterns** Preserve the helper's existing run-every-time behaviour. The unit seam checks classification, while a temporary acceptance example proves registration.

**Test scenarios**

- A driver crash containing the expected text fails. First demonstrate the current false pass.
- The exact marked assertion is reported as expected. An empty reason, a different assertion and a non-error rejection fail.
- Covers AE3. A marked example that starts passing fails the suite until its marker is removed.

**Verification** Exercise the wrapper in the acceptance runner, then remove temporary examples. Keep the regression tests and confirm the complete suite still runs.

### PR4: Remove install-script findings

Waits on: PR3 merged first for merge order. R8 isolates changes to how CI and releases install dependencies.

### U4. Prove both build paths with lifecycle scripts disabled

**Goal** Clear the workflow findings while keeping the plugin build reproducible.

**Requirements** R9, R13, R14, F2, AE7. **Dependencies** U1, U3.

**Files** `.github/workflows/ci.yml`, `.github/workflows/release.yml`. Verify `.github/workflows/canary.yml`, `package.json`, `esbuild.config.mjs` and `wdio.conf.mts`.

**Approach** Use locked installs with lifecycle scripts disabled in Actions. Keep normal local hook installation. Inspect esbuild platform binaries and the real Obsidian startup path on a clean runner before assuming they work without install scripts.

**Patterns** Preserve current read-only CI and tag-only write permissions. Use the existing Linux acceptance run as the integration test.

**Test scenarios**

- A cold Linux install supports build, lint, units and Obsidian startup without an existing dependency cache.
- A local normal install still selects the tracked hooks.
- Simulate the release build and version checks without creating a tag or release. The expected three assets remain available and a mismatched version is rejected.

**Verification** Both initial workflow findings disappear from the fresh analysis. Verify reusable CI and inspect the unchanged draft-only publishing boundary.

### PR5: Preserve timing and comparisons in the test language

Waits on: PR4 merged first for merge order. R8 gives the assertion layer an independently checked increment.

### U5. Clean the domain test helpers

**Goal** Keep test outcomes deterministic while resolving the remaining domain-layer findings.

**Requirements** R5–R7, R13, R14, R18, F2. **Dependencies** U3, U4.

**Files** Under `test/acceptance/dsl/`, inspect `eventually.ts`, `steadily.ts`, `bases.ts`, `places.ts` and `quick-filters.ts`. Include `test/acceptance/specs/phone/view-choices.spec.ts` for its reported issue. Add `test/unit/acceptance-polling.test.ts` and exercise `test/acceptance/specs/resilience.spec.ts`.

**Approach** Separate polling semantics (U5.1), collection comparisons (U5.2) and phone choices (U5.3). Characterize deadlines, assertion ordering and error selection first. Use serial asynchronous polling with the existing interval semantics. Keep comparisons deterministic for accented, mixed-case and duplicate captions. Preserve each example's action order and assertion strength.

**Patterns** The two polling helpers have different completion rules. Controlled time proves those rules. The full suite verifies interactions with Obsidian.

**Test scenarios**

- A transient failure followed by success resolves eventually. A timeout surfaces the last failure.
- A failure during the stability window fails immediately. No two attempts overlap when a check takes longer than the interval.
- A list that differs only by a missing duplicate still fails comparison. The phone example keeps its original observable outcome.

**Verification** Compare before and after assertion outcomes and confirm the target findings disappear with all examples selected.

### PR6: Preserve the real Obsidian driver

Waits on: PR5 merged before starting so the driver is checked against the verified test language. R8 isolates the automation boundary.

### U6. Clear the driver findings

**Goal** Retain the same user actions and screen evidence through the concrete driver.

**Requirements** R6, R13, R14, R18, F2, AE2, AE4. **Dependencies** U5.

**Files** `test/acceptance/drivers/wdio-obsidian-driver.ts`. Verify against `test/acceptance/drivers/obsidian-driver.ts`, `test/acceptance/specs/narrowing.spec.ts` and the desktop, phone and tablet `surfaces.spec.ts` files under `test/acceptance/specs/`.

**Approach** Reconcile the initial 52 locations with the current scan. Separate browser callbacks (U6.1), serial window interactions (U6.2) and parsing or comparison (U6.3). Preserve serial interaction with a shared window and the distinction between runner and browser contexts. Keep helpers needed inside browser execution available there.

**Patterns** Follow the existing driver interface. Only real host runs exercise browser serialization, focus and window state.

**Test scenarios**

- Driving two places in sequence reads the correct rows in each. A missing control surfaces a driver error.
- Apostrophes and accents still round-trip. Both `toggleOf` and `rowOfQuickFilter` retain their explicit error for double quotes.
- Covers AE2. Switching narrows visible rows and preserves the underlying files across the save window.

**Verification** Run all configured desktop and simulated mobile surfaces, compare selected specs and verify driver indexing on the resulting scan.

### PR7: Preserve plugin behaviour and establish a clean trunk

Waits on: PR6 merged before starting so the verified driver can detect regressions. R8 separates the plugin change from its test harness.

### U7. Resolve remaining source and tooling findings

**Goal** Close the remaining findings with evidence that switching, authoring and packaging still work.

**Requirements** R5, R9, R12–R17, F1, F2, AE2, AE7. **Dependencies** U4–U6.

**Files** Initial targets are `src/definitions/reader.ts`, `src/ui/picker.ts`, `src/bases/{board,change-in-memory,evaluator,locator,written-blocks}.ts`, `styles.css`, `eslint.config.mjs` and `esbuild.config.mjs`. Verify `test/unit/{board,definitions-reader,written-blocks}.test.ts` and `test/acceptance/specs/{authoring,narrowing,view-choices}.spec.ts`.

**Approach** Separate definition reading (U7.1), live save confirmation (U7.2), host discovery and evaluation (U7.3), picker and styles (U7.4) and build or lint configuration (U7.5). Split further where the reported behaviours are independent. Characterize each affected path before editing. Preserve deterministic key ordering in canonical data, the polling deadline in save confirmation and the public shape of filter definitions. Make only finding-specific changes. Use a final full scan to locate any remaining supported files missed by the initial inventory. Treat new findings in added setup code as defects in the introducing change.

**Patterns** Follow the existing pure unit tests for parsing. Only Obsidian can establish the live save and display behaviour.

**Test scenarios**

- Reordered keys, Unicode values and malformed or missing definitions produce the same comparison and reader outcomes as before.
- A successful edit survives reopening the base. A refused or timed-out save still reports failure.
- Covers AE2. The picker changes visibility without altering note or base bytes. Check styles on desktop and mobile layouts.
- Covers AE7. A green cleanup PR followed by one remaining overall finding keeps the freeze active. A later clean main revision with passing CI ends it.

**Verification** Reconcile the final indexed scope with the initial inventory, verify the live gate and full open count on the merged revision, and confirm the build still produces the release assets.

---

## Verification Contract

| Where | Evidence | Pass condition |
|---|---|---|
| Fresh checkout | Node 22, locked dependencies, tracked hooks, CE pack resolution | Correct identity and hooks, rules discoverable without local overrides |
| Every increment | `npm run build`, `npm run lint`, `npm run test:unit`, `npm run test:acceptance` | All succeed on the proposed content, including the seeded vault and complete configured surface matrix |
| Verdict logic from U1 | `node --test test/sonar/verdict.test.mjs` | Positive and negative cases produce the expected outcomes |
| Coverage from U1 | `npm run test:coverage` and Sonar import log | Nonempty LCOV maps to the intended sources under R15 |
| Current PR | GitHub check details, effective rules and Sonar analysis link | KTD4–KTD5 hold on the current head and base, with advisory review outside the required set |
| Merged trunk | Latest remote SHA, Actions run, analyzed revision, gate conditions, indexed files and open count | R13 determines whether further work is limited to repairs |
| Compatibility | Reusable canary, version validation and release build smoke checks | Same triggers, permissions and draft assets, no publication |

The initial 109 findings at `881496b` comprised 91 in tests, 13 under `src/`, two workflow findings and three in root configuration or styles. Reconcile differences across analysis modes by file and rule. A disappearing directory, disabled rule or reclassified file is not evidence of repair. Apply the same checks to files introduced by this work.

Use a disposable sandbox for deliberate failures and remove all probes. Retain the existing prohibition on touching a personal vault or stopping other Obsidian sessions. The phone and tablet profiles exercise mobile layouts in desktop Obsidian. They do not establish physical-device coverage.

---

## Definition of Done

- Each increment meets its unit verification, records the example or repair reason and passes the applicable checks above. No skipped specification, abandoned experiment, temporary failure or unintended file remains.
- A fresh contributor can follow F1, including stopping before an unauthorized push and resuming the same change. The current rules resolve independently of local settings.
- GitHub evidence demonstrates AE4–AE6. The scan includes tests and supported workflow files, and the coverage result satisfies AE8.
- The final report identifies the integrated SHA, successful Linux run, corresponding computed gate and zero overall open issues. Until that evidence exists, report the outstanding items and keep R13 in force.
- The owner retains release control. This work publishes no plugin release.
