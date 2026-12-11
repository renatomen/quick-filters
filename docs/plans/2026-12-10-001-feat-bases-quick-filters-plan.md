---
title: Bases Quick Filters - Plan
type: feat
date: 2026-12-10
topic: bases-quick-filters
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: ce-brainstorm
execution: code
deepened: 2026-12-10
---

# Bases Quick Filters - Plan

## Goal Capsule

- **Objective:** Ship a free, open-source Obsidian community plugin that lets a user narrow any Bases view with named, reusable quick filters, switched on and off in one action, without changing the base file.
- **Authority:** The Product Contract governs behaviour. The Planning Contract governs how it is built. Where they conflict, the Product Contract wins and the conflict goes back to the repository owner.
- **Smallest valuable version:** Toggles only. U3 to U7 already replace cloned views; everything after is layered on.
- **Execution profile:** Small increments, in unit order. An increment is one numbered scenario: its specification, the one domain-language step and the one driver step it needs, and the least product code that makes it pass. Each increment is one isolated commit that leaves the plugin usable in a vault. Units only group increments; a unit is never built or landed as a whole. Development is trunk-based: commits go straight to `main`, with no feature branches and no pull requests (KTD13).
- **Stop conditions:** Stop and return to the owner, without falling back to file writes, if any of these holds.
  - U3 cannot narrow a view without writing the base file by either route in KTD1, under that decision's acceptance conditions.
  - U2 finds no technique that identifies the host note of an embedded base, or the block of a base written in a note, as KTD6 requires. The owner decides whether that surface ships without separate switch state or is dropped.
  - U2 shows Bases discards a custom top-level section when it rewrites a base file.
  - U2 shows Bases discards data inside view entries, so per-view choices could not follow a renamed view (KTD5).
  - A later unit can only pass by changing a base or note when a quick filter is switched.
- **Tail ownership:** The owner submits to the community directory and performs the real-phone check in U30.

---

## Product Contract

### Summary

A community plugin adds quick filters to Obsidian Bases: named filter criteria kept in the base, which each view opts into, and which narrow that view cumulatively on top of its own filter without changing the file.
Pinned quick filters sit as toggles beside the view's toolbar; the rest are reachable from a searchable list.
It is built as a ladder of small acceptance examples, starting from a single toggle.

### Problem Frame

Views in a base often differ by one small condition: include a tag, exclude a tag, one priority level.
Two workarounds exist today, and both cost too much.
Editing the view's filter by hand takes several steps each time and loses the previous setting.
Cloning the view once per variation leaves a long list of near-identical views, and reaching one still means opening the view switcher, typing to narrow it, and selecting.

Jira boards solve the same problem with quick filters: a row of toggles, each a saved condition, combined cumulatively over the board's own filter.
Bases has nothing equivalent, and the Obsidian roadmap lists nothing of the kind.

This plugin's toggles are private to the device, scoped per view, and never touch the file.

### Key Decisions

- **Switching never writes the file.** Active quick filters are applied in memory over Bases' own query. This keeps sync and version history quiet and makes switch state private to a device. There are two costs. The first is a dependency on undocumented Bases internals, accepted on condition of R21. The second is that a condition converted to a quick filter stops narrowing its view on other devices, where the plugin is not running, and when R21 applies, until it is switched on there.
- **Switch state is remembered per device, per place.** A place is the base's own tab, or one note that embeds or contains the base. State survives reopening and does not sync.
- **Defined per base, chosen per view.** A quick filter is defined once in the base. Each view decides which ones it offers and which it pins.
- **Authoring reuses Bases' native filter editor.** A user builds a filter in a view, then converts it to a quick filter from the plugin's own menu. The plugin has no rule builder and adds nothing inside Obsidian's filter editor.
- **Editing copies, then saves over.** Edit copies the criteria into a view's filter and leaves the quick filter intact. Saving under the same caption replaces it. While an edit is in progress the view says so and offers to save over or to discard the copy. An abandoned edit leaves the quick filter as it was.
- **Only switching is file-free.** Creating, editing, renaming, pinning and per-view choices change the base, so they sync with it.
- **Combination is AND only.** Every switched-on quick filter must match. OR within a filter is expressed inside its own criteria.
- **A narrowed view always shows why.** A switched-on quick filter is visible in the view, pinned or not, a count of switched-on quick filters is always in sight, and a view that cannot show its quick filters is not narrowed.
- **What sets it apart:** no file writes on toggle, per-view choice, pinned toggles plus searchable list, free and open source.

The diagram shows where each piece of information lives and how a view's results are derived.

```mermaid
flowchart TB
  B["Base: quick filter definitions, and each view's offered and pinned choices"] --> V[View in a place]
  D["Device: which quick filters are on, per place and view"] --> V
  V --> R["Results = base filter AND view filter AND every switched-on quick filter"]
```

### Requirements

**Narrowing a view**

- R1. A quick filter has a caption, unique within its base, and filter criteria written in Bases' own filter language.
- R2. Switching a quick filter on in a view narrows that view's results to notes that also match its criteria.
- R3. Switched-on quick filters combine with AND, with each other and with the base's and the view's own filters; they never widen results.
- R4. Groups, summaries, result counts and result limits apply to the narrowed results.
- R5. Switching a quick filter on or off never changes the base file or the note that contains the base.

**Switch state**

- R6. Each view keeps its own set of switched-on quick filters in each place it is shown: the base's own tab, and each note that embeds or contains the base.
- R7. A switched-on set is remembered on the device and restored when that place is reopened; it does not sync.

**Definitions and per-view choice**

- R8. Quick filters are defined once per base and stored inside the base, in a section of their own.
- R9. Each view chooses which of the base's quick filters it offers and which of those are pinned; these choices are stored in the base.
- R10. A new quick filter is offered, pinned and switched on only in the view where it was created until another view adds it.
- R11. Quick filter definitions and per-view choices survive changes made through Bases' own controls.

**Reaching quick filters in a view**

- R12. Pinned quick filters appear as toggles beside the view's toolbar.
- R13. Unpinned quick filters offered by the view are reachable from a list that can be searched by caption.
- R14. A view shows every quick filter that is switched on, pinned or not, and how many are switched on stays visible however many toggles there are.

**Authoring**

- R15. A user creates a quick filter by building a filter in a view with Bases' native filter editor, then saving it as a quick filter with a caption from the plugin's own menu.
- R16. Saving takes the view's whole filter, or one top-level condition when the view's filter requires all of its conditions; what is saved moves out of the view's filter.
- R17. Editing copies a quick filter's criteria into a view's filter for change in the native editor; saving under the same caption replaces the quick filter after confirmation. While the edit is in progress the view shows it and offers to save over or to discard the copy.
- R18. A user can rename, pin, unpin and delete a quick filter, and add it to or remove it from a view, without editing the base by hand.
- R19. Quick filters written into the base by hand are honoured.
- R20. Renaming a quick filter keeps its switched-on state on the device where it is renamed; deleting it removes it from every switched-on set.

**Resilience**

- R21. When quick filters cannot be applied to a view, that view shows its normal results, its toggles are disabled, and the user is told why; a toggle shows as on only when narrowing took effect.
- R22. A quick filter whose criteria Bases rejects is marked invalid and cannot be switched on.
- R30. A view is not narrowed in a place where its quick filters cannot be shown.

**Surfaces**

- R23. Quick filters work on base files opened on desktop, phones and tablets.
- R24. A base file embedded in a note offers the same quick filters as the file itself, and the same authoring and management actions.
- R25. A base written inside a note offers the quick filters defined within its own text, and create, edit, rename, pin, unpin, delete, add to view and remove from view through the interface, as a base file does. Most users cannot write a quick filter by hand, so authoring through the interface is what makes quick filters usable there. Quick filters written by hand in its text are honoured too.
- R26. Quick filters narrow Obsidian's built-in view types and view types added by other plugins.

**Distribution and delivery**

- R27. The plugin is free, open source, and submitted to the Obsidian community plugin directory in conformance with its guidelines.
- R28. The plugin is built one acceptance example at a time, in the order of the Implementation Units; each increment leaves it usable in a vault, and community submission follows the last.
- R29. Each acceptance example is an executable specification, written in the language of bases, views, notes and quick filters before the code that satisfies it.

### Key Flows

- F1. Narrow a view
  - **Trigger:** The user wants a subset of the current view.
  - **Steps:** Switch on a pinned quick filter, or find an unpinned one by caption and switch it on. Switch on more to narrow further. Switch off to widen back.
  - **Outcome:** The view shows notes matching its own filter and every switched-on quick filter. The base is unchanged.
  - **Covered by:** R2, R3, R5, R12, R13, R14
- F2. Create a quick filter
  - **Trigger:** The user has a condition they expect to reuse.
  - **Steps:** Build the condition in the view with the native filter editor. Choose to save it as a quick filter, pick the whole filter or one top-level condition, and give it a caption.
  - **Outcome:** The condition leaves the view's filter and becomes a quick filter offered, pinned and switched on in that view, so the results do not change on this device.
  - **Covered by:** R10, R15, R16
- F3. Edit a quick filter
  - **Trigger:** A quick filter's criteria need to change.
  - **Steps:** Choose to edit it. A copy of its criteria appears in the view's filter. Change the copy in the native editor. Save it under the same caption and confirm the replacement.
  - **Outcome:** The quick filter holds the new criteria and the copy has left the view's filter. Discarding instead removes the copy and leaves the quick filter as it was.
  - **Covered by:** R16, R17

### Acceptance Examples

