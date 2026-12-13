---
title: Find and create from one toolbar field
date: 2026-12-13
type: feat
topic: quick-filter-search
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Find and create from one toolbar field

## Goal Capsule

One searchable control and the pills, per the [approved design](../reports/2026-12-13-quick-filter-ux/README.md). The next story covers individual cards and base scope.

## Product Contract

R1 / F1. Type directly or tap to search. Show how many filters are on without taking space from the first pill as the number changes. New is visible even when the search is empty. Move less frequent view actions into search. Keep Shift+Enter on the field for view actions, Enter to browse, and existing keyboard, switching and mobile behaviour.

### ATDD Review

Approved under owner delegation. Each starts with an independent fixture and checks one outcome.

- AE31. In [Many](../../test/acceptance/specs/view-choices.spec.ts), type hi from the toolbar without opening anything first. Only High should appear in search.
- AE32. In the empty Phone / Tasks view, open search and tap New. The blank draft accepts Low. Exercise this route in the existing [AE11 phone creation](../../test/acceptance/specs/phone/authoring.spec.ts), preserving its result and switch checks.

## Planning Contract

Reuse Obsidian’s fuzzy search, keyboard handling and mobile sheet. Position the desktop results near the field where supported. Keep authoring in existing actions and selectors in the concrete driver. No new input to the save path.

## Implementation Units

U6 (R1, AE31–AE32). Observe direct typing on main. Replace the permanent controls. Keep all old actions reachable in tabs, embeds and blocks. Check the active count, focus restoration, menu handoff and layout.

## Verification Contract

Follow the [example rules](../../compound-packs/atdd/examples.md) and [gates](../engineering/practices.md) on the submitted and integrated revisions.
