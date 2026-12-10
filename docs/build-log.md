# Build log

Flight recorder for the build of Bases Quick Filters. Dated, factual, short. Updated after every increment so work can resume after a break or a lost context.

## How to resume

1. Read this file top to bottom.
2. In `docs/plans/2026-12-10-001-feat-bases-quick-filters-plan.md` read `Goal Capsule`, KTD13, `Verification Contract`, `Definition of Done`, and only the unit you are in.
3. Run `git log --oneline` and compare with the ledger below; the first increment without a commit is next.
4. Run the gates that exist (`npm run build`, `npm run lint`, `npm run test:unit`, `npm run test:acceptance`) before building on top.

## Working agreements (owner decisions, 2026-12-10)

- Trunk-based development: every commit goes straight to `main`. No feature branches, no pull requests. (The owner first chose a feature branch, then small pull requests, then replaced both with trunk-based the same day.) Nothing is pushed; the repository has no remote. Creating one and pushing is the owner's step.
- One increment (one numbered scenario, such as U3.2) per isolated commit (KTD13). `main` passes every gate after every commit.
- Never land a whole unit at once. Build nothing before a scenario needs it.
- A scenario too large for one small commit: land its specification as an expected failure, grow toward it in small commits, remove the marker when it passes. Never skip or deselect a specification.
- Work autonomously until done. Stop only on a stop condition in the Goal Capsule, or on something only the owner can do.
- Commit subjects name the increment, for example `feat(U1.2): ...`.
- Do not edit `.compound-engineering/`. No personal data in requests to outside services.

## Rules for every increment

These apply to every increment.

- Read this log and `docs/research/bases-characterization.md` first. The characterization note beats the older dated research notes on Bases internals.
- Test first: write the specification or unit test, see it fail for the expected reason, then add the least code. Where earlier work already delivers the behaviour, see the test fail with that behaviour deliberately disabled.
- Add only the one domain-language step and the one driver step the scenario needs. Pre-build nothing for later increments.
- Acceptance layers: `specs/` and `dsl/` use domain language only. Selectors, Obsidian internals and WebdriverIO calls live only in `test/acceptance/drivers/wdio-obsidian-driver.ts`, behind `obsidian-driver.ts`. Names start with "should". Wait with `dsl/eventually.ts`, never a fixed sleep. Outcomes are read from the screen, never from plugin state. The driver acts as a user would.
- Product code: every Bases internal stays under `src/bases/`. Switching never writes a base or note. No `innerHTML`, no inline styles, no default hotkeys.
- Gates before every commit: `npm run lint`, `npm run test:unit`, `npm run test:acceptance`. Never skip or deselect; an unfinished specification uses `specs/expected-failure.ts` and is named in the commit message.
- One increment per commit, straight to `main`, explicit paths only, subject like `feat(U3.4): ...`, trailer as above. The same commit adds the ledger row and any dated finding here.
- Never stop `Obsidian.exe` by name. Do not touch `.compound-engineering/`, the plan or the dated research notes. Add no npm dependency without need.
- On a stop condition from the plan's Goal Capsule: record what was tried, commit, stop and report. No workaround.

Batches so far: a build session takes a batch of three to five increments; afterwards the gates are re-run independently, and `src/` is checked for Bases internals outside `src/bases/` and for any file write.

## Environment

- Windows 11, Node v22.23.2, npm 10.9.8. Git Bash and PowerShell available.
- Obsidian 1.15.1 is the minimum supported and latest public version; the acceptance harness downloads it into a git-ignored cache.

## Increment ledger

Status values: todo, in progress, done (with commit), blocked.

| Increment | Status | Commit | Note |
|---|---|---|---|
| Plan and research | done | `60f5a2c` | on `main` |
| Plan review settled, re-cut into 125 increments | done | `5e26da2` | |
| U1.1 plugin shell builds and lints | done | `9dfded0` | |
| U1.2 walking skeleton: plugin loads | done | `7d4d8cd` | |
| U1.3 base shows its notes | done | `71548eb` | |
| U1.4 unit-test command | done | `421bd6f` | passes with no test files |
| U1.5 CI workflow | done | `51fd367` | never run: no remote; Linux acceptance unproven |