Each example asserts one outcome and says nothing about how the plugin achieves it. The build order is the order of the Implementation Units.
Shared notes: "Alpha" is tagged project, high priority, open. "Beta" has no tags and is open. "Gamma" is tagged project and closed. "Delta" is tagged project, low priority, open.
"Project" is a quick filter for notes tagged project; "High" is a quick filter for high priority notes.
Unless an example says otherwise, the view offers the quick filters it names.

- AE1. Should narrow a view when a quick filter is switched on
  - **Covers R1, R2, R19.**
  - **Given** a base whose view shows "Alpha" and "Beta", and the base has the quick filter "Project"
  - **When** I switch on "Project" in that view
  - **Then** the view shows only "Alpha"
- AE2. Should restore the view when the quick filter is switched off
  - **Covers R2.**
  - **Given** "Project" is switched on in a view showing only "Alpha"
  - **When** I switch off "Project"
  - **Then** the view shows "Alpha" and "Beta"
- AE3. Should narrow within the view's own filter, never widen it
  - **Covers R3.**
  - **Given** a view that shows only open notes
  - **When** I switch on "Project" in that view
  - **Then** the view does not show "Gamma"
- AE4. Should show only notes matching every switched-on quick filter
  - **Covers R3.**
  - **Given** a view showing "Alpha", "Beta" and "Delta"
  - **When** I switch on "Project" and "High" in that view
  - **Then** the view shows only "Alpha"
- AE5. Should leave the base unchanged when quick filters are switched
  - **Covers R5.**
  - **Given** a base with the quick filter "Project"
  - **When** I switch "Project" on and then off in a view
  - **Then** the base is exactly as it was before
- AE6. Should show the normal view when quick filters cannot be applied
  - **Covers R21.**
  - **Given** quick filters cannot be applied in this version of Obsidian, and "Project" was switched on in a view
  - **When** I open that view
  - **Then** the view shows its normal results and tells me quick filters are unavailable
- AE7. Should keep one view's switches from affecting another view
  - **Covers R6.**
  - **Given** a base with two views that both offer "Project"
  - **When** I switch on "Project" in the first view
  - **Then** the second view still shows its normal results
- AE8. Should remember a view's switches when the base is reopened on this device
  - **Covers R7.**
  - **Given** "Project" is switched on in a view
  - **When** I close and reopen the base on the same device
  - **Then** the view shows only notes tagged project
- AE9. Should offer a view only the quick filters it has opted into
  - **Covers R9.**
  - **Given** a base with "Project" and "High", and a view that has opted into "Project" only
  - **When** I look for quick filters in that view
  - **Then** I am offered "Project" and not "High"
- AE10. Should keep pinned quick filters always at hand
  - **Covers R9, R12.**
  - **Given** a view that offers "Project" and "High", with "Project" pinned
  - **When** I open the view
  - **Then** I can switch "Project" without searching for it
- AE11. Should find an unpinned quick filter by its caption
  - **Covers R13.**
  - **Given** a view that offers the unpinned quick filter "High" among many others
  - **When** I search the view's quick filters for "hi"
  - **Then** I am offered "High"
- AE12. Should show an unpinned quick filter while it is switched on
  - **Covers R14.**
  - **Given** a view that offers the unpinned quick filter "High"
  - **When** I switch on "High"
  - **Then** the view shows that "High" is narrowing it
- AE13. Should make a quick filter from a view's current filter
  - **Covers R10, R15.**
  - **Given** a view whose own filter shows only notes tagged project
  - **When** I save that filter as the quick filter "Project"
  - **Then** "Project" is switched on in that view and the view shows the same notes as before
- AE14. Should stop narrowing the view by a filter once it becomes a quick filter
  - **Covers R16.**
  - **Given** a view whose own filter was saved as the quick filter "Project"
  - **When** I switch off "Project"
  - **Then** the view also shows notes that are not tagged project
- AE15. Should replace a quick filter's criteria after editing
  - **Covers R17.**
  - **Given** a view that offers "Project"
  - **When** I edit "Project", change the copied condition to match notes tagged client, and save it over "Project"
  - **Then** switching on "Project" shows only notes tagged client
- AE16. Should rename a quick filter without losing its switches
  - **Covers R18, R20.**
  - **Given** "Project" is switched on in a view
  - **When** I rename "Project" to "Projects"
  - **Then** "Projects" is switched on in that view
- AE17. Should forget a deleted quick filter everywhere it was switched on
  - **Covers R18, R20.**
  - **Given** "Project" is switched on in two views
  - **When** I delete "Project"
  - **Then** both views show their normal results
- AE18. Should refuse to switch on a quick filter whose criteria cannot be understood
  - **Covers R22.**
  - **Given** a base with a quick filter "Broken" whose criteria are not valid
  - **When** I open a view that offers "Broken"
  - **Then** "Broken" is marked invalid and cannot be switched on
- AE19. Should keep quick filters when the base is changed through Bases itself
  - **Covers R11.**
  - **Given** a base with "Project" pinned in a view
  - **When** I change that view's sort order using Bases
  - **Then** the view still offers "Project" as pinned
- AE20. Should keep groups and summaries consistent with the narrowed results
  - **Covers R4.**
  - **Given** a view that counts its notes and shows 4
  - **When** I switch on "Project" and three notes match
  - **Then** the count shows 3
- AE21. Should offer the same quick filters when the base is embedded in a note
  - **Covers R24.**
  - **Given** a base file whose view offers "Project", embedded in a note
  - **When** I switch on "Project" in the embedded view
  - **Then** the embedded view shows only notes tagged project
- AE22. Should narrow a view supplied by another plugin
  - **Covers R26.**
  - **Given** a view of a type added by another plugin that offers "Project"
  - **When** I switch on "Project" in that view
  - **Then** that view shows only notes tagged project
- AE23. Should offer quick filters defined inside a base written in a note
  - **Covers R25.**
  - **Given** a note containing a base that defines "Project" by hand
  - **When** I switch on "Project" in that base's view
  - **Then** the view shows only notes tagged project, and the note is unchanged
- AE24. Should let quick filters be switched on a phone
  - **Covers R23.**
  - **Given** a base whose view offers "Project" pinned, opened on a phone
  - **When** I switch on "Project"
  - **Then** the view shows only notes tagged project
- AE25. Should fill a limited view from the narrowed results
  - **Covers R4.**
  - **Given** a view limited to two notes that shows "Beta" and one other, with three notes tagged project in the base
  - **When** I switch on "Project"
  - **Then** the view shows two notes tagged project
- AE26. Should keep an embedded view's switches separate from the base's own tab
  - **Covers R6.**
  - **Given** a base file whose view offers "Project", embedded in a note
  - **When** I switch on "Project" in the embedded view
  - **Then** the same view in the base's own tab shows its normal results
- AE27. Should not narrow a view where its quick filters cannot be shown
  - **Covers R30.**
  - **Given** "Project" is switched on in a view
  - **When** that view is shown somewhere its quick filters cannot appear
  - **Then** the view shows its normal results

### Success Criteria

- The owner stops cloning views to vary a single condition in their most-used base.
- Narrowing a view takes one action for a pinned quick filter.
- A day of switching quick filters produces no change to any base file or note.
- After an Obsidian update that breaks the plugin's hook, every base still opens and shows correct, unnarrowed results.
- The plugin is accepted into the Obsidian community plugin directory.

### Scope Boundaries

**Deferred for later**

- A vault-wide library of quick filters reusable across bases.
- A convert button inside Obsidian's own filter editor.
- Syncing switch state across devices as an option.
- A setting that applies quick filters by writing the file, as an alternative to the in-memory overlay.
- Keeping a switch on other devices when a quick filter is renamed.

**Outside this product's identity**

- OR groups and mutually exclusive switches. This plugin is cumulative AND.
- A rule builder of its own. Criteria are always built in Bases' native editor or written by hand.
- Any behaviour that changes a base or note when a quick filter is switched.
- Paid tiers.
- Obsidian versions before 1.15.1.

### Dependencies / Assumptions

- Obsidian 1.15.1 is the latest public release and the minimum supported version. Versions 1.16.0 and 1.16.1 are early access only.
- **Unverified:** Bases keeps a custom top-level section when it rewrites a base file. Two third-party sources report it; Obsidian has not stated it. U2 tests it.
- **Unverified:** Bases keeps unrecognised data placed inside one of its built-in view entries. No source was found either way. U2 tests it.
- **Unverified:** Bases' internals can evaluate an added filter expression for a live view. Prior-art plugins show two routes; neither was tested on 1.15.1. U3 tests it.
- Bases drops YAML comments when it rewrites a base file, so definitions cannot rely on comments.
- Renaming a property does not make a quick filter invalid in Bases; its criteria match nothing. R22 covers only criteria Bases rejects.
- Renaming a view resets that view's switches on every device.
- The repository has no hosted remote yet. CI (U1.5), the canary and the release workflow run only once the owner creates one and pushes `main`; until then every gate runs locally.
- A canary run against early-access releases needs a dedicated Catalyst account. The owner decides whether to provide one; without it, drift is reported only after a release is public.

---

## Planning Contract

**Product Contract preservation.** Changed with the owner's confirmation on 2026-12-10: R4, R6, R7, R10, R16, R17, R20, R21 and R25 were refined; R30 was added; AE1, AE13, AE14 and AE15 were reworded; AE25, AE26 and AE27 were added; build order moved from AE order to unit order. Changed again by the owner's decisions in the plan review of 2026-12-10: R10, R14, R17 and R25 were refined; the outcomes of F2 and F3 were qualified; the key decisions on file-free switching, editing and a narrowed view gained a stated cost or rule. Changed again by the owner on 2026-12-12: R24 and R25 now offer authoring and management in an embedded base and in a base written in a note, since most users cannot write quick filters by hand; the deferred item for that authoring was removed; KTD8, the table of states and U28 follow. Also on 2026-12-12 the owner made Bases' base in memory the one source of truth for reading and writing (KTD8, U31), accepting that authoring no longer keeps YAML comments or the order of keys. All other IDs and text are unchanged.

