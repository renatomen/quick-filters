---
title: Edit a shared quick filter in isolation
type: feat
date: 2026-12-13
topic: quick-filter-editing
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Edit a shared quick filter in isolation

## Goal Capsule

Let people change an existing definition with the same private controls used to [create](2026-12-13-1637-feat-create-quick-filter-plan.md) it. Keep their place and the view's native conditions. The [design record](../reports/2026-12-13-quick-filter-ux/README.md) sets the direction. The owner delegated example approval and authorized checked increments. Releases remain separate.

## Product Contract

**Problem frame and key decision** Edit still puts a copy into the live view. Make Edit open the isolated preview (session-settled: user-approved - chosen over a workbench so people can adjust a rule without changing any results until Save). Replace the transitional Preview action. Keep deliberate conversion available as Copy to view filter, with its existing discard and save-over protections.

- R1 / F1. Edit starts with the selected rule and lists the views that use it. Trying changes, reopening and cancelling follow [AE1–AE8](2026-12-13-1554-feat-quick-filter-drafts-plan.md).
- R2 / F2. Save explicitly updates the shared rule. Existing switches and pins stay in place. Save as new creates a separate pinned, inactive definition here. Clearly distinguish the impact of each action.
- R3 / F3. Recheck the original rule and affected views at the point of change. Refuse missing, ambiguous or changed originals. Avoid rewriting an untouched rule just because the editor normalized it. Keep rejected drafts open.

### Acceptance examples

Use the Tasks fixture from AE1 with a second view All also offering High, unpinned. Open shows Alpha and Delta with High on. Each check owns its sandbox and setup.

| ID | Action | Observable result |
| --- | --- | --- |
| AE17 | Choose Edit for High | The file remains unchanged through the save window. |
| AE18 | Change high to low and save the shared rule | The active view shows Beta without another switch. |
| AE19 | Save the same change and reopen | The rule in the base now asks for low priority. |
| AE20 | Inspect the draft before saving | Both Open and All appear in the affected views. |
| AE21 | Save the low draft as a new rule named Low | High retains its original criteria alongside Low. |
| AE22 | Change the low replacement to a separate draft while High remains active | No notes match both priorities in the preview. |

ATDD Review approved these outcomes separately. Reuse the earlier phone and cancellation examples through Edit. Keep explicit copy scenarios and their assertions by naming that operation directly. Follow up with cards and pill actions separately.

## Planning Contract

Compare the original definition and view references in a pure operation at the existing confirmed write boundary. Preserve other keys, choices and native conditions. Use the existing capture checks, caller identity and local switches. Share the draft modal and display vault text as text.

## Implementation Units

**U3 (R1–R3, AE17–AE22)**. First observe the file mismatch for Edit. Connect the existing native draft to explicit shared Save and Save as new through authoring, the definition transform and the view actions. Update the four acceptance layers and exercise stale changes in unit tests.

## Verification Contract

Run [all required checks](../engineering/practices.md) including an isolated full host suite, review security and lifecycle risks and record the ledger. Verify both jobs on the submitted head and the integrated SHA with zero open issues before moving on.