U1 verified by a second run on 2026-12-10 at `51fd367`: lint, unit, build and acceptance all exit 0; 2 specifications pass on Obsidian 1.15.1 (Windows).
| U2.1 to U2.9 characterize Bases | done | see rows below | all nine increments landed by 2026-12-11; plugin disabled; no stop condition hit; findings in `docs/research/bases-characterization.md` |
| U2.1 top-level section survives a change through Bases | done | `8089991` | plugin switched off for the whole file; sort changed with Bases' own control |
| U2.2 view-entry data survives sort, layout change and reorder | done | `9478bae` | three specifications; reorder driven with "Default view" |
| U2.3 view-entry data follows rename, is copied by duplicate, goes with delete | done | `4aaa599` | three specifications; no storage stop condition hit in U2.1 to U2.3 |
| U2.4 a write to an open base is picked up and survives | done | `5ca175e` | written with `vault.process`, as KTD8 plans |
| U2.5 Bases' evaluator judges criteria against a live view | done | `161a0cc` | three specifications: property, formula, current file |
| U2.6 controller, host note and block position found for tab, embed, written base | done | `a90b91f` | five specifications; no stop condition; `dsl/places.ts` added |
| U2.7 a background tab not shown yet is found once shown | done | `e630d51` | tabs restored by loading the layout again, not by a restart |
| U2.8 render-completed and view-changed signals for tab, embed, written base | done | `81e9915` | three specifications; no event for render completed, a wrapped view method serves |
| U2.9 evaluator tells unreadable, failing and sound criteria apart | done | `e27b1d9` | three specifications; unreadable is told at reading, an unknown function only when a note is judged |
U2 verified by a second run on 2026-12-11 at `e27b1d9`: lint and unit exit 0; 25 specifications pass on Obsidian 1.15.1 (2 smoke, 23 characterization); nothing under `src/` changed; no specification or domain-language file names a tool or an internal.

| Increment | Status | Commit | Note |
|---|---|---|---|
| U3.1 AE1: a view shows only "Alpha" after "Project" is switched on | done | `9a679d9` specification, `72ee9c2` offers read, `53c5deb` toggle shown, `83baaee` narrowing | passes on 1.15.1 since 2026-12-11 by the primary route of KTD1; expected-failure marker removed; no stop condition hit |
| U3.2 reader returns caption and criteria of a well-formed definition | done | `12cb8d9` | `readDefinitions` in `src/definitions/reader.ts` takes the parsed base; first unit test |
| U3.3 reader ignores an entry with no caption or no criteria | done | `ed22250` | a caption or criteria that is missing, empty, blank or not text counts as none; so does an entry that is not a map |
| U3.4 toggle not shown as on until the view has re-run narrowed | done | `efc2ddd` | two specifications; "on" follows a drawing of the view that holds only notes that passed, seen through a second wrapper, on the view object |
| U3.5 toggle still present after Bases redraws its toolbar | done | `4d070e9` | two specifications, no product change: Bases 1.15.1 never redraws the toolbar of a living place, and a tab built anew already gets its toggles from the locator |
| U3.6 base file byte-identical before and after "Project" is switched on | done | `0fc9477` | one specification, no product change; the driver reads the bytes from the disk of the sandbox vault, and the comparison watches the file for four seconds |
| U3.7 AE1 at phone size under emulated mobile | done | `6aed819` | one specification in `specs/phone/`, run by a second capability of the same suite; no product change: the toggle fits in the toolbar at 390 pixels; emulation only, no real phone |
| U3.8 to U3.10 alternative-route conditions | not needed | | the primary route of KTD1 narrows the view; the alternative route was not tried |