### Key Technical Decisions

- KTD1. **Narrow inside Bases' own query pipeline, at the step before sorting.** Primary route: wrap the internal step where Bases applies its search box and keep only entries that pass the active quick filters, each evaluated by Bases' own filter evaluator. That step runs before sort, limit, grouping and summaries, which is what R4 needs. No prior plugin combines that interception with expression evaluation on a live view, so U2 probes it and U3 proves it. Alternative route: give the view a cloned query with the quick filters added to its filters. The alternative is accepted only if, while a view is narrowed, native edits still save without the quick-filter criteria, the native filter editor does not show those criteria, and narrowing is re-applied after Bases reloads the query. Hiding rendered rows is ruled out because it breaks totals and limits.
- KTD2. **All contact with Bases internals sits behind one seam that hands out view handles.** Five modules form the seam: locator, capability check, evaluator, narrowing overlay and toggle host. The rest of the plugin sees only a view handle: its place identity, its current view name, view-changed and disposed events, and a request to re-run. One wrapper is installed per controller, once, after the workspace layout is ready, for views already open and views created later. The wrapper resolves base, place and view at call time, because a tab keeps its controller when it opens another base. It passes entries through unchanged when the switched-on set is empty or the plugin is unloading. On unload the plugin re-runs every wrapped view, removes its wrapper where it is still outermost, and leaves it inert where another plugin has wrapped on top.
- KTD3. **Capability is detected per view, and a toggle shows on only after narrowing is confirmed by observing the view.** A view is available when the plugin finds its controller, its narrowing entry point, the filter evaluator, a render-completed signal that does not depend on the narrowing entry point, and a toggle host that is rendered and visible. Narrowing is confirmed after a render, by checking that the entries the view received are the entries the wrapper returned. The wrapper's own report that it ran is not enough, and only renders after the wrapper is installed count. Between a click and that confirmation a toggle is drawn as applying, a state distinct from on and off, and every click flips the stored value. A view waiting for Bases to run, such as a background tab or an off-screen embed, is pending, not unavailable, and draws its remembered-on toggles as applying. A view becomes unavailable only on positive evidence: a prerequisite is structurally missing, the evaluator fails on a fixed known-good expression, a render completed without the wrapper running, or the wrapper ran and the view did not receive its result. Every capability check evaluates the known-good expression first. If it fails, the view is unavailable and no quick filter is marked invalid. If it passes, a quick filter whose criteria fail is invalid (R22). Capability is re-checked when a view opens, when its base changes, and after each render.
- KTD4. **Toggles are injected into the view's own toolbar, with a fallback row built at the same time.** In the toolbar the toggles sit where the user already looks for filters and cost no vertical space; an always-separate row under the header was rejected for that reason. The toolbar is found inside the view's own header, never by a document-wide search, because each embed has its own. Its markup changed in three recent releases, so when it cannot be found the host is a row above the view's content. The host is re-attached when Bases redraws the toolbar. Toolbar or fallback row is decided when the host attaches and is not re-evaluated on resize. The host is rendered in every available or pending view, even one that offers nothing. Outside any scrolling region it carries a list control, which shows a count of switched-on quick filters, and a menu button for view-level actions. Actions on one quick filter sit on an actions button in its row of the list, so nothing depends on right-click or hover. On every platform, pinned toggles that do not fit scroll in one line. Unavailable and invalid reasons are persistent text in the host or on the row; a Notice is shown at most once per reason per session. If the host is not visible, R30 applies.
- KTD5. **Definitions live in one custom top-level section of the base; per-view choices live inside the view's own entry.** Storing choices in the view entry lets them follow a view that is renamed, duplicated or reordered, with no write outside authoring. Keeping choices in the top-level section keyed by view name was rejected as the default because a rename through Bases would orphan them, against R11. If U2 shows Bases discards data inside view entries, the stop condition for view entries applies and the owner decides whether that cost is acceptable.
- KTD6. **Switch state is one versioned document in Obsidian's vault-scoped device-local storage.** The plugin's own data file syncs, so it holds settings only. The document maps place, then view name, to the switched-on captions, folded for case. One document under one key is needed because the storage cannot list keys, and rename, delete and pruning must reach every stored set. A place is the base path for a tab, the host note path plus base path for an embed, and the host note path plus block ordinal for a base written in a note. Two embeds of one base in one note are the same place. Every live view of the same place and view is notified when its set changes. Paths are updated when a base or host note is renamed or moved, and removed when it is deleted. On read, a stored set is intersected with what the view currently offers.
- KTD7. **A quick filter is identified by its caption.** Captions are unique per base, compared without regard to case. Renaming migrates device-local state on that device in the same action.
- KTD8. **Bases' base in memory is the one source of truth for reading and writing quick filters, and Bases is the only writer of the text.** Each place a base is shown (a base tab, an embedded base, a base written in a note) holds the base parsed in memory, and Bases rewrites the file or block from it about 0.1 to 2 seconds after any change made there, telling nobody that a save is waiting; any other writer of that text races Bases and one change is lost. So the plugin reads definitions and a view's choices from that base in memory (a view's choices through the public `BasesViewConfig.get`) and an authoring action changes that same base in place (a view's entry through the public `BasesViewConfig.set`; the quick-filter section, which sits outside any view entry, through Bases internals inside `src/bases/`) and lets Bases' own save write it. A write changes the quick-filter section, the affected view's filter and that view's choices, and nothing else of the base; the change is made in every live place that shows the same base, so a later save from any of them carries it. After Bases saves, the plugin reads the text back and says the action failed when it does not hold exactly the intended change. Narrowing never touches the base in memory (it acts on the results), so it cannot reach what Bases saves. The text is as Bases itself saves it: YAML comments are dropped and the quick-filter section moves to the top of the base, as Bases already does on any change made through its interface (owner decision of 2026-12-12). History: on 2026-12-10 the plan chose Obsidian's atomic file processing of the base file and rejected Bases' own save as a second undocumented dependency on the one path that must be safe; on 2026-12-12 the owner reversed that, because outside base tabs no file write can be safe, and because a second copy of the truth (the file) cost settling waits, a gap without toggles after a rename through Bases, and races between places. U31.2's probe decides go or no-go; on no-go the file route of 2026-12-10 stays for base tabs and authoring elsewhere is withheld with the reason.
- KTD9. **Acceptance tests use four layers, with the test tool confined to the driver.** Specifications are named for capabilities and written with a domain language of bases, views, notes, places and quick filters. A protocol driver interface hides Obsidian; one implementation drives a real, sandboxed Obsidian through WebdriverIO. Assertions wait by polling with a timeout, never by sleeping. "Unchanged" is asserted by comparing file bytes.
- KTD10. **A fast unit suite covers pure logic only.** Definition parsing, state keys, intersection, caption rules and filter composition run under Vitest. Nothing that depends on Bases is mocked.
- KTD11. **The version matrix is the earliest supported and the latest public release, plus a daily canary.** Both are 1.15.1 at the start. The canary also runs the U2 characterization scenarios. Against public releases it reports internals drift within a day of a release becoming public. Warning ahead of users comes only from a run against early access.
- KTD12. **Directory rules shape the scaffold from the first unit.** The id is `quick-filters` and the name is "Bases Quick Filters". There is no `innerHTML`, no inline style, no default hotkey, and the searchable list uses Obsidian's own suggest component.
- KTD13. **Delivery is trunk-based: one scenario per commit, straight to `main`.** Each numbered scenario of a unit is an increment, such as U3.2. It is built on its own: write the specification, see it fail for the expected reason, add the one domain-language step and the one driver step it needs, add the least product code that passes, and commit. Nothing is built before a scenario needs it, so a unit's Files and Approach describe where the unit ends up, not what its first increment contains. A commit holds one increment and leaves every gate that exists passing. When one scenario is too large for a small commit, its specification lands first marked as an expected failure, and small commits grow the code until it passes and the marker is removed. There are no feature branches and no pull requests: every commit goes to `main`, so `main` must pass every gate after every commit and stay usable in a vault. Unfinished behaviour is kept off users' paths by the expected-failure marker and by not wiring a control until its scenario passes, never by a long-lived branch. Landing whole units was rejected because several units carry ten or more scenarios, which hides which scenario a change serves. Pull requests were rejected by the owner in favour of the short integration loop acceptance-test-driven work depends on.

### High-Level Technical Design

**Components.** Arrows point from a component to what it depends on.

```mermaid
flowchart TB
  Main[Plugin entry] --> Places[Locator: view handles]
  Main --> UI[Toggles, searchable list, menus]
  UI --> State[Switch store: device-local]
  State --> Places
  UI --> Defs[Definitions and view choices: reader and writer]
  UI --> Overlay[Narrowing overlay]
  UI --> Authoring[Authoring actions]
  Authoring --> Defs
  Overlay --> Eval[Evaluator]
  Overlay --> Cap[Capability check]
  Places --> Cap
  UI --> Host[Toggle host]
  subgraph Seam[Seam: the only code that touches Bases internals]
    Places
    Cap
    Eval
    Overlay
    Host
  end
  Seam --> Internals[(Bases internals)]
  Defs --> File[(Base file or note)]
```

**Switching a quick filter on.**

```mermaid
sequenceDiagram
  participant U as User
  participant T as Toggle
  participant S as Switch store
  participant O as Narrowing overlay
  participant B as Bases query
  participant V as View
  U->>T: switch on "Project"
  T->>S: record on for this place and view
  T->>U: toggle shows applying
  T->>O: apply the view's switched-on set
  O->>B: ask for a re-run
  B->>O: entries at the pre-sort step
  O->>B: entries that pass every quick filter
  B->>V: sorted, limited, grouped, summarised
  V->>O: render completed with the entries the overlay returned
  O->>T: narrowing confirmed for this render
  T->>U: toggle shows on
```

