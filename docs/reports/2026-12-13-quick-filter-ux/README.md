# Quick filters without a workbench

**13 December 2026 · Owner-approved design direction**

[Implementation plan](../../plans/2026-12-13-1554-feat-quick-filter-drafts-plan.md) · [Progress](../../build-log.md#quick-filter-drafts-2026-12-13)

The [user guide](../../../README.md) describes the current implementation. The [offline mockup](mockup.html) preserves the approved design exploration. The implementation uses Obsidian’s native condition editor and search.

| Area | Implementation and decisions |
| --- | --- |
| Private draft | [Preview](https://github.com/renatomen/quick-filters/pull/19), [New](../../plans/2026-12-13-1637-feat-create-quick-filter-plan.md) and [Edit](../../plans/2026-12-13-1657-feat-edit-quick-filter-plan.md) share the independent editor. No scratch file or view. |
| Availability | [This view, All views and Selected](../../plans/2026-12-13-1717-feat-quick-filter-availability-plan.md). All applies to existing views. New filters start off and are pinned here only if included. |
| Everyday controls | [Pill actions](../../plans/2026-12-13-1735-feat-quick-filter-pill-actions-plan.md) and [search](../../plans/2026-12-13-1807-feat-quick-filter-search-plan.md) replace the separate toolbar menus. The earlier conversion actions remain available. |
| Discovery | [Cards](../../plans/2026-12-13-1826-feat-quick-filter-cards-plan.md) open the query alongside desktop results or within the card on small screens and mobile. The switch is separate. Search starts in This view to preserve familiar results. Entire base keeps the typed words. |
| Inspect before changing | [Edit and Duplicate](../../plans/2026-12-13-1910-feat-quick-filter-inspector-plan.md) are available for every filter, including those in no views. Inspection lists the current assignments. Saving a duplicate starts with the usual defaults. |
| Shared text | [Descriptions](../../plans/2026-12-13-1848-feat-quick-filter-descriptions-plan.md) live on the definition. Existing filters show a summary until a description is supplied. |

A person browsing a base should be able to create, inspect, try and edit a reusable filter without leaving the view or preparing a temporary one. They should be able to abandon a draft and carry on where they were. The native editor experiment showed a way to do this in Obsidian 1.15.1.

## Owner approval

On 13 December 2026 the owner approved proceeding with the independent editor direction after seeing the native controls working in isolation. They said “excellent... that's what I'm talking about” and asked for the brainstorming, decisions, approval and mockup to be kept here for contributors.

The approved direction is to **remove the workbench workflow, reuse the native builder inside a private draft, and simplify the everyday controls to search and pills**. The owner asked for a high standard of usability on desktop and mobile. The working examples illustrate that direction. Exact wording, layouts and defaults remain open to validation. This record does not approve a release or claim the redesign has shipped.

## Start here

- [UX review and usability exercises](ux-review.md) explains the friction, design rationale, interaction rules, responsive behaviour and five tasks to try.
- [Interactive mockup](mockup.html) is a single offline file. Open it in a browser from a checkout. If the repository viewer shows source, download that file and open it locally. No server, account, package installation or vault is needed. **Desktop** and **Phone** have independent sample data. **Reset both** reloads the original examples.
- [Native editor findings](native-builder/findings.md) contains the actual desktop and emulated phone screenshots, 30 session results, a positive control and limitations. [Reproduction instructions](native-builder/reproduce.md) include the fixture, the [probe](native-builder/probe.js) and expected observations. This experiment used real native controls. The mockup simulates conditions and saving.

Try this first in the mockup. With **Today** on, search for **Tomorrow**, open the card and compare the current preview with **Preview base**. Then make a new filter for two selected views. Confirm that the original rows stay put. Right-click a pill or hold it on a phone and cancel an edit. The card also gives access to editing without a gesture.

[![Desktop study with High priority selected and Today active](mockup-desktop.png)](mockup.html)

### Maintaining the offline study

The page allows only its own hashed script and style blocks. After editing either block, run this from the report directory and copy the two printed hashes into the corresponding directives in `mockup.html`. Leave the surrounding quotes in place. Reload from disk and test both layouts.

```sh
node -e "const html=require('node:fs').readFileSync('mockup.html','utf8').replaceAll('\r\n','\n'); for(const tag of ['script','style']) console.log(tag+'-src sha256-'+require('node:crypto').createHash('sha256').update(html.split('<'+tag+'>')[1].split('</'+tag+'>')[0]).digest('base64'))"
```

## Why the owner asked for a redesign

The owner had to keep a spare view to build conditions, find a separate actions menu, move a rule into a quick filter and later find somewhere to put the rule back for editing. They expected filters defined once in a base to be discoverable across its views. A view-only list and a separate menu for adding existing filters made that hard to discover.

The implementation at `881496b` before the redesign reflects the original [plan](../../plans/2026-12-10-001-feat-bases-quick-filters-plan.md). Requirements R15 to R17 describe converting a view rule and editing by copy. For the redesign, the new draft workflow below supersedes those assumptions. The old plan and [current user guide](../../../README.md) remain useful for existing behaviour.

## Decisions and owner requirements

1. **One place to find or make a filter.** Keep a directly searchable field visible beside the pills. Opening it lists cards with names, descriptions, query inspection, a view or base indicator and pin controls. Provide a visible New action and a switch between the current view and entire base. Retire the separate permanent actions menu.
2. **Keep three operations distinct.** Available in determines which views offer a shared definition. Pin keeps a shortcut in one view. On narrows this view in this place on this device. Availability and pinning are authored configuration. Switching is local and never writes a base or note. Active quick filters combine with AND on top of the existing base and view constraints.
3. **Choose the audience explicitly.** Offer this view, all views or selected views with a checkbox per view. Adding to a view reuses the base definition. Removing from one view and deleting from the whole base are separate actions. Never switch on a filter across other views as a side effect of assignment.
4. **Own the draft.** Use a fresh native editor with a single Conditions section and an in-memory callback. Never borrow the mounted editor, temporarily replace the live view's conditions or create a scratch view or note. Opening, previewing, editing and cancelling leave the live query, switch state, layout and files alone. Only an explicit save changes the definition and intended assignments. Saving an active definition can then change results.
5. **Keep actions close to the filter.** Right-click a pill for Edit and Unpin. Provide the same actions from the list and a touch equivalent. Keep caption-only pills, filled when on and outlined when off. An active unpinned filter stays visible until switched off.
6. **Adapt to available width.** Show an adjacent inspector when there is room and fold details under a card when narrow. Keep the current filter visible, retain search and position, and make authoring work with a phone keyboard. Preserve support for tabs, embeds and inline blocks.

## Suggestions still to validate

| Question | Working choice in the mockup | What could change it |
| --- | --- | --- |
| What does a card tap do? | Inspect. A separate switch changes the results. | People tap the name to switch. Compare a larger switch target with an explicit Details action. |
| How should the list open? | Entire base, with availability shown on every card. The chevron browses without focusing the input. | Try a busy base and test how easy it is to find a local filter. |
| What happens on creation? | Offer and pin here, initially off. Optional description with a summary fallback. | Repeated immediate switching may justify a separate Create and apply action. |
| What does All mean? | All existing views at save time. | Including future views needs a deliberate inheritance and storage decision. |
| How should shared edits work? | Show affected views and offer Duplicate or Save as a new filter. | Validate the wording, removal warnings, recovery and conflict handling. |
| What does preview count? | Replace the edited filter in this view, keep the others, and offer a base comparison. | Verify exact semantics for native search, limits, groups, formulas, large bases and multiple active filters. The experiment proved only a single active filter case. |
| What about existing view rules? | Copy from view as an optional starting point. Explain when the original will keep narrowing. | Decide whether a separate, explicit move operation is still needed for existing users. |

Also test Clear with Undo, creating from an empty search, long captions, many pins, screen-reader announcements and reduced motion. The example's data model, numeric IDs and simplified expression syntax are illustrative. Existing files use captions as references. The description examples cover round trips, clearing text and saving a separate copy.

## Where to continue

Use the [examples](../../../test/acceptance/specs/preview.spec.ts) and [ledger](../../build-log.md#quick-filter-drafts-2026-12-13) to check what has been exercised. Desktop Obsidian runs the phone and tablet profiles. The main remaining validation is on physical devices. Try typing with a software keyboard, holding a pill, scrolling a long list, rotating with a query open and leaving the app during a draft. Check VoiceOver and TalkBack focus and the ability to reach the save and cancel controls. Repeat in a file, an embed and a Bases block before making a release decision.

The comparative base preview and Clear with Undo in the design exploration remain proposals. Preview counts apply to the originating view before search and row limits. Switching and inspection keep search open. A confirmed pin or availability change can close it.

### Original exploration

**First acceptance scenario** — With a sorted, already filtered view and High switched on, open High for editing, change priority to low and preview Beta. Alpha and Delta must remain visible behind the editor. Cancel and reopen. High must still mean high. Observe the live results and files throughout, including after the normal save delay. The [fixture](native-builder/reproduce.md) supplies those names and conditions.

The following sequence records the original proposal. Follow the [engineering practices](../../engineering/practices.md) for integration. The owner delegated scenario approval to ATDD Review and authorized publishing and merging checked increments for the redesign. Release approval is separate.

1. Prove the above cancellation case in the plugin. Isolate the version-sensitive native adapter in [src/bases](../../../src/bases/). Check capabilities, clear callbacks on close and withhold editing if isolation fails. Review the [characterization notes](../../research/bases-characterization.md) and [evaluator](../../../src/bases/evaluator.ts).
2. Prove creation and explicit save independently. Check incomplete rows, invalid criteria, final keystrokes, normalized expressions, concurrent changes and failed saves. Keep native view filters intact. Use [Bases' existing save path](../../../src/bases/change-in-memory.ts) and preserve unrelated changes. The [current editing path](../../../src/authoring/edit.ts) and [conversion path](../../../src/authoring/save-as-quick-filter.ts) explain which writes must disappear.
3. Cover assignment, pinning, shared changes, undo and the [picker](../../../src/ui/picker.ts) and [pill](../../../src/ui/toggles.ts) interactions. Keep file format compatibility and the [local switch store](../../../src/state/switch-store.ts) under test. Update old behavioural expectations explicitly as their replacements land.
4. Repeat on embedded and inline bases, with multiple live places and real mobile keyboards. Check interruption, cleanup and accessibility. Update the user guide when the behaviour ships.

No production changes accompanied this report. The native experiment captured drafts in memory. Committing them safely to the base and validating the proposed interactions with people remain ahead.
