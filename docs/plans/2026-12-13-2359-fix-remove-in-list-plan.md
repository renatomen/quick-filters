---
title: Remove multiple quick filters in the open list
date: 2026-12-13
type: fix
topic: remove-in-list
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Remove multiple quick filters in the open list

## Goal Capsule

Keep the list open when a user removes a quick filter from this view. Make the next removal possible without reopening the list.

## Product Contract

R1. After a confirmed removal, drop the card from This view. Keep the picker open even after the last removal. Retain the search and scope. In Entire base show the filter as available to add again. Keep Delete separate.

### ATDD Review

Approved under delegation. Use fresh Choices data from [U10](2026-12-13-2111-fix-keep-filter-list-open-plan.md) for each desktop example.

| ID | Action | Expected result |
| --- | --- | --- |
| AE53 | Remove High and then Medium in This view | Only Medium remains after the first removal. The open list is empty after the second. Both are available under Entire base. |
| AE54 | Search Entire base for High and remove it | High remains the only match with Add available. Everything offers only Medium. |
| AE55 | On a phone remove High from High and Low | Low alone remains in the list and can also be removed without reopening it. |
| AE56 | Remove High and press Enter | Medium switches on in the open list. |

## Planning Contract

Use the existing confirmed removal and queued saves. Refresh native suggestions so keyboard navigation follows the visible rows. Close other actions as before. Keep the existing active switch, other view and embedded base checks. If Bases cannot confirm a save, skip changes already queued behind it. Test refusal, exceptions and a fresh attempt in isolation.

## Implementation Units

U11 (R1, AE53–56). Reproduce the dismissal through the menu. Change only the removal flow, then verify repeated actions in both scopes.

## Verification Contract

Follow the [ATDD rules](../../compound-packs/atdd/examples.md) and [engineering checks](../engineering/practices.md). Check the isolated suite and verify Linux and analysis before and after integration.