**View states.** The toggle host shows one of these per view.

| State | Entered when | Toggles | Results | Actions offered |
|---|---|---|---|---|
| Available | Every prerequisite of KTD3 found, and the last render confirmed narrowing | Enabled; on for the confirmed set, applying between a click and confirmation | Narrowed by the switched-on set | Switching, and every authoring and management action |
| Pending | Prerequisites found, but Bases has not run the view yet | Enabled; remembered-on ones drawn as applying, none as on | Whatever Bases last showed | Switching, and every authoring and management action |
| Unavailable | A prerequisite is structurally missing, the evaluator fails on the known-good expression, a render completed without the wrapper running, or the view did not receive the wrapper's result | Disabled but focusable, described by the reason, which is persistent text in the host | Normal | Rename, pin, unpin, delete, add to view, remove from view. Save and edit are withheld |
| Hidden | The host is not visible | Not shown | Normal | None |

A view leaves Unavailable or Hidden when the next capability check passes.
A toggle is drawn as off, applying or on; applying is announced as busy.
An embedded base and a base written in a note offer the actions of a base tab in each state, once U31.2's probe confirms the write route of KTD8; until then their actions are withheld with the reason (R24, R25).

**Acceptance test layers.**

```mermaid
flowchart TB
  Spec[Specifications: one per acceptance example, domain language only] --> DSL[Domain language: bases, views, notes, places, quick filters, devices]
  DSL --> Driver[Protocol driver interface]
  Driver --> Wdio[Driver for a sandboxed Obsidian]
  Wdio --> SUT[(Obsidian with Bases and the built plugin)]
```

### Output Structure

```text
manifest.json
versions.json
package.json
tsconfig.json
esbuild.config.mjs
eslint.config.mjs
styles.css
wdio.conf.mts
vitest.config.ts
src/
  main.ts
  definitions/        model, reader, writer
  state/              switch-store, place-key
  bases/              locator, capability, evaluator, overlay, toolbar-host
  ui/                 toggles, picker, menu, notices
  authoring/          save-as-quick-filter, edit, manage
test/
  unit/
  acceptance/
    specs/            smoke, bases-characterization, narrowing, switch-state, view-choices, authoring, resilience, surfaces
    dsl/              quick-filters, bases, notes, places, devices
    drivers/          obsidian-driver (interface), wdio-obsidian-driver
    vault/            seed vault with Bases enabled
.github/workflows/    ci, canary, release
docs/research/
README.md
LICENSE
```

### Risks & Dependencies

| Risk | Effect | Mitigation |
|---|---|---|
| Neither narrowing route works on 1.15.1 | The product's central decision fails | U3 is first; the stop condition returns the choice to the owner |
| An Obsidian release renames an internal | Quick filters stop applying | KTD3 fail-safe, KTD11 canary, one seam to repair (KTD2) |
| Bases discards data inside view entries | Per-view choices cannot follow a renamed view | U2 decides before U3 depends on it; the stop condition returns the choice to the owner |
| Another plugin wraps the same step | The plugin's wrapper cannot be removed on unload | The wrapper goes inert and passes entries through (KTD2); U12 tests it |
| The alternative route leaks criteria into the file or the filter editor | R5 and R11 fail while a view is narrowed | Acceptance conditions in KTD1; stop condition in U3 |
| Narrowing runs on every Bases re-run and cannot be cached across data changes | Lag in large vaults | Evaluate only switched-on quick filters; large-vault scenario in U9 |
| The test harness breaks on a new Obsidian or Electron | Acceptance suite cannot run | Pin versions; the driver interface lets the tool be replaced (KTD9) |
| Phone toolbar leaves no room for toggles | R23 fails on phones | KTD4 fallback row; U3 and U14 run at phone size first; U29 decides placement on emulated mobile |
| iOS cannot be automated | Phone behaviour is untested there | Manual check in U30 |
| Early-access 1.16 changes Bases again before release | Rework at submission | Canary runs against beta when credentials are available |

### Open Questions

All are deferred to implementation; none blocks starting.

- Which narrowing route in KTD1 holds on 1.15.1. Settled by U3.
- Whether Bases preserves data inside built-in view entries. Settled by U2.
- Whether device-local storage survives the harness's reload, or AE8 needs a full relaunch. Settled in U11.
- Which discovery technique finds a controller, host note and block ordinal for tabs, embeds and bases written in notes. Settled by U2.
- Whether stored switches for views that no longer exist are pruned, and when. Settled in U11.
- Where toggles sit on phones. Settled in U29.
- Whether Obsidian's suggest component can stay open after a choice, or the list must reopen with its search kept. Settled in U15.
- How Discard copy finds the copied condition after the user has changed it. Settled in U19.
- Which community view type stands in for "another plugin" in AE22. Settled in U27.
- Whether an authoring action in a base written in a note also writes an id into its block, so that its switches follow the block when blocks are reordered. Left to the owner (build log, open items).

### Sources & Research

- Bases file format: https://obsidian.md/help/bases/syntax
- Plugin API typings: https://github.com/obsidianmd/obsidian-api

---

## Implementation Units

Units are groups, not deliverables. The numbered test scenarios of a unit are its increments, built one at a time in the order listed (KTD13). In U3 to U29 the first increment is the unit's acceptance example. Each increment starts as a failing specification, is built until it passes, and is committed on its own with all earlier specifications still passing. There are 125 increments across U1 to U29; the largest unit holds ten.

| Unit | Title | Key files | Depends on |
|---|---|---|---|
| U1 | Scaffold and acceptance harness | `package.json`, `wdio.conf.mts`, `test/acceptance/drivers/` | none |
| U2 | Characterize Bases with extra data | `test/acceptance/specs/bases-characterization.spec.ts` | U1 |
| U3 | AE1: narrow a view | `src/bases/overlay.ts`, `src/definitions/reader.ts` | U2 |
| U4 | AE2: restore on switch off | `src/bases/overlay.ts` | U3 |
| U5 | AE3: narrow within the view's filter | `test/acceptance/specs/narrowing.spec.ts` | U3 |
| U6 | AE4: cumulative | `src/bases/overlay.ts` | U4 |
| U7 | AE5: base unchanged | `test/acceptance/dsl/bases.ts` | U6 |
| U8 | AE20: groups and summaries | `src/bases/overlay.ts` | U6 |
| U9 | AE25: limited views | `src/bases/overlay.ts` | U8 |
| U10 | AE7: independent views | `src/state/place-key.ts` | U6 |
| U11 | AE8: remembered on this device | `src/state/switch-store.ts` | U10 |
| U12 | AE6: fail safe | `src/bases/capability.ts`, `src/ui/notices.ts` | U11 |
| U13 | AE9: per-view opt-in | `src/definitions/reader.ts` | U11 |
| U14 | AE10: pinned toggles | `src/ui/toggles.ts` | U13 |
| U15 | AE11: searchable list | `src/ui/picker.ts` | U14 |
| U16 | AE12: active unpinned shown | `src/ui/toggles.ts` | U15 |
| U17 | AE13: save a view's filter | `src/authoring/save-as-quick-filter.ts`, `src/definitions/writer.ts` | U12, U16 |
| U18 | AE14: saved criteria leave the view | `src/authoring/save-as-quick-filter.ts` | U17 |
| U19 | AE15: edit by copy and save over | `src/authoring/edit.ts` | U18 |
| U20 | AE16: rename | `src/authoring/manage.ts` | U17 |
| U21 | AE17: delete | `src/authoring/manage.ts` | U20 |
| U22 | AE18: invalid criteria | `src/bases/capability.ts` | U12, U13, U15 |
| U23 | AE19: survives native edits | `test/acceptance/specs/view-choices.spec.ts` | U14 |
| U24 | AE21: embedded base | `src/bases/locator.ts` | U14 |
| U25 | AE26: embed switches separate | `src/state/place-key.ts` | U24 |
| U26 | AE27: no narrowing without toggles | `src/bases/toolbar-host.ts` | U12, U24 |
| U27 | AE22: third-party view | `src/bases/locator.ts` | U14 |
| U31 | Bases' base in memory as the one source of truth | `src/bases/`, `src/definitions/`, `src/authoring/`, `src/main.ts` | U27, U29 |
| U28 | AE23: base written in a note, and authoring outside base tabs | `src/definitions/reader.ts`, `src/bases/` | U25, U31 |
| U29 | AE24: phones | `src/bases/toolbar-host.ts`, `styles.css` | U26 |
| U30 | Release readiness | `README.md`, `.github/workflows/canary.yml` | U5, U7, U8, U9, U12, U19, U21, U22, U23, U27, U28, U29, U31 |

### U1. Scaffold and acceptance harness

