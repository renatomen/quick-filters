---
title: Open a draft directly from the inspector
date: 2026-12-13
type: feat
topic: quick-filter-inspector
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Open a draft directly from the inspector

## Goal Capsule

Complete the [approved inspection flow](../reports/2026-12-13-quick-filter-ux/README.md). A filter saved in the base alone should be editable without first assigning it to the current view.

## Product Contract

R1 / F1. Show where the definition is available. Let a user edit or duplicate it from the query inspector, including a definition in no views. Edit starts with its actual audience. Duplicate opens a new draft with the source text and query, retaining any active original filter in the preview. Never write before an explicit save.

### ATDD Review

Approved under delegation. Use the [Cards fixture](2026-12-13-1826-feat-quick-filter-cards-plan.md) afresh for each outcome. Everything offers Project and High. Low is defined but offered nowhere.

| ID | Action | Outcome |
| --- | --- | --- |
| AE44 | Inspect Low across the base | Edit and Duplicate are both available. |
| AE45 | Edit Low from inspection and cancel after previewing Beta | The base stays byte-identical through the save window. |
| AE46 | Update the description of Low in the inspector draft | The card shows the new description under Entire base. |
| AE47 | Save an edit of Low without selecting any views | Everything still offers only Project and High. |
| AE48 | Duplicate Low and save as Later | Everything gains Later and still does not offer Low. |
| AE49 | Sync a new Inbox view offering Low during inspection | The open inspector now lists Inbox. |

## Planning Contract

Use the same native editor and confirmed change as the normal Edit path. Confirm the target on open. Treat zero references as a real starting audience and reject a concurrent addition. Use text-only labels for view names.

## Implementation Units

U9 (R1, AE44–49). Observe missing inspection actions. Connect Edit and Duplicate, verify assignments, conflict, cancellation and creation. Keep ordinary switching independent.

## Verification Contract

Use the [ATDD rules](../../compound-packs/atdd/examples.md) and [checks](../engineering/practices.md). Exercise the full isolated suite and verify Linux and analysis on both revisions.
