---
title: Keep the quick filter list open for repeated changes
date: 2026-12-13
type: fix
topic: keep-filter-list-open
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Keep the quick filter list open for repeated changes

## Goal Capsule

A user setting up a view can add and pin several filters in one visit. Today each action loses the search and scope.

## Product Contract

R1. Keep Entire base, the typed search and the user's place in the list. Disable Add on the chosen card and show Added after confirmation. Keep the existing notice.

R2. Pin and unpin update the card and toolbar while browsing continues. The user can dismiss the list as usual. A different view or conflicting change still invalidates it.

### ATDD Review

Approved under delegation. Start each example with a fresh Everything view offering High and Medium unpinned. Low and Lower are available across the base.

| ID | Action | Expected result |
| --- | --- | --- |
| AE50 | Search Entire base for Low and add Low, then Lower | Both matching cards show disabled Added in the same search. Both choices persist unpinned. |
| AE51 | Pin High and Medium, then unpin High in This view | Each pin reflects the change. Dismiss once and only Medium has a pill. |
| AE52 | Add Low and Lower before the first save finishes | Both cards show Added in the open list. |

Repeat AE50 with two taps on the phone layout using High and Low as the two base-only filters.

## Planning Contract

Preserve the existing Obsidian picker and confirmed save path. Refresh only the affected controls. Avoid overlapping saves and duplicate taps. Changing scope must use the current choices.

## Implementation Units

U10 (R1, R2, AE50–52). Reproduce both dismissals, keep the list across the expected redraw, and exercise repeated actions.

## Verification Contract

Follow the [ATDD rules](../../compound-packs/atdd/examples.md) and [engineering checks](../engineering/practices.md). Run the isolated Obsidian suite, check saved choices, and verify Linux and analysis before and after integration.