- **Goal:** An empty plugin that builds, lints, loads in Obsidian, and has a running four-layer acceptance harness.
- **Requirements:** R27, R29
- **Dependencies:** none
- **Files:** `package.json`, `manifest.json`, `versions.json`, `tsconfig.json`, `esbuild.config.mjs`, `eslint.config.mjs`, `styles.css`, `src/main.ts`, `wdio.conf.mts`, `vitest.config.ts`, `test/acceptance/drivers/obsidian-driver.ts`, `test/acceptance/drivers/wdio-obsidian-driver.ts`, `test/acceptance/dsl/bases.ts`, `test/acceptance/dsl/notes.ts`, `test/acceptance/specs/smoke.spec.ts`, `test/acceptance/vault/.obsidian/core-plugins.json`, `.github/workflows/ci.yml`
- **Approach:** Start from the current sample plugin with the `eslint-plugin-obsidianmd` rules on. Set `minAppVersion` to 1.15.1 and the id and name from KTD12. The harness launches a sandboxed Obsidian 1.15.1 on a copy of the seed vault with Bases enabled and the built plugin installed. The domain language can create notes, create a base with a view, and report which notes a view shows. Tags, properties and filters join the domain language with the first later scenario that needs them.
- **Execution note:** Mostly packaging and configuration; prove it with the smoke specification on Windows and in CI before adding behaviour.
- **Patterns to follow:** `obsidianmd/obsidian-sample-plugin`.
- **Test scenarios:**
  - U1.1 An empty plugin shell bundles and lints clean.
  - U1.2 The plugin loads in a fresh vault and reports no errors. This is the walking skeleton: one specification through all four layers.
  - U1.3 A base created through the domain language with two notes shows those two notes in its view.
  - U1.4 The unit-test command runs and passes with no test files.
  - U1.5 The same specifications run on Linux in CI as on Windows locally.
- **Verification:** Build, lint, unit and acceptance commands all exist and pass; the specification file contains no selector, internal name or tool call.

### U2. Characterize Bases with extra data

- **Goal:** Know, from a real Obsidian, how Bases treats the data this plugin will add and whether the internals in KTD1 to KTD4 exist.
- **Requirements:** R8, R9, R11
- **Dependencies:** U1
- **Files:** `test/acceptance/specs/bases-characterization.spec.ts`, `test/acceptance/dsl/bases.ts`, `docs/research/bases-characterization.md`
- **Approach:** Run with the plugin disabled, because another device may rewrite a base without it. Probe storage with the real shape: a list of offered quick filters with pinned flags inside a view entry. Probe the internals the seam needs in a base tab, a file embed in reading view and live preview, and a base written in a note, and pick one discovery technique that serves all three. Write the outcomes and the choices for KTD1, KTD2 and KTD5 into the findings note. Keep these scenarios in the suite as the canary of KTD11.
- **Execution note:** Characterization first; this unit adds no product code.
- **Test scenarios:**
  - U2.1 A custom top-level section is still present after the view's sort order is changed through Bases.
  - U2.2 Offered and pinned data inside a built-in view entry is still present after the same change, after the view's type is changed, and after views are reordered.
  - U2.3 That data follows the view when it is renamed, is copied when it is duplicated, and goes when it is deleted.
  - U2.4 A change written to the base file while the base is open is picked up, and survives the next change made through Bases.
  - U2.5 A hand-written filter expression is evaluated against a live view's entries, including one that uses a formula and one that refers to the current file.
  - U2.6 A controller, the host note and the block ordinal are found for a base tab, a file embed and a base written in a note.
  - U2.7 A background tab that has not been shown yet is found once it is shown.
  - U2.8 A render-completed signal and a view-changed signal that do not depend on the narrowing entry point are found for a base tab, a file embed and a base written in a note.
  - U2.9 An unparsable expression, an expression that calls an unknown function, and a valid expression are each reported by the evaluator in a way that tells them apart.
- **Verification:** Each scenario records a definite result on 1.15.1; the findings note states the storage location, the discovery technique, the render-completed and view-changed signals, how the evaluator reports each kind of expression, and whether the evaluator works on a live view, or a stop condition is raised.

### U3. AE1: narrow a view

- **Goal:** One toggle narrows a base tab's view in memory. This is the feasibility proof.
- **Requirements:** R1, R2, R19; AE1
- **Dependencies:** U2
- **Files:** `src/definitions/model.ts`, `src/definitions/reader.ts`, `src/bases/locator.ts`, `src/bases/capability.ts`, `src/bases/evaluator.ts`, `src/bases/overlay.ts`, `src/bases/toolbar-host.ts`, `src/ui/toggles.ts`, `src/main.ts`, `test/acceptance/specs/narrowing.spec.ts`, `test/acceptance/dsl/quick-filters.ts`, `test/acceptance/dsl/bases.ts`, `test/acceptance/dsl/devices.ts`, `test/acceptance/drivers/obsidian-driver.ts`, `test/unit/definitions-reader.test.ts`
- **Approach:** Read hand-written definitions and the view's offered list in the storage form chosen by U2. The locator uses the discovery technique chosen by U2 and returns view handles (KTD2), for a base tab only in this unit. Show a toggle for each offered quick filter, in the toolbar or the fallback row, re-attached on redraw (KTD4). Switching on narrows through the primary route of KTD1, and the toggle turns on only after the view is seen to have received the narrowed entries (KTD3). If the primary route fails on 1.15.1, try the alternative against its acceptance conditions. Switch state is held in memory in this unit. The driver gains a byte comparison of the base file here, because the feasibility gate needs it; U7 reuses it.
- **Execution note:** U3.1 is too large for one small commit. Its specification lands first, marked as an expected failure (KTD13). Small commits then grow toward it in this order: the reader (U3.2, U3.3), a toggle shown for an offered quick filter, then narrowing when it is switched on. U3.1 closes when the marker comes off. Confirmation, redraw handling, the fallback row and the byte comparison wait for U3.4 to U3.7.
- **Test scenarios:**
  - U3.1 Covers AE1. A view showing "Alpha" and "Beta" shows only "Alpha" after "Project" is switched on.
  - U3.2 The reader returns caption and criteria for a well-formed definition.
  - U3.3 The reader ignores an entry with no caption or no criteria and keeps the rest.
  - U3.4 The toggle is not shown as on until the view has re-run with narrowing applied.
  - U3.5 The toggle is still present after Bases redraws its toolbar.
  - U3.6 The base file is byte-identical before and after "Project" is switched on.
  - U3.7 AE1 passes at phone size under emulated mobile.
  - U3.8 Only if the alternative route is used: a native edit made while the view is narrowed saves without the quick-filter criteria.
  - U3.9 Only if the alternative route is used: the native filter editor does not show the quick-filter criteria.
  - U3.10 Only if the alternative route is used: narrowing is re-applied after Bases reloads the query.
- **Verification:** The outcome of every specification is read from what the view shows, not from plugin state. AE1 passes on 1.15.1 at desktop and phone size with the base file byte-identical, and the owner has switched a quick filter on a real phone; or the first stop condition is raised with what was tried.

### U4. AE2: restore on switch off

- **Goal:** Switching off returns the view to its normal results.
- **Requirements:** R2; AE2
- **Dependencies:** U3
- **Files:** `src/bases/overlay.ts`, `src/ui/toggles.ts`, `test/acceptance/specs/narrowing.spec.ts`
- **Approach:** An empty switched-on set removes narrowing and triggers a re-run.
- **Test scenarios:**
  - U4.1 Covers AE2. With "Project" on and only "Alpha" shown, switching off shows "Alpha" and "Beta".
  - U4.2 Switching on, off and on again ends narrowed.
- **Verification:** AE2 passes; a view whose set is empty has its entries passed through unchanged.

### U5. AE3: narrow within the view's filter

- **Goal:** Quick filters only ever reduce what the view's own filters allow.
- **Requirements:** R3; AE3
- **Dependencies:** U3
- **Files:** `test/acceptance/specs/narrowing.spec.ts`, `test/acceptance/dsl/bases.ts`, `src/bases/overlay.ts`
- **Approach:** Narrowing operates on entries that have already passed the base's and the view's filters. Extend the domain language to give a view or a base its own filter.
- **Test scenarios:**
  - U5.1 Covers AE3. A view of open notes does not show closed "Gamma" after "Project" is switched on.
  - U5.2 A base-level filter excluding "Delta" still excludes it with "Project" on.
- **Verification:** AE3 passes without a change to the narrowing step, or the change is confined to `src/bases/overlay.ts`.

### U6. AE4: cumulative

- **Goal:** Several switched-on quick filters must all match.
- **Requirements:** R3; AE4
- **Dependencies:** U4
- **Files:** `src/bases/overlay.ts`, `src/ui/toggles.ts`, `test/acceptance/specs/narrowing.spec.ts`, `test/unit/filter-composition.test.ts`
- **Approach:** The overlay takes the whole switched-on set and requires every member to pass.
- **Test scenarios:**
  - U6.1 Covers AE4. With "Project" and "High" on, a view of "Alpha", "Beta" and "Delta" shows only "Alpha".
  - U6.2 Switching off "High" then shows "Alpha" and "Delta".
  - U6.3 A set whose members match no common note shows an empty view, not an error.
- **Verification:** AE4 passes; composition order does not affect the result.

### U7. AE5: base unchanged

- **Goal:** Prove switching leaves the base file byte-identical.
- **Requirements:** R5; AE5
- **Dependencies:** U6
- **Files:** `test/acceptance/specs/narrowing.spec.ts`, `test/acceptance/dsl/bases.ts`, `test/acceptance/drivers/obsidian-driver.ts`
- **Approach:** Add "the base is exactly as it was" to the domain language, on top of the byte comparison the driver gained in U3.
- **Test scenarios:**
  - U7.1 Covers AE5. Switching "Project" on and off leaves the base identical.
  - U7.2 Switching two quick filters on and leaving them on leaves the base identical.
- **Verification:** AE5 passes; the comparison fails when a test deliberately edits the file.

### U8. AE20: groups and summaries

- **Goal:** Totals, groups and counts reflect narrowed results.
- **Requirements:** R4; AE20
- **Dependencies:** U6
- **Files:** `src/bases/overlay.ts`, `test/acceptance/specs/narrowing.spec.ts`, `test/acceptance/dsl/bases.ts`
- **Approach:** Confirm the narrowing step sits before grouping and summaries; if the route chosen in U3 does not, move the interception point within the seam.
- **Test scenarios:**
  - U8.1 Covers AE20. A count of 4 becomes 3 when "Project" matches three notes.
  - U8.2 A view grouped by priority shows no empty group for a priority that no narrowed note has.
