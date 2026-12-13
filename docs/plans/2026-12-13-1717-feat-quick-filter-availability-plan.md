---
title: Choose which views offer a quick filter
date: 2026-12-13
type: feat
topic: quick-filter-availability
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Choose which views offer a quick filter

## Goal Capsule

Give the user control of where a filter is available without visiting each view. The [approved study](../reports/2026-12-13-quick-filter-ux/README.md) and owner delegation authorize ATDD-reviewed increments and checked integration.

## Product Contract

**Problem and decision** A filter offered here has to be added in every other view individually. Provide This view, All views and Selected with a checkbox per view (session-settled: user-directed - chosen over per-view maintenance). All includes the views present at save time.

- R1 / F1. Choose availability while creating or editing. Creation defaults to this view. Edit starts with the current choices. Show selected views and warn about removed shortcuts and switches before saving.
- R2 / F2. Keep retained pins, add new views unpinned, pin a new definition here only if selected. Keep assignment separate from switching. No selection leaves a definition in the base, available via Add quick filter to this view.
- R3 / F3. One explicit save applies the draft. Refuse stale view lists or malformed choices. Forget removed switches after success. Cancel leaves the base unchanged.

### Acceptance examples

Start with the independent Tasks fixture from [AE9](2026-12-13-1637-feat-create-quick-filter-plan.md) with Open, All and Inbox. Low asks for low priority. Each check starts fresh.

| ID | Action | Outcome |
| --- | --- | --- |
| AE23 | Open a new filter from Open | The three availability options are offered. |
| AE24 | Create Low for all views | Open offers it pinned and All and Inbox offer it unpinned. |
| AE25 | Select only Open and Inbox and create Low | Only those two views offer it. |
| AE26 | Edit Low and remove Open from the selection | Open stops offering it and Inbox keeps it. |
| AE27 | Change the selected views and cancel | The base stays byte-identical through the save window. |

ATDD Review approved these outcomes independently. Exercise touch selection, preservation of arbitrary settings, malformed and changed view lists and pin defaults separately.

## Planning Contract

Use a single transformation of the latest base through [confirmed changes](../../src/authoring/change.ts). Bind the view list at open. Compose with creation and revision including an availability-only save. Keep all names plain text. No extra view or raw vault writes.

## Implementation Units

**U4 (AE23–AE27, R1–R3)**. Observe the missing options in the current draft, add availability controls to the shared editor and bind them through authoring to the definition change. Keep the [shared edit](2026-12-13-1657-feat-edit-quick-filter-plan.md) checks and keyboard paths. Update the user guide and ledger.

## Verification Contract

Follow the [working rules](../../compound-packs/atdd/examples.md) and [engineering practices](../engineering/practices.md). Run all local checks and the isolated host suite. Verify Linux and SonarQube for PR and integrated SHA, with zero open issues on main.
