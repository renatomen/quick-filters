---
title: Manage a filter directly from its pill
date: 2026-12-13
type: feat
topic: quick-filter-pill-actions
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Manage a filter directly from its pill

## Goal Capsule

Let a user edit or unpin the filter already under their finger. Keep the [approved design](../reports/2026-12-13-quick-filter-ux/README.md) and the existing list route.

## Product Contract

R1 / F1. Right-clicking, using the context menu key or Shift+F10, and holding a pill on a phone should open its actions. A normal tap still switches. A sideways swipe scrolls. The menu inherits existing restrictions. Opening or dismissing the menu makes no change.

### ATDD Review

Approved under owner delegation. Each example has one observable outcome and its own vault and device state.

| ID | Starting example and action | Outcome |
| --- | --- | --- |
| AE28 | High is on in Tasks/Open. Right-click High. | Edit and Unpin are offered. |
| AE29 | With High on, open its pill menu by keyboard and choose Unpin. | Open still offers High, now unpinned. |
| AE30 | On a phone High is pinned and off. Hold the pill then dismiss its actions. | High stays off. |

Use the [draft fixture](../../test/acceptance/specs/preview.spec.ts) on desktop and a one-note fixture for touch. The phone case must establish the actions actually opened.

## Planning Contract

Use Obsidian's shared actions and menu. Scope gestures to each rendered button. Avoid global listeners and extra controls. Keep policy and saves in authoring.

## Implementation Units

U5 (R1, AE28–AE30). Exercise the real pill, observe the absent actions, share action lookup and handle context gestures. Verify keyboard, touch and ordinary switching. Document the shortcuts.

## Verification Contract

Follow the [local example rules](../../compound-packs/atdd/examples.md) and [integration gates](../engineering/practices.md). Verify the complete suite on an isolated desktop, Linux and SonarQube. A phone profile cannot establish native iOS gesture behaviour.