- **Verification:** AE20 passes on a table view with a summary and on a grouped view.

### U9. AE25: limited views

- **Goal:** A result limit applies after narrowing.
- **Requirements:** R4; AE25
- **Dependencies:** U8
- **Files:** `src/bases/overlay.ts`, `test/acceptance/specs/narrowing.spec.ts`
- **Approach:** Same placement as U8; this unit proves it for limits.
- **Test scenarios:**
  - U9.1 Covers AE25. A view limited to two notes shows two project notes with "Project" on.
  - U9.2 With the limit above the number of matches, all matches show.
  - U9.3 In a vault of several thousand notes, switching a quick filter stays responsive, and editing a note beside a narrowed view does not lag.
- **Verification:** AE25 passes without special handling for limits.

### U10. AE7: independent views

- **Goal:** Switches belong to one view in one place.
- **Requirements:** R6; AE7
- **Dependencies:** U6
- **Files:** `src/state/place-key.ts`, `src/state/switch-store.ts`, `src/bases/locator.ts`, `test/acceptance/specs/switch-state.spec.ts`, `test/unit/place-key.test.ts`
- **Approach:** Introduce the switch document of KTD6, keyed by place and view, still held in memory. Switching views in a tab re-applies the set for the view now shown. Every live view of the same place and view follows a change.
- **Test scenarios:**
  - U10.1 Covers AE7. "Project" on in the first view leaves the second view's results normal.
  - U10.2 Returning to the first view shows it still narrowed.
  - U10.3 The same base open in two panes shows the same switches for the same view.
  - U10.4 Keys for a tab, an embed and a base written in a note are distinct for the same base and view.
- **Verification:** AE7 passes; no state is keyed by pane.

### U11. AE8: remembered on this device

- **Goal:** Switched-on sets persist on the device and are restored on reopen.
- **Requirements:** R7; AE8
- **Dependencies:** U10
- **Files:** `src/state/switch-store.ts`, `test/acceptance/specs/switch-state.spec.ts`, `test/acceptance/dsl/devices.ts`, `test/unit/switch-store.test.ts`
- **Approach:** Persist the switch document to vault-scoped device-local storage under one key, with a version (KTD6). Restore after Bases finishes its first scan of the view. Intersect the stored set with what the view offers. Follow renames, moves and deletions of bases and host notes.
- **Test scenarios:**
  - U11.1 Covers AE8. With "Project" on, closing and reopening the base shows only project notes.
  - U11.2 Restarting Obsidian keeps the switch.
  - U11.3 A stored switch for a quick filter the view no longer offers is dropped silently.
  - U11.4 Nothing is written to the plugin's synced data file when a switch changes.
  - U11.5 Renaming or moving the base keeps its views' switches.
  - U11.6 Deleting the base removes its stored switches.
- **Verification:** AE8 passes after a full relaunch, not only a view reload.

### U12. AE6: fail safe

- **Goal:** When narrowing cannot be applied, the view is normal, toggles are disabled, and the user is told.
- **Requirements:** R21; AE6
- **Dependencies:** U11
- **Files:** `src/bases/capability.ts`, `src/bases/overlay.ts`, `src/ui/toggles.ts`, `src/ui/notices.ts`, `test/acceptance/specs/resilience.spec.ts`, `test/acceptance/drivers/wdio-obsidian-driver.ts`
- **Approach:** Implement the Available, Pending and Unavailable states of the design table, and the applying state of a toggle, on top of the render confirmation from U3; U26 adds Hidden. The driver makes the narrowing entry point impossible to wrap before the plugin starts; it does not remove it, because Bases calls that step itself. Remembered switches are kept, not cleared, while a view is pending or unavailable. The unavailable reason is persistent text in the host; disabled toggles stay focusable and are described by that reason; a Notice is shown at most once per reason per session (KTD4).
- **Test scenarios:**
  - U12.1 Covers AE6. With narrowing unavailable and "Project" remembered as on, the view shows normal results and says quick filters are unavailable.
  - U12.2 Toggles are disabled and none shows as on.
  - U12.3 A hook that is present but does nothing leaves the toggle off and the view marked unavailable.
  - U12.4 When narrowing becomes available again, the remembered switch applies.
  - U12.5 Unloading the plugin leaves every view normal, with its wrapper removed.
  - U12.6 With another wrapper installed on top of the plugin's, unloading leaves every view normal and the plugin's wrapper inert.
  - U12.7 A background tab that Bases has not run yet shows its remembered-on toggle as applying, neither on nor disabled, then on once the tab is shown.
  - U12.8 Clicking a toggle drawn as applying switches that quick filter off.
  - U12.9 A wrapper that runs but whose result the view does not receive leaves the toggle off and the view marked unavailable.
  - U12.10 The unavailable reason can still be read in the host after any Notice has gone, and a disabled toggle can be reached by keyboard.
- **Verification:** AE6 passes; no scenario can produce a toggle shown as on over unnarrowed results.

### U13. AE9: per-view opt-in

- **Goal:** A view offers only the quick filters it has opted into.
- **Requirements:** R9; AE9
- **Dependencies:** U11
- **Files:** `src/definitions/model.ts`, `src/definitions/reader.ts`, `src/ui/toggles.ts`, `test/acceptance/specs/view-choices.spec.ts`, `test/unit/definitions-reader.test.ts`
- **Approach:** The reader has carried the offered list since U3; this unit proves it across two quick filters and makes unoffered ones unreachable from the view. The host is rendered in every available or pending view, even one that offers nothing, so later units can place the list control and menu button there (KTD4).
- **Test scenarios:**
  - U13.1 Covers AE9. A view opted into "Project" only is offered "Project" and not "High".
  - U13.2 A view with no choices offers nothing and shows no toggles, and its host is still present.
  - U13.3 A choice naming a quick filter that does not exist is ignored.
- **Verification:** AE9 passes; earlier specifications pass with their fixtures unchanged.

### U14. AE10: pinned toggles

- **Goal:** Pinned quick filters are toggles beside the toolbar; unpinned ones are not.
- **Requirements:** R9, R12; AE10
- **Dependencies:** U13
- **Files:** `src/definitions/reader.ts`, `src/ui/toggles.ts`, `src/bases/toolbar-host.ts`, `styles.css`, `test/acceptance/specs/view-choices.spec.ts`
- **Approach:** Read the pinned flag from the view's choices. Render pinned ones in the host in the order the view lists them. Re-place the host when Bases redraws its toolbar, and return focus to the toggle that had it. Each toggle is a button that exposes its pressed state, marks on with more than colour, and shows a focus ring drawn from theme variables.
- **Test scenarios:**
  - U14.1 Covers AE10. With "Project" pinned, it can be switched without searching.
  - U14.2 "High", offered but unpinned, is not among the toggles.
  - U14.3 Toggles reappear after switching to another view and back.
  - U14.4 A toggle that had keyboard focus still has it after Bases redraws its toolbar.
  - U14.5 AE10 passes at phone size under emulated mobile.
- **Verification:** AE10 passes with the keyboard alone and at phone size; a check by hand with a screen reader hears each toggle's caption and state; the host holds no inline style and uses theme variables.

### U15. AE11: searchable list

- **Goal:** Unpinned quick filters are found by caption and switched from a list.
- **Requirements:** R13; AE11
- **Dependencies:** U14
- **Files:** `src/ui/picker.ts`, `src/ui/toggles.ts`, `test/acceptance/specs/view-choices.spec.ts`
- **Approach:** One list control in the host, outside any scrolling region, opens a list built on Obsidian's suggest component. It lists every quick filter the view offers, pinned or not, with its on or off state, and matches on caption. Choosing a row flips that quick filter, and the list stays open until it is dismissed. Each row carries an actions button, which U17 to U21 fill (KTD4).
- **Test scenarios:**
  - U15.1 Covers AE11. Searching "hi" among many quick filters offers "High".
  - U15.2 Choosing "High" from the list switches it on and narrows the view.
  - U15.3 The list shows pinned and unpinned quick filters, each with its on or off state.
  - U15.4 Two quick filters can be switched on in one opening of the list.
  - U15.5 A search with no match shows "No quick filters match" and changes nothing.
- **Verification:** AE11 passes with the keyboard alone.

### U16. AE12: active unpinned shown

- **Goal:** A switched-on unpinned quick filter is visible in the view.
- **Requirements:** R14; AE12
- **Dependencies:** U15
- **Files:** `src/ui/toggles.ts`, `test/acceptance/specs/view-choices.spec.ts`
- **Approach:** The host shows pinned quick filters plus any unpinned one that is on; switching it off removes it from the host. The list control shows a count of switched-on quick filters, so how many are narrowing the view stays in sight when a toggle has scrolled away (KTD4).
- **Test scenarios:**
  - U16.1 Covers AE12. With unpinned "High" on, the view shows that "High" is narrowing it.
  - U16.2 Switching "High" off from there restores the view and removes it from the host.
  - U16.3 With several quick filters on and their toggles scrolled out of sight, the list control still shows how many are on.
- **Verification:** AE12 passes; a narrowed view always names every quick filter narrowing it.

### U17. AE13: save a view's filter