U3.1 to U3.7 verified by a second run on 2026-12-11 at `6aed819`: lint exit 0; 6 unit tests; 32 specifications pass on Obsidian 1.15.1 (2 smoke, 23 characterization, 6 narrowing at desktop, 1 at phone size under emulation); no Bases internal outside `src/bases/`; `src/` writes no file. U3.8 to U3.10 do not apply: the primary route of KTD1 is in use. The first stop condition is cleared.

| Increment | Status | Commit | Note |
|---|---|---|---|
| U4.1 AE2: switching "Project" off shows "Alpha" and "Beta" again | done | `d262ed3` | one specification, no product change; the domain language and the driver gain switching a quick filter off, a click on its toggle |
| U4.2 on, off and on again ends narrowed | done | `153ea3d` | one specification, no product change; it ends with only "Alpha" shown and the toggle shown as on |
| U5.1 AE3: a view of open notes does not show closed "Gamma" with "Project" on | done | `62380ee` | one specification, no product change and no new step: a view could be given a filter and a note properties since U2 |
| U5.2 a base-level filter excluding "Delta" still excludes it with "Project" on | done | see git log | one specification, no product change; a base can be given a filter of its own, and every specification of `narrowing.spec.ts` now starts with an empty vault |
| U6.1 AE4: "Project" and "High" on show only "Alpha" | todo | | |
| U6.2 switching off "High" then shows "Alpha" and "Delta" | todo | | |
| U6.3 a set no note meets shows an empty view, not an error | todo | | |
| U7.1 AE5: "Project" on and then off leaves the base exactly as it was | todo | | |
| U7.2 two quick filters on and left on leave the base identical | todo | | |

U4 to U7 are built in a build session started on 2026-12-11. Most of the behaviour exists since U3, so each specification is seen to fail in a throwaway run with that behaviour disabled; the note of each increment's finding says which disabling was used.

U3.1 to U3.3 checked on 2026-12-11 at `83baaee`: lint exits 0; 6 unit tests pass; 26 specifications pass on Obsidian 1.15.1 (2 smoke, 23 characterization with the plugin off, 1 narrowing with it on); no specification is an expected failure. Next is U3.4.

U3.4 to U3.7 landed on 2026-12-11: lint exits 0; 6 unit tests pass; 32 specifications pass on Obsidian 1.15.1 on Windows (2 smoke, 23 characterization with the plugin off, 6 narrowing at desktop, 1 narrowing at phone size under emulated mobile); no specification is an expected failure. U3 is complete but for the owner's check on a real phone. Next is U4.

Later units are added to this table when they start.

## Findings

One line each, newest last.

- 2026-12-10: Git warns that LF will become CRLF on checkout in this repo. Byte-identical assertions run on the sandbox copy of the vault, so they are not affected; revisit if a seed `.base` file is ever compared against the repository copy.

