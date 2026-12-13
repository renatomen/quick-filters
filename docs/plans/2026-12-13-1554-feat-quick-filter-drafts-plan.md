---
title: Try a quick filter while keeping the view in place
type: feat
date: 2026-12-13
topic: quick-filter-drafts
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Try a quick filter while keeping the view in place

## Goal Capsule

A person looking at open high priority tasks can try low priority and see the matching notes without changing their place. The owner approved this design direction on 13 December and delegated scenario approval to ATDD Review. The owner authorized checked PRs and squash merges for this redesign. Releases are separate.

## Product Contract

### Problem frame and summary

Today Edit puts a copy into the view. That changes results, writes the base and effectively requires a spare view. The first story makes an editable preview useful on its own. Until explicit saving is safe, label the new row action **Preview**, explain that changes are discarded and keep the existing Edit contract separately available. Do not offer Preview during an existing copy edit.

### Key decisions

- **Isolated authoring** (session-settled: user-approved - chosen over a temporary view because even a hidden write could affect other places). Keep native conditions, suggestions and expressions. Create no note, view or workspace tab.
- **One searchable entry point and pills** (session-settled: user-approved - chosen over separate menus because users could not find authoring). The existing row is the entry point during migration. No additional toolbar button.
- **Responsive inspection** (session-settled: user-approved - chosen over a fixed desktop dialog because phone users need context). Inspect beside cards on wide screens and under them on narrow screens. Keep the keyboard and touch routes equivalent.

### Requirements and flows

- R1 / F1. From a filter offered here, choose Preview. Start with its definition. Changing a condition refreshes the preview. Explain that counts cover candidates meeting base and view conditions before search and limits. Substitute the draft for the chosen filter and retain other valid active filters.
- R2 / F2. The live view, switches and files stay as they were. Cancel, Escape, dismissal and unload discard the draft. Reopening starts fresh.
- R3 / F3. Distinguish no matches from unusable criteria or unavailable native controls. A failed preview must never start a live edit. Display vault content as plain text.

### Acceptance examples

Each example starts from its own clean sandbox. Tasks has Open sorted by name, excluding done notes. Alpha and Delta are open and high priority, Beta is open and low, Gamma is done and low. High asks for high priority and is on. Gamma deliberately has low priority to expose loss of the view rule.

| ID | When | Observable result |
| --- | --- | --- |
| AE1 | Preview High and change priority from high to low | Only Beta matches in the preview. |
| AE2 | Try low while High is on, then cancel | Open continues to show Alpha and Delta throughout. |
| AE3 | Make the same change and cancel | The base bytes stay identical through both save windows. |
| AE4 | Cancel low and preview High again | The fresh draft matches Alpha and Delta. |
| AE5 | Add open low Echo and switch on another rule excluding Echo, then try low | Only Beta matches. |
| AE6 | Try a priority that no task has | The preview reports zero matches. |
| AE7 | Turn off the plugin while the low priority draft is open | The draft closes. |
| AE8 | On a phone with only Alpha and Beta, try low, dismiss suggestions and cancel | The view still shows only Alpha. |

ATDD Review approved these separate outcomes under the owner's delegation. Assert the starting state before acting. Avoid relying on timing, previous switches, internal method calls or a missing selector as evidence.

## Planning Contract

### Technical decisions

KTD1. The 1.15.1 disposable-vault experiment ([native editor findings](../reports/2026-12-13-quick-filter-ux/native-builder/findings.md)) exercised a fresh section and editor in a Modal on desktop and emulated mobile. These are private, version-sensitive APIs. Keep constructor checks and read-only context inside `src/bases/`. Never reuse a live section, supply a live query or attach a save callback. Dispose listeners and ignore late updates. Check the original place and view before using a retained handle.

KTD2. Use the original results map as described in [characterization](../research/bases-characterization.md). Its entries precede the quick filter overlay. Reading rendered rows would miss Beta. Reuse the evaluator. Bound the list of examples and label truncated results. Do not promise a vault-wide comparison.

```mermaid
flowchart LR
  Row --> Modal --> Native[Private editor with cloned criteria]
  Native --> Evaluation
  Candidates[View candidates] --> Evaluation
  Others[Other active rules] --> Evaluation
  Evaluation --> Matches[Preview in modal]
  Modal --> Discard
```

KTD3. Count completed conditions only. Clear stale results when the draft is empty or invalid. Announce the count politely and keep Cancel reachable at phone width. Serialization can omit incomplete rows or normalize expressions. Preview is disposable. Before adding Save, prove completeness and final focused input capture, preserve untouched criteria and guard against concurrent changes.

## Implementation Units

### U1. Isolated preview (R1–R3, AE1–AE8)

One user-visible capability. Use a separate specification in `test/acceptance/specs/`, domain steps in `test/acceptance/dsl/quick-filters.ts`, the Obsidian driver interface and its WebdriverIO implementation. Observe the actual available actions on the old build first. Then connect the existing authoring actions to the modal in `src/ui/` through a narrow view capability in `src/bases/locator.ts`. Reuse `src/bases/evaluator.ts`. Verify edits with native controls, poll for the exact matches, monitor live draws and watch bytes while open and again through the save window after cancellation. Cover unsupported native capabilities with focused tests. Document the temporary distinction in the user guide.

### Subsequent stories

Plan and review each example before building its own checked increment. No later story is required for U1 to work.

1. Create from blank with explicit Save, initially off and pinned here. Add optional copy from view without changing the original. Verify incomplete inputs, collisions, failure recovery and a fresh reload.
2. Replace copy-based Edit with explicit shared Save, affected views and Save as new. Preserve other edits, pins, switches and existing files. Migrate the old copy examples explicitly. Test stale sources and write failures.
3. Offer here, all existing views or checked views. Keep availability, pinning and switching independent. Show the impact before removing a view.
4. Consolidate into the always-visible searchable field and pills. Browse the base or this view. Show cards with names, optional descriptions, query fallback, scope and pins. Inspect independently of switching. Keep an active unpinned pill until switched off. Add pill context actions and touch equivalents, clear with undo and empty-search creation.
5. Verify each surface in tabs, embeds and inline bases, multiple places, phone and tablet layouts, keyboard and touch. Check actual phone keyboards separately. Keep the approved offline mockup and experiment under `docs/reports/2026-12-13-quick-filter-ux/` for comparison.

## Verification Contract

Follow [practices](../engineering/practices.md) and the working rules in the ATDD pack ([examples](../../compound-packs/atdd/examples.md), [layers](../../compound-packs/atdd/layers.md), [verification](../../compound-packs/atdd/verification.md)). Record the meaningful failure and passing evidence in the [ledger](../build-log.md). Run build, lint, unit, verdict and coverage locally. Run the whole host suite only on an isolated display. Review vault data, private API and lifecycle boundaries.

**Definition of done** All U1 outcomes pass. Only merge a current head with Linux and SonarQube success and zero new issues. Verify the integrated SHA and zero open issues before starting the next increment.