- **Goal:** Create a quick filter from a view's filter through the plugin's menu.
- **Requirements:** R10, R15, R16; AE13
- **Dependencies:** U12, U16
- **Files:** `src/authoring/save-as-quick-filter.ts`, `src/definitions/writer.ts`, `src/ui/menu.ts`, `test/acceptance/specs/authoring.spec.ts`, `test/unit/definitions-writer.test.ts`
- **Approach:** The host's menu button holds the view-level actions; this unit adds saving the current filter (KTD4). Saving offers the whole filter, and each top-level condition when the view's filter requires all of them. The writer adds the definition, opts the view in with the quick filter pinned, and removes the saved part from the view in one atomic write (KTD8). The new quick filter is then switched on in that view. Saving is unavailable in a view marked unavailable.
- **Prompts:** Reused by U19 to U21. One caption prompt checks as the user types: an empty caption is refused, and a caption that already exists, compared without case, is flagged; saving then asks to replace it and renaming refuses it. The condition chooser labels each top-level condition with its expression, cut to one line. A replace confirmation names the caption. A delete confirmation says how many views offer the quick filter.
- **Test scenarios:**
  - U17.1 Covers AE13. Saving a project-only view filter as "Project" leaves "Project" on and the view showing the same notes.
  - U17.2 The new quick filter is pinned, and its toggle is still there after it is switched off.
  - U17.3 An empty caption is refused in the prompt.
  - U17.4 Saving one of two required conditions leaves the other on the view.
  - U17.5 A view whose filter allows any of several conditions offers the whole filter only.
  - U17.6 A view with no filter offers nothing to save.
  - U17.7 A caption that already exists asks before replacing.
  - U17.8 Other views in the base do not offer the new quick filter.
  - U17.9 The writer leaves unrelated sections of the base as they were.
- **Verification:** AE13 passes; the view's results before and after saving are identical.

### U18. AE14: saved criteria leave the view

- **Goal:** Prove the saved criteria now live only in the quick filter.
- **Requirements:** R16; AE14
- **Dependencies:** U17
- **Files:** `test/acceptance/specs/authoring.spec.ts`, `src/authoring/save-as-quick-filter.ts`
- **Approach:** Specification for the move half of saving; expected to need little or no new code.
- **Test scenarios:**
  - U18.1 Covers AE14. After saving, switching "Project" off shows notes not tagged project.
  - U18.2 Reopening the base on another device shows the view unfiltered and "Project" offered.
- **Verification:** AE14 passes.

### U19. AE15: edit by copy and save over

- **Goal:** Change a quick filter's criteria with the native editor.
- **Requirements:** R17; AE15
- **Dependencies:** U18
- **Files:** `src/authoring/edit.ts`, `src/ui/menu.ts`, `test/acceptance/specs/authoring.spec.ts`
- **Approach:** Edit, on a row's actions button, adds a copy of the criteria to the view's filter as a top-level condition and leaves the quick filter untouched. While the edit is in progress the host shows a banner, "Editing" with the caption, that offers two actions. Save over opens U17's flow with the caption filled in and confirms the replacement. Discard copy removes the added condition. The marker for an edit in progress lives in memory for the session only. Edit is not offered in a view marked unavailable, because saving is withheld there.
- **Test scenarios:**
  - U19.1 Covers AE15. After editing "Project" to match client and saving over it, switching it on shows only client notes.
  - U19.2 While the copy is in the view's filter, the view shows that "Project" is being edited.
  - U19.3 Discarding removes the copy and leaves "Project" and the view's filter as they were.
  - U19.4 Abandoning after the copy leaves "Project" with its original criteria.
  - U19.5 Declining the replacement changes nothing.
  - U19.6 Edit is not offered in a view marked unavailable.
- **Verification:** AE15 passes; nothing about an edit in progress is stored in the base or on the device.

### U20. AE16: rename

- **Goal:** Rename a quick filter and keep its switches on this device.
- **Requirements:** R18, R20; AE16
- **Dependencies:** U17
- **Files:** `src/authoring/manage.ts`, `src/state/switch-store.ts`, `src/definitions/writer.ts`, `test/acceptance/specs/authoring.spec.ts`, `test/unit/switch-store.test.ts`
- **Approach:** Rename, on a row's actions button, uses U17's caption prompt. It updates the definition and every view's choices in one write, then migrates this device's stored sets to the new caption (KTD7).
- **Test scenarios:**
  - U20.1 Covers AE16. With "Project" on, renaming to "Projects" leaves "Projects" on.
  - U20.2 Renaming to an existing caption is refused.
  - U20.3 Pinned state and offered state carry over in every view.
- **Verification:** AE16 passes; no stored set still names the old caption.

### U21. AE17: delete

- **Goal:** Delete a quick filter everywhere.
- **Requirements:** R18, R20; AE17
- **Dependencies:** U20
- **Files:** `src/authoring/manage.ts`, `src/definitions/writer.ts`, `src/state/switch-store.ts`, `src/ui/menu.ts`, `test/acceptance/specs/authoring.spec.ts`, `test/unit/switch-store.test.ts`
- **Approach:** Delete removes the definition and every view's choice in one write after confirmation, and removes the caption from this device's stored sets in the same action, as U20 does for rename. Other devices drop it through the intersection of U11. This unit also adds pin, unpin and remove from view to each row's actions button, and adding an existing quick filter to this view to the host's menu button.
- **Test scenarios:**
  - U21.1 Covers AE17. Deleting "Project" while on in two views returns both to normal.
  - U21.2 Removing a switched-on quick filter from one view returns that view to normal and leaves the other narrowed.
  - U21.3 Pinning and unpinning moves a quick filter between the toggles and the list.
- **Verification:** AE17 passes; no stored set on this device still names the deleted caption; R18's actions all work without editing the base by hand.

### U22. AE18: invalid criteria

- **Goal:** A quick filter Bases cannot evaluate is marked invalid and cannot be switched on.
- **Requirements:** R22; AE18
- **Dependencies:** U12, U13, U15
- **Files:** `src/bases/capability.ts`, `src/ui/toggles.ts`, `src/ui/picker.ts`, `test/acceptance/specs/resilience.spec.ts`
- **Approach:** When the view opens and when the base changes, evaluate the known-good expression of KTD3 first, then validate each offered quick filter with Bases' own evaluator. An invalid one shows its reason as persistent text on its toggle or row, stays focusable, and is skipped by narrowing.
- **Test scenarios:**
  - U22.1 Covers AE18. "Broken" is marked invalid and cannot be switched on.
  - U22.2 Other quick filters in the same view still work.
  - U22.3 A remembered switch for a quick filter that became invalid is not applied.
  - U22.4 Criteria naming a property that no note has are valid and match nothing.
  - U22.5 When the evaluator itself is missing, the view is unavailable and no quick filter is marked invalid.
  - U22.6 When the evaluator fails for every expression, the known-good one included, the view is unavailable and no quick filter is marked invalid.
  - U22.7 The reason "Broken" is invalid can be read on its toggle or row by keyboard alone.
- **Verification:** AE18 passes; an invalid quick filter never changes a view's results.

### U23. AE19: survives native edits

- **Goal:** Prove definitions and choices survive changes made through Bases.
- **Requirements:** R11; AE19
- **Dependencies:** U14
- **Files:** `test/acceptance/specs/view-choices.spec.ts`, `test/acceptance/dsl/bases.ts`
- **Approach:** Product-level counterpart of U2, with the plugin enabled.
- **Test scenarios:**
  - U23.1 Covers AE19. After changing the sort order through Bases, the view still offers "Project" as pinned.
  - U23.2 After adding a column through Bases, the base still defines "Project".
  - U23.3 After renaming the view through Bases, the outcome matches what U2 recorded for KTD5.
- **Verification:** AE19 passes on 1.15.1.

### U24. AE21: embedded base

- **Goal:** An embedded base file offers and applies the same quick filters.
- **Requirements:** R24; AE21
- **Dependencies:** U14
- **Files:** `src/bases/locator.ts`, `src/bases/toolbar-host.ts`, `test/acceptance/specs/surfaces.spec.ts`, `test/acceptance/dsl/places.ts`
- **Approach:** Extend the locator to embeds in notes, including an embed that names a view. Each embed gets its own host and its own narrowing.
- **Test scenarios:**
  - U24.1 Covers AE21. "Project" switched on in an embedded view shows only project notes there.
  - U24.2 An embed naming a specific view offers that view's quick filters.
  - U24.3 Two embeds of the same base in one note share their switches, and both narrow.
- **Verification:** AE21 passes in reading view and in live preview.

### U25. AE26: embed switches separate

- **Goal:** An embed's switches are separate from the base tab's and from other notes'.
- **Requirements:** R6, R7; AE26
- **Dependencies:** U24
- **Files:** `src/state/place-key.ts`, `test/acceptance/specs/surfaces.spec.ts`, `test/unit/place-key.test.ts`
- **Approach:** Use the embed form of the place key from U10.
- **Test scenarios:**
  - U25.1 Covers AE26. "Project" on in the embedded view leaves the base tab's view normal.
  - U25.2 The same base embedded in a second note is normal there.
  - U25.3 The embed's switch is restored when its note is reopened.
- **Verification:** AE26 passes.

### U26. AE27: no narrowing without toggles

- **Goal:** A view that cannot show its quick filters is not narrowed.
- **Requirements:** R30; AE27
- **Dependencies:** U12, U24
- **Files:** `src/bases/toolbar-host.ts`, `src/bases/capability.ts`, `test/acceptance/specs/resilience.spec.ts`
- **Approach:** Implement the Hidden state of the design table. A base whose toolbar and fallback row are hidden by a CSS snippet stands in for "somewhere its quick filters cannot appear", because that case is deterministic.
- **Test scenarios:**
  - U26.1 Covers AE27. A view with "Project" remembered as on shows normal results where no host can be placed.
  - U26.2 The remembered switch is kept and applies again where the host can be placed.
- **Verification:** AE27 passes; narrowing is applied only after a host exists.

### U27. AE22: third-party view