- 2026-12-10: Tool versions held back on purpose. WebdriverIO `~10.1.0` (10.2 needs Node >= 22.23.4; this machine has 22.23.2). ESLint 9 (the Obsidian lint plugin's peers need `^9`). TypeScript 5.9 (typescript-eslint needs `<6.1`).
- 2026-12-10: `npm run lint` uses `--max-warnings 0` because `innerHTML` and default-hotkey rules are only warnings in the recommended config. It also type-checks the tests.
- 2026-12-10: `npm run test:acceptance` builds first, so specifications never run against a stale `main.js`. The Obsidian download cache is `.obsidian-cache/` (git-ignored, about 524 MB).
- 2026-12-10: Test layout. `test/acceptance/drivers/index.ts` is the one place that picks the driver implementation (a hook in `wdio.conf.mts` did not work: config and specifications get separate module instances). `test/acceptance/dsl/eventually.ts` is the polling helper; the domain language waits and asserts, the driver only reports.
- 2026-12-10: Bases is already enabled in a fresh 1.15.1 sandbox vault, so the seed vault has no `core-plugins.json`.
- 2026-12-10: A base with no filter lists every file in the vault, itself included. The driver keeps only notes.
- 2026-12-10: A plugin whose `onload` throws is still listed as loaded; the failure shows only as a console entry and a Notice. Reading the browser log drains it.
- 2026-12-10: All specifications in one file share one Obsidian and one vault copy; nothing resets the vault between them yet.
- 2026-12-10: The driver reads a view from `.bases-view[data-view-name]`, table rows `.bases-tbody .bases-tr`, and the file-name cell's link. It assumes the table layout with its file-name column, and that every row is drawn (long lists may be virtualised).
- 2026-12-10: Seen on 1.15.1: a base tab's view type is `bases`; `view.controller` has `query`, `results`, `viewName`, `view`, `viewHeaderEl`, `events`, `requestNotifyView`, `queryState`. Toolbar items use `.bases-toolbar-*` classes.
- 2026-12-10: `npm install` reported 22 vulnerabilities in dev-tool dependencies; not force-fixed, because that would downgrade the Obsidian lint plugin.
- 2026-12-10: Other Obsidian instances run on this machine (the owner's, and another project's test run). Never stop `Obsidian.exe` by name.
- 2026-12-10: U2 findings are in `docs/research/bases-characterization.md`, one section per increment. Storage proposal: a top-level `quickFilters` section for definitions (`caption`, `criteria`) and a `quickFilters` list inside a view entry for what the view offers (`caption`, `pinned`).
- 2026-12-10: Bases keeps unknown top-level keys of a base and writes them back (U2.1). It saves a base tab about two seconds after a change, so a specification waits for the saved file before asserting what survived.
- 2026-12-10: The driver drives Bases' own controls for changes "through Bases". Menus and pickers hang off `body` (`.menu`, `.suggestion-container`), outside the tab, and the driver closes them after each step. Obsidian follows the system language, so controls are found by class, icon or property id, never by label.
- 2026-12-10: Bases keeps unknown keys of a built-in view's entry through sort, layout change and reorder (U2.2). A view-entry key named `query`, `type`, `name`, `data` or `groupOrder` would be dropped on save (read from source).
- 2026-12-10: View-entry data follows a view renamed through Bases, is copied to a duplicate, and goes with a deleted view (U2.3). Device-local switch state keyed by view name does not follow a rename by itself; a later unit must handle that.
- 2026-12-10: An open base picks up a `vault.process` write to its file and keeps it through the next change made in Bases (U2.4). A write inside the two seconds before Bases saves wins over the unsaved change (probed by hand). The driver step that creates a base now also rewrites an existing one (`writeBase`), and a view can be given a filter.
- 2026-12-10: Bases' evaluator works on a live view (U2.5): `controller.query.constructor.parse({ filters: criteria }).filters.test(entry)` for each entry of `controller.results`. Formulas and `this` resolve through the entry's own context. Notes can now be created with properties and a base with formulas.
- 2026-12-10: Controllers of tabs, embeds and bases written in notes are all found in `app.vault._['config-changed']` (each listener's `ctx`) (U2.6). Host note is `controller.currentFile`; for a tab that field is the file in front, and the base is `controller.query.file`.
- 2026-12-10: One place can have several controllers: a note shown for reading keeps a hidden editor with controllers of its own. While a note is edited, a base written in it has no controller when the cursor is inside its code block. Acceptance notes that hold written bases therefore start with a line of text.
- 2026-12-10: The driver reports live views through `liveViews()`; `dsl/places.ts` names a place as a tab, an embed in a note, or a written base by its position in a note (counted from 1).
- 2026-12-10: A base tab restored in the background has no controller until it is shown (U2.7); it still reports the view type `bases`. The driver restores tabs with `workspace.changeLayout(workspace.getLayout())`. Every `openFile` in the driver adds a tab, so late specifications run with many tabs open.
- 2026-12-11: View changed is `controller.events` `view-changed`; render completed has no event and is read from the return of `controller.view.onDataUpdated()`, wrapped per view object (U2.8). A change of layout replaces the view object and fires `view-changed` twice.
- 2026-12-11: Driver steps that act on a found controller keep the found controllers in the page (`window.basesFound`) and pass an index, because functions sent to the page cannot share references with the driver. `switchView` clicks Bases' Views button inside the place, so it works for embeds and written bases too.
- 2026-12-11: Bases' evaluator reports unreadable criteria through `filter.hasError()` (no throw, and every note judged as not meeting them) and an unknown function by throwing from `filter.test(entry)` with a message naming it (U2.9). A property no note has is false for every note with no error, so it cannot be reported.
- 2026-12-11: `test/acceptance/specs/expected-failure.ts` marks a specification as an expected failure (KTD13). It runs every time, counts as passing while it fails with the stated reason in its message, and fails when it passes or fails for another reason. The reason is updated as the failure moves.
- 2026-12-11: `narrowing.spec.ts` runs with the plugin on; each specification file gets an Obsidian and a vault copy of its own. A note is tagged through its `tags` property, and "tagged project" is `file.hasTag("project")` in Bases' filter language. The driver looks for a toggle as a `button.quick-filters-toggle` named by the caption, inside `.bases-header` of the tab in front, and clicks it.
- 2026-12-11: The definitions reader is pure: it takes what a base file holds once parsed (the result of `parseYaml`), so the unit suite needs no Obsidian. Criteria are read as text only; the list form of Bases' filter language (`and`, `or`, `not`) is not read as criteria yet.
- 2026-12-11: `readOffered(base, viewName)` gives the definitions a view offers, in the order the view lists them, matched by exact caption; a caption the base does not define is left out. Both readers take anything a file may parse to, an empty file included. The `pinned` flag is not read yet (U14), and captions are not yet compared without regard to case (KTD7).
- 2026-12-11: The seam so far, under `src/bases/`: `internals.ts` types the undocumented parts used; `locator.ts` (`ViewLocator`) finds the controllers of base tabs in the listener table when the layout is ready and at each `layout-change`, and hands out one view handle per controller, again at each `view-changed`; `toolbar-host.ts` makes `div.quick-filters-toggles` inside `.bases-toolbar`, in front of `.bases-toolbar-filter-menu`. On unload the subscription and the host are removed for every controller still listed.
- 2026-12-11: Seen on 1.15.1: at the `layout-change` after a base opens in a new tab its controller already has its query and view, so the first hand-out draws the toggles. When a tab opens another base, `view-changed` fires three times (cleared with an empty view name, name set, view made) and the controller stays the same object.
- 2026-12-11: Limits of the toggle host for now. The offered quick filters are read from the base file (`cachedRead`, `parseYaml`) each time a handle is handed out, so toggles are not redrawn when the file changes while the view stays the same. Only base tabs are served. A tab that is not found at a `layout-change` waits for the next one. There is no fallback row: a place without `.bases-toolbar` gets no toggles. With two toggles at a narrow width the view name and the result count are cut short.
- 2026-12-11: Desktop toolbar order on 1.15.1: views menu, result count (`margin-inline-end: auto`), display menu (phones only), sort, group, filter, properties, search, new item.
- 2026-12-11: Lint leaves no way to test for an element by class: the Obsidian rule rejects `instanceof HTMLElement`, and the 1.16 typings mark `.instanceOf()` as deprecated. The locator tells an element by a method it needs (`closest`).
- 2026-12-11: The primary route of KTD1 works on 1.15.1 (U3.1). `src/bases/overlay.ts` puts a wrapper on `controller.applySearchQuery` of the one controller, the first time its view is narrowed; the method itself belongs to the class. The wrapper keeps the entries that pass every test and hands them to the original step. A test comes from `src/bases/evaluator.ts`: `query.constructor.parse({ filters: criteria }).filters.test(entry)`. `controller.requestNotifyView()` has Bases work out the view again (it waits 50 ms). With nothing switched on the entries pass through untouched.
- 2026-12-11: On unload, for every base tab still listed: the wrapper's tests are emptied, the wrapper is taken off if it is still the outermost (what it replaced is put back, when the controller held something of its own), and the view is worked out again. Probed by hand: unloading while narrowed brings all notes back and leaves no own `applySearchQuery` on the controller.
- 2026-12-11: The result count in the toolbar does not follow narrowing: Bases counts before the search step (it stayed "3 results" with one note shown). R4 and U8 have to deal with this.
- 2026-12-11: Which quick filters are on is kept by the drawn toggles only. Every hand-out of a view handle draws them again, all off, and stops narrowing, so a change of view, layout or base forgets what was on (U10 and U11 replace this). A toggle is a `button.quick-filters-toggle` with `aria-pressed`, which flips at the click, before the view has run again (U3.4 changes that).
- 2026-12-11: Works when probed by hand, with no specification yet: switching off restores the view (U4), a note created while narrowed is judged, and the base file is the same text four seconds after a switch (U3.6). Nothing guards criteria yet: unreadable criteria leave the view empty and failing criteria throw inside Bases' own step (U12, U22).
- 2026-12-11: A toggle is shown as on only after narrowing is confirmed (U3.4, KTD3). `src/bases/render-signal.ts` wraps `onDataUpdated` on the view object a place has when it is narrowed (the render-completed signal of U2.8; it does not touch the search step). The narrowing wrapper keeps the set of entries that passed its latest run with the tests of now; a drawing confirms when every entry of `view.data.data` is in that set. A new request to narrow forgets both the set and the pending answer, so only the latest switch can be answered. Unload takes this wrapper off too (probed by hand: no own `applySearchQuery` on the controller, no own `onDataUpdated` on the view).
- 2026-12-11: Confirmation compares the view with the entries that passed, not with what the wrapper returned. On 1.15.1 the wrapper's return is the very array the view gets (`view.data.data === returned`, same entry objects, the drawing in the same synchronous run as the search step; probed), so comparing with the return would also confirm when a step under the wrapper puts notes back. Membership also holds when Bases cuts the list to a limit.
- 2026-12-11: The specification for "the narrowed notes do not reach the view" has the driver stand in for another plugin before the click: it puts a step of its own on the controller's `applySearchQuery`, which hands Bases every entry of `controller.results` whatever it is given (`keepEveryNoteAt`). The plugin wraps on top of it at the click, narrows, and the view still draws every note; the toggle must stay not shown as on. No test-only hook in product code. The specification waits for a drawing signalled after the click before it looks at the toggle.
- 2026-12-11: Limits after U3.4. Between click and confirmation a toggle looks off (the "applying" state is U12), and a view that never confirms just leaves it off, with no reason shown. A toggle switched off stops being shown as on at the click. A toggle confirmed once stays on if a later drawing is not narrowed (re-checking after each render is U12). With several toggles, the ones confirmed earlier stay shown as on while a newly clicked one waits.
- 2026-12-11: What makes Bases 1.15.1 redraw its toolbar (U3.5): nothing, for a place that stays alive. Source: the header and toolbar are built once, in the controller's constructor, and each item is updated in place afterwards; an unreadable base file only hides the header and shows it again when repaired. Probed with a marker element in the toolbar: it survived a sort, a change of view, a change of layout (new view object, same toolbar), a narrower window (420 px), the base file rewritten, a view renamed, the search row opened, another tab in front and back, and changes of settings and of CSS.
- 2026-12-11: A new toolbar only comes with a new controller, when the tab builds its view anew: the tab shows a note and comes back to the base (a link in the view and the back button, or history), the tab is closed and the base opened again, tabs are restored, or the tab is split. In each of these the toggles were there afterwards with no change: the locator looks again at every `layout-change` (U3.1). A tab moved to a window of its own keeps its controller and toolbar; a toggle clicked there narrowed and showed as on (probed by hand). So U3.5 added no product code and no observer for a removed host; KTD4's "re-attached when Bases redraws the toolbar" has no case to serve on 1.15.1.
- 2026-12-11: The two U3.5 specifications are the watch for a later Obsidian: toggles after a change of layout through Bases (today the toolbar stays; seen to fail when the host is taken out after the change, in a throwaway run), and toggles after the tab showed a note and went back (today a new toolbar; seen to fail when the locator is kept from serving the base a second time, in a throwaway run). The driver opens a note by its link in the view and goes back with the first button of `.view-header-nav-buttons`.
- 2026-12-11: Found while probing, not a toolbar redraw and not fixed: after a view is renamed through Bases its toggles are gone until the tab is built anew. The handle is handed out at `view-changed`, when the file still holds the old name (Bases saves about two seconds later), so nothing is offered under the new name, and nothing draws again when the file is saved. This is the limit already noted (toggles follow the file only at a hand-out); U23.3 and the unit that makes toggles follow the file have to cover it.
- 2026-12-11: Byte comparison (U3.6, for U7 to reuse). `bytesOfBase` reads the file with Node from `obsidianPage.getVaultPath()`, past Obsidian. In the domain language, `bases.base(name).rememberedAsItIs()` keeps the bytes and its `shouldBeExactlyAsItWas()` compares them. `dsl/steadily.ts` is the counterpart of `eventually` for what must not happen: it repeats the check for a whole window and fails at the first difference. The window is four seconds, twice the delay after which Bases saves a change of its own. Each use adds four seconds to a run.
- 2026-12-11: The comparison was seen to fail in three throwaway runs, none committed: the plugin made to write the base at a switch (one byte more: 180 against 181); a sort through Bases right after the switch, with no wait (Bases' save was caught 1.8 seconds into the window); one space added at the end of the file. Switching "Project" on leaves the file untouched with no product change.
- 2026-12-11: The phone-size run (U3.7) is part of `npm run test:acceptance`. `wdio.conf.mts` gives each Obsidian release two capabilities: the desktop app, which leaves out `test/acceptance/specs/phone/` (`wdio:exclude`), and the same app with `emulateMobile: true` and Chrome's `mobileEmulation` at 390 by 844, which runs only that folder (`wdio:specs`, which takes the place of the top-level `specs`). The reporter names the second run `platform: emulate-mobile`. A `--spec` on the command line takes the place of the lists of specifications but not of the exclusion: a desktop file named there runs on both capabilities (the smoke file passed at phone size that way), a phone file only at phone size.
- 2026-12-11: A specification under `specs/phone/` starts with `devices.shouldBeAPhone()` (`dsl/devices.ts`; the driver asks Obsidian's own platform flags, `isPhone`), so it cannot pass on a run that is not at phone size. Seen first: run on the desktop capability it failed with "Obsidian does not run as on a phone here". AE1 is written out again there, with the same steps as at desktop.
- 2026-12-11: At phone size Bases keeps its toolbar and hides Sort, Group, Filter, Properties and the result count with CSS (`.is-phone`), showing the display menu instead; nothing moves in the document. The toggle host therefore still goes in front of the hidden Filter button and is seen between the display button and Search: at 390 pixels the views button, display, "Project" (63 by 24 pixels), Search and New all fit on one line. The toggle could be clicked and AE1 passed with no product change, so there is still no fallback row (KTD4). Not looked at: several toggles or long captions at this width, the size of the touch target (24 pixels high, under the 44 of U29), tablets.
- 2026-12-11: Emulated mobile is not a real phone. It is the desktop app (Electron, on Windows here) showing Obsidian's mobile interface: `Platform.isMobile` and `isPhone` are true, `isMobileApp` is false. The real app runs on Capacitor in a web view of iOS or Android, without Node or Electron. Not verified by this run: touch input (the driver clicks), the on-screen keyboard, safe areas, the web views of real devices and their speed, and iOS altogether. The owner's check on a real phone stays open.
- 2026-12-11: Switching off restores the view with no product change (U4.1, AE2): with no quick filter left on, the narrowing step is given no tests and hands every entry through, and the view is worked out again. Seen to fail twice in throwaway runs: first for the missing step "switch off" in the domain language, then, with the step there, with an empty set made not to remove narrowing (`narrow` returning at once when given no tests): the view went on showing only "Alpha". The driver switches off the way it switches on, with a click on the toggle; it does not look at how the toggle is drawn first.
- 2026-12-11: On, off and on again ends narrowed, and the toggle is shown as on again, with no product change (U4.2). The place keeps its one wrapper and its one watch on the view's drawing through the off; the second on only hands the wrapper its tests again and asks for a new answer. Seen to fail in two throwaway runs, one for each thing the specification looks at: with a place never narrowed again once nothing was on (the view ended with "Alpha" and "Beta"), and with only the first switch ever answered (the view ended narrowed, the toggle not shown as on).
- 2026-12-11: Narrowing stays within the view's own filter with no product change (U5.1, AE3). Source, 1.15.1: Bases joins the base's filter and the view's filter into one (`buildBasesContext`), judges every file with it when it scans the vault (`runQuery`), and keeps the files that pass in `controller.results`; the search step, where the narrowing sits, is only ever given entries from there. A quick filter can therefore take notes away and never bring one in. The domain language needed nothing new: a view's filter and a note's properties came with U2.4 and U2.5.
- 2026-12-11: The U5.1 specification passed when first run, so it was seen to fail in a throwaway run with the quick filters judged in place of the view's own filter: at a switch the live context's filter was emptied and the vault scanned again (`controller.ctx.filter = null; controller.runQuery(controller.ctx)`), so the narrowing step was handed every file. The view then showed "Alpha" and closed "Gamma". The specification asserts the exact notes shown, which says more than "not Gamma".
- 2026-12-11: U5.1 leaves a third note, "Gamma", in the vault its file shares. No later specification of that file looks at the notes of a view without a filter yet; the next one that does has to start from an empty vault.
- 2026-12-11: A base can be given a filter of its own in the domain language (U5.2): `bases.create(name, { filter, ... })`, written as the top-level `filters` of the file, as a view's filter is written inside its entry. With it, a base that leaves out "Delta" still leaves it out with "Project" on, with no product change, for the reason found in U5.1: the two filters are one by the time Bases scans.
- 2026-12-11: How U5.2 was seen to fail, three times, none committed. First with the specification alone: the base's filter was not written, so the view showed "Delta" before any switch. Then, with the filter written, run after U5.1: the view showed "Gamma", the note U5.1 left in the shared vault. Last, with both mended, in a throwaway run with the widening of U5.1's finding: the view showed "Alpha" and "Delta".
- 2026-12-11: Specifications of one file no longer see each other's notes in `narrowing.spec.ts` (U5.2). A `beforeEach` there empties the vault: `vault.empty()` in the domain language (`dsl/vault.ts`), `emptyVault` in the driver, which is the harness's `obsidianPage.resetVault()`: back to the files the run started with, and the seed vault holds none. Obsidian is not restarted and keeps its settings and plugins. Probed: the files are deleted through Obsidian, the tabs that showed a deleted base close, and one empty tab is left, so the late specifications of that file no longer run with many tabs open. The other specification files are untouched: the characterization keeps its own way (note names of its own and a view filter), and the smoke and phone files hold one specification with notes each.
- 2026-12-11: Because of that hook, a specification in `narrowing.spec.ts` makes every note and base it needs itself; nothing made in a `before` of the file would survive to the second specification.

## Open items for the owner

- Create a hosted remote and push `main` when CI, the canary and releases are wanted.
- Open question recorded in the plan: is a write-on-switch setting deferred or outside the product's identity.
- A canary against early-access Obsidian needs a Catalyst account.
- Check one quick filter switch on a real phone (asked for by U3; emulation is all that runs here).
