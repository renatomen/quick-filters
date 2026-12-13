---
title: Create a quick filter without a workbench
date: 2026-12-13
type: feat
topic: quick-filter-creation
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Create a quick filter without a workbench

## Goal Capsule

From Open, create Low and keep reading the same tasks. The [design record](../reports/2026-12-13-quick-filter-ux/README.md) and [draft plan](2026-12-13-1554-feat-quick-filter-drafts-plan.md) set the direction. U1 shipped independent Preview. Use that same editor for a blank draft.

## Product Contract

**Problem frame** Saving the view's filter moves existing criteria and requires a workbench. The owner approved private authoring and delegated scenario approval to ATDD Review.

**Key decisions** Use independent conditions (session-settled: user-approved - chosen over temporary views because the source must stay intact). Default to pinned in this view and off in the approved study. Until the consolidated search lands, open New quick filter from the view actions. Keep the existing conversion action separate.

- R1 / F1. New quick filter starts with a blank name and conditions. Show the count and example matches with active filters retained. Make the default audience and switch state clear before saving.
- R2 / F2. Explicit Create adds the named definition and pinned offer here only. Do not move the native filter or change any switch.
- R3 / F3. Cancel discards. Reject blank names, conflicting captions, incomplete or invalid conditions and stale sources. Keep a refused draft available with a useful message. Prevent double submits. Reject dormant references to the same name in other views. If persistence is unconfirmed, tell the user to check the base before retrying because the model may already include the change.

### Acceptance examples

Every scenario starts in a separate sandbox. Open excludes done tasks, showing Alpha (open high) and Beta (open low), hiding Gamma (done low). All is a second view. Low means priority is low.

| ID | Action | Outcome |
| --- | --- | --- |
| AE9 | Choose New quick filter and define Low | Preview shows Beta alone. |
| AE10 | Create Low and turn it on | Open shows Beta alone. |
| AE11 | Create Low | Open still shows Alpha and Beta, with Low off. |
| AE12 | Create Low | Only Open offers Low, pinned. |
| AE13 | Create Low | Open keeps its own rule excluding done tasks. |
| AE14 | Cancel after previewing Low | File bytes remain identical through the save window. |
| AE15 | Add an unfinished second condition to Low | Creation is blocked until the condition is completed or removed. |
| AE16 | Submit Low twice and correct the second name to Later | Switching Later on shows Beta without re-entering the condition. |

ATDD Review approved the separate outcomes. Use one shared fixture and fresh switches. Check conflicts, malformed structures and unavailable sources with focused tests. Exercise a phone layout as well.

## Planning Contract

KTD1. Extend the [adapter](../../src/bases/draft.ts) for blank conditions. Read the native section again on submission. The editor can omit unfinished rows, so compare displayed conditions with the captured structure. Block a mismatch. Recheck the source before capture.

KTD2. A pure creation operation in [definitions](../../src/definitions/) reads the latest base, validates the destination and preserves other data. Use [confirmed changes](../../src/authoring/change.ts) once. Display vault text as text. No new storage for switches.

```mermaid
flowchart LR
  Actions --> New --> Conditions --> Preview
  Preview --> Cancel
  Preview --> Create --> Validate --> Change --> Confirm
  Validate --> Refusal --> Conditions
```

## Implementation Units

**U2 (R1–R3, AE9–AE16)**. One releasable creation path. First exercise the existing actions in a failing example. Extend the four acceptance layers under `test/acceptance/`. Share the UI with Preview, guard capture in the adapter, add the creation transform and connect it to the view action. Update the guide. Defer editing a shared definition, descriptions, audience changes and search integration to their own increments.

## Verification Contract

Follow the [engineering practices](../engineering/practices.md) and working rules in [the ATDD pack](../../compound-packs/atdd/examples.md). Observe results and persisted choices independently. Run build, lint, unit, verdict and coverage checks and the full host suite on an isolated display. Record evidence in the ledger. Require passing Linux and SonarQube checks at the PR head, then verify main and zero open issues before further work.