- **Goal:** Quick filters narrow a view type added by another plugin.
- **Requirements:** R26; AE22
- **Dependencies:** U14
- **Files:** `src/bases/locator.ts`, `test/acceptance/specs/surfaces.spec.ts`, `test/acceptance/vault/`
- **Approach:** Install one community view-type plugin in the test vault. Narrowing sits in the query, so the custom view should receive narrowed data without view-specific code.
- **Test scenarios:**
  - U27.1 Covers AE22. A view of another plugin's type shows only project notes with "Project" on.
  - U27.2 Built-in table, cards and list views narrow the same way.
- **Verification:** AE22 passes with no code path naming a specific view type.

### U31. Bases' base in memory as the one source of truth

- **Goal:** The plugin reads quick filters from, and writes them through, the base Bases holds in memory in each place, so Bases is the only writer of the text and the plugin keeps no second copy of the truth.
- **Requirements:** R5, R15 to R20, R24, R25; KTD2, KTD8
- **Dependencies:** U27, U29 (they touch the same files)
- **Files:** `src/bases/` (reading and changing the base in memory, saving, reading back), `src/definitions/reader.ts`, `src/definitions/writer.ts`, `src/authoring/`, `src/main.ts`, `test/unit/`, `test/acceptance/specs/`
- **Approach:** A behaviour-preserving refactor in two halves, reading first. Reading takes definitions and a view's choices from the base in memory instead of the file, which removes the hand-out's wait for Bases to save and the gap without toggles after a view is renamed through Bases. Writing starts with the probe U31.2, then moves each authoring action, one at a time, from the file to the base in memory and Bases' own save, with a read-back; the change functions of `writer.ts` keep their refusals but work on the parsed base instead of YAML text. The settling waits (`settle`, `holdsUnsavedChange`) go once nothing needs them.
- **Execution note:** Characterization first: the acceptance suite is the safety net, and every commit keeps all specifications passing. A specification changes only where the owner's decision changes behaviour: the one asserting that a write keeps everything else as it was, in order, becomes "as Bases itself saves it". U31.2 is a probe: throwaway specifications or instrumentation on 1.15.1, findings and a go or no-go recorded in the build log before any write code; on no-go, stop and tell the owner.
- **Test scenarios:**
  - U31.1 Toggles and the list read from the base in memory: a view renamed through Bases offers its quick filters under its new name at once, with no gap, and a quick filter added to the base file by hand appears in a view that stays open.
  - U31.2 Probe. A change made to the base in memory (the quick-filter section, a view's filter and its choices) is saved by Bases in a base tab, an embedded base and a base written in a note; the saved text holds exactly that change and nothing of the narrowing; a change made in Bases' own interface just before is kept; in a note, the text outside the block is byte-identical; a change applied to every live place of one base survives a save from any of them, and a write to the file from elsewhere within the save delay; a board column dragged while narrowed is checked for its saved group order.
  - U31.3 Saving a view's filter as a quick filter in a base tab goes through the base in memory and Bases' save, and the existing specifications of U17 and U18 pass, with the order-keeping one rewritten to "as Bases itself saves it".
  - U31.4 Edit by copy and save over, rename, pin, unpin, delete, add to view and remove from view go the same way, one per commit, with their existing specifications passing.
  - U31.5 An action in a base tab right after a change made in an embed of the same base loses neither change.
  - U31.6 The file route and the settling waits are gone: no file write API remains in `src/`.
- **Verification:** All specifications pass at every commit; no file write API in `src/`; Bases internals only in `src/bases/`; reading and writing name no file for a base written in a note.

### U28. AE23: base written in a note, and authoring outside base tabs

- **Goal:** A base written inside a note uses its quick filters, switching never changes the note, and quick filters can be authored through the interface there and in an embedded base.
- **Requirements:** R5, R19, R24, R25; AE23
- **Dependencies:** U25, U31
- **Files:** `src/bases/locator.ts`, `src/authoring/`, `test/acceptance/specs/surfaces.spec.ts`, `test/acceptance/specs/authoring.spec.ts`
- **Approach:** Serve a base written in a note as a place of its own (the block form of the place key). Reading and writing go through the base in memory of U31, so they work in a note as in a base tab; lift the withholding of U24.1 in embeds.
- **Test scenarios:**
  - U28.1 Covers AE23. "Project" defined in the block narrows its view, and the note is unchanged.
  - U28.2 Two base blocks in one note keep separate switches.
  - U28.3 Saving a view's filter as a quick filter in a base written in a note writes it into that block only; the rest of the note is byte-identical.
  - U28.4 Rename, pin, unpin, delete, add to view and remove from view work in a base written in a note, each changing only its block.
  - U28.5 Saving a view's filter as a quick filter in an embedded base writes it to the base file, and a sort changed in the embed just before is kept.
- **Verification:** AE23 passes; the note is byte-identical after switching; after each authoring action in a note, the note differs only inside the block and only as intended.

### U29. AE24: phones

- **Goal:** Quick filters can be switched on a phone.
- **Requirements:** R23; AE24
- **Dependencies:** U26
- **Files:** `src/bases/toolbar-host.ts`, `styles.css`, `test/acceptance/specs/surfaces.spec.ts`, `test/acceptance/dsl/devices.ts`
- **Approach:** Run under emulated mobile at phone size and again at tablet size. Decide placement there: in the toolbar if it fits, otherwise the fallback row of KTD4. Apply the one overflow rule of KTD4 on every platform: pinned toggles that do not fit scroll in one line, while the list control and its count stay outside the scrolling region. Toggles keep a touch target of at least 44 pixels on phones. Use no desktop-only API.
- **Test scenarios:**
  - U29.1 Covers AE24. On a phone, switching pinned "Project" shows only project notes.
  - U29.2 The searchable list opens and switches an unpinned quick filter on a phone.
  - U29.3 With many pinned quick filters, all remain reachable.
  - U29.4 With many pinned quick filters, on a phone and in a narrow desktop pane, the count of switched-on quick filters stays visible.
  - U29.5 At tablet size, switching pinned "Project" narrows the view and the searchable list switches an unpinned quick filter.
- **Verification:** AE24 passes under emulated mobile at phone and tablet size; the manifest does not mark the plugin desktop-only.

### U30. Release readiness

- **Goal:** Everything the directory and a first-time user need.
- **Requirements:** R27, R28
- **Dependencies:** U5, U7, U8, U9, U12, U19, U21, U22, U23, U27, U28, U29
- **Files:** `README.md`, `LICENSE`, `manifest.json`, `versions.json`, `.github/workflows/canary.yml`, `.github/workflows/release.yml`
- **Approach:** The README states what the plugin does, that switching never changes files, how to write a quick filter by hand, that it relies on undocumented Bases behaviour and what happens when that breaks, and the supported version. Add the daily canary of KTD11 and a release workflow that publishes the three release assets. The owner checks a real Android or iOS phone and submits.
- **Execution note:** Packaging and documentation; verify by installing the release assets into a clean vault.
- **Test scenarios:**
  - Test expectation: none -- documentation, workflows and packaging; behaviour is covered by U3 to U29.
- **Verification:** A clean vault with the release assets passes AE1 by hand; lint with the directory rules is clean; the canary runs and reports.

---

## Verification Contract

U1 creates these commands; none exists before it.

| Gate | Command | Applies to | Passing means |
|---|---|---|---|
| Build | `npm run build` | Every commit | The plugin bundles with no type errors |
| Lint | `npm run lint` | Every commit | No violation, including the Obsidian directory rules |
| Unit | `npm run test:unit` | Every commit from U1.4 on | Pure-logic tests pass |
| Acceptance | `npm run test:acceptance` | Every commit from U1.2 on | Every specification written so far passes, or is marked as an expected failure under KTD13, on the earliest supported and the latest public Obsidian release (KTD11) |
| File-free switching | Part of the acceptance run | U7 onward | No specification that only switches leaves a base or note changed |
| Characterization | Part of the acceptance run | U2 onward, and the canary | Bases still behaves as U2 recorded |
| Cross-platform | Acceptance in CI on Linux, locally on Windows | U1, U12, U29, U30 | Both pass |

A specification that is known to fail is marked as an expected failure, never skipped or deselected.

## Definition of Done

**Global**

- AE1 to AE27 pass on the earliest supported and the latest public Obsidian release.
- No acceptance specification names a selector, internal property or test-tool call.
- Switching a quick filter leaves every base and note byte-identical.
- Disabling the plugin leaves every view normal, with each wrapper removed or left inert under another plugin's.
- All contact with undocumented Bases behaviour sits under `src/bases/`.
- Code from abandoned approaches, including the route in KTD1 that was not chosen, is removed.
- The owner has checked a real phone and the plugin is submitted to the community directory.

**Per increment**

- Its specification was written first and seen to fail for the expected reason, or, where an earlier increment already delivers the behaviour, seen to fail when that behaviour is deliberately disabled.
- It is one commit on `main` that names its increment, holds nothing another increment needs first, and passes every gate in the Verification Contract that exists at that point.
- It adds no domain-language step, driver step or product code that its own scenario does not use.
- It leaves no specification skipped or deselected; one still marked as an expected failure is named in the commit message.
- The plugin remains usable in a vault after it.

**Per unit**

- Every increment of the unit has landed, and the unit's Verification line holds.

## Deferred / Open Questions

### From 2026-12-10 review

- **Write-on-switch setting is both deferred and outside the product's identity** — Scope Boundaries (P2, coherence, confidence 75)

  "Deferred for later" lists a setting that applies quick filters by writing the file, while "Outside this product's identity" rules out any behaviour that changes a base or note when a quick filter is switched. A reader cannot tell whether that setting is a later option or excluded for good. The owner chooses: drop the deferred bullet, or say the exclusion covers the default behaviour only.
