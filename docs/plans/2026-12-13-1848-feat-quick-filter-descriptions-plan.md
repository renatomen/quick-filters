---
title: Describe a quick filter in the draft
date: 2026-12-13
type: feat
topic: quick-filter-descriptions
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Describe a quick filter in the draft

## Goal Capsule

Explain when to use a filter without making the user interpret the expression. Follow the [approved direction](../reports/2026-12-13-quick-filter-ux/README.md) and keep the full query available.

## Product Contract

R1 / F1. A description is optional plain text, shared like the definition. Show it on the card. A filter with no description gets a summary of its query. Editing only the description leaves conditions, pins and active switches as they were. Save as new carries over the draft text.

### ATDD Review

Approved under delegation. Give Low the query for low priority in Tasks / Open. Each check starts with a separate fixture.

| ID | Action | Outcome |
| --- | --- | --- |
| AE39 | Browse an existing Low described as Can wait | The card says Can wait. |
| AE40 | Create Low with Can wait and reopen the base | The card says Can wait. |
| AE41 | Edit only the shared description to Next week | The card says Next week. |
| AE42 | Clear the description | The card shows the query summary again. |
| AE43 | Change the draft text to Next week and save as new Later | Only Later has the new text. |

## Planning Contract

Keep optional description text on the base definition and read it as text only. Make no migration. Protect hand-written fields and detect stale text inside the confirmed change. Test whitespace, a stale edit, retaining metadata and fallback summaries. No new storage location or network access.

## Implementation Units

U8 (R1, AE39–43). Observe the existing card ignoring the description, teach the reader and draft about it and verify through the UI. Update the guide and report.

## Verification Contract

Follow [local ATDD](../../compound-packs/atdd/examples.md) and [gates](../engineering/practices.md). Include full isolated acceptance and both PR and main verification.
