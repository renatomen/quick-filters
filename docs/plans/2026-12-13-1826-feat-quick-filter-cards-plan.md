---
title: Inspect and manage filters in search
date: 2026-12-13
type: feat
topic: quick-filter-cards
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Inspect and manage filters in search

## Goal Capsule

Help people understand what a filter means without applying it. Use the [approved design](../reports/2026-12-13-quick-filter-ux/README.md) for discovery in a view and across the base.

## Product Contract

R1 / F1. Tap a card to inspect its query beside results when space permits or under the card on a phone. Show a summary and where it is offered. Keep switching separate with a labelled button or Enter. Leave the list open for more switches.

R2 / F2. Start with This view to preserve existing list results. Entire base includes the other definitions and keeps typed words. Let people add a filter from the base without applying it. Provide a pin control on cards in the view, separate from switching or editing. Authored changes may close the list as they do in the existing menu.

### ATDD Review

Approved under delegation. Each case starts with its own vault. Cards defines Project (project tag), High and Low by priority. Everything offers Project pinned and High unpinned.

| ID | Action | Outcome |
| --- | --- | --- |
| AE33 | Open search in Everything | Choose This view or Entire base. |
| AE34 | Find Low across the base | Low is listed as available to add. |
| AE35 | Add Low from its card | Everything offers Low unpinned. |
| AE36 | Pin High from its card | High gains a pill. |
| AE37 | Inspect High | Its exact priority query is visible. |
| AE38 | Inspect High without switching | Both high and low notes remain visible. |

Also exercise the query on a phone and retain all switch, keyboard and menu cases.

## Planning Contract

Reuse the search prompt, definition readers and confirmed pin/add changes. Keep vault text plain and switches local. Leave description editing for a separate change.

## Implementation Units

U7 (R1–R2, AE33–AE38). Observe the missing scope choices. Add scope, card details and shortcuts. Check placement on desktop and phone, retained query and explicit writes. Update the guide.

## Verification Contract

Follow [example rules](../../compound-packs/atdd/examples.md) and [gates](../engineering/practices.md) on the submitted and integrated revisions.
