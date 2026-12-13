# Bases characterization (U2)

What Bases in Obsidian 1.15.1 does with the data quick filters will keep in a base, and which internals the plan relies on exist. One section per increment, added as each lands.

- **Proved by:** `test/acceptance/specs/bases-characterization.spec.ts`, run against a real, sandboxed Obsidian 1.15.1 on Windows with the quick filters plugin switched off. The specifications stay in the suite as the canary (KTD11).
- **Marked "source":** read from the minified `app.js` of the 1.15.1 release, not asserted by a specification. Class names there are minified and change with every release; property and method names are kept.
- **"Through Bases"** means Bases' own controls were clicked, so Bases itself rewrote the file. Bases saves a base tab about two seconds after a change.

## Storage shape used (proposal for KTD5)

```yaml
quickFilters:                 # top-level section: the definitions
  - caption: Project
    criteria: kind == "project"
views:
  - type: table
    name: Everything
    quickFilters:             # inside the view entry: what the view offers
      - caption: Project
        pinned: true
```

The key name is a proposal; the plan does not fix it. Constraints found so far are listed under each increment.

## U2.1 A custom top-level section survives a change made through Bases

- **Done:** a base with a top-level `quickFilters` section was opened in a tab; the view was sorted by file name with the toolbar's Sort control (Sort button, property picker of the first row, the `file.name` entry).
- **Result on 1.15.1:** Bases rewrote the file with the new `sort` and the `quickFilters` section was still there, with the same content. No stop condition.
- **Source:** the parser keeps every top-level key it does not know in `query.unrecognizedData` and writes those keys back first, before its own. The keys it knows are `views`, `filters`, `display`, `properties`, `formulas`, `summaries`, `newItemFolder` and `newItemTemplate`; a custom section must not use one of those names. Comments and the original layout of the file are not kept: the file is re-serialized.
- **Means for KTD5:** the definitions can live in one custom top-level section of the base, as planned.

## U2.2 Offered and pinned data inside a built-in view entry survives changes made through Bases

- **Done:** bases whose table view entry holds a `quickFilters` list (`caption`, `pinned`) were changed in three ways, each with Bases' own controls: the view was sorted (Sort control); its layout was changed from table to cards (Views button, the view's settings page, Layout picker); and a second view was moved to the first place (Views button, the view's settings page, its actions, "Default view").
- **Result on 1.15.1:** after each change Bases rewrote the file and every view still held its own list, unchanged, including after the two views swapped places. No stop condition.
- **Source:** a view entry's unknown keys are kept in the view's `data` object, which is also where a custom view's `config.set` values go, and are written back after Bases' own keys. A key is dropped on save if it has the name of an own property of the in-memory view object: `query`, `type`, `name`, `data`, `groupOrder`. The keys `filters`, `groupBy`, `order`, `sort`, `limit` and `summaries` are Bases' own. Changing the layout only sets the type and leaves `data` alone.
- **Not covered:** reordering by dragging in the list of views; "Default view" is the reorder that was driven.
- **Means for KTD5:** per-view choices can live inside the view's own entry of a built-in view, under a key that avoids the names above.

## U2.3 View-entry data follows a rename, is copied by a duplicate, and goes with a delete

- **Done:** with Bases' own controls (Views button, the view's settings page): a view was renamed by typing a new name into the name field and confirming it; a view was duplicated with "Duplicate view" and the copy given a name; one of two views was deleted with "Delete view".
- **Result on 1.15.1:** the renamed entry kept its `quickFilters` list under the new name and no entry was left under the old name. The copy got an equal list and the original kept its own. After the delete the base held only the other view, with its own list. No stop condition.
- **Source:** a rename sets the name on the same in-memory view object, so everything in the entry stays with it. A duplicate serializes the entry and parses it again under the new name, so the copy is independent of the original. Bases proposes a name for the copy and adds the copy to the base only when the name field is confirmed. A rename also rewrites links and embeds that point at the view (`[[Base.base#View]]`) in other notes.
- **Means for KTD5:** storing a view's choices in its own entry makes them follow a rename with no write by the plugin, as R11 needs. Switch state on the device is keyed by view name (KTD6) and does not follow a rename by itself; that is KTD6's concern, not the file's.

## U2.4 A change written to the file of an open base is picked up and survives the next change through Bases

- **Done:** a base was open in a tab, showing two notes. Its file was then replaced through Obsidian's atomic file processing (`vault.process`, the write KTD8 plans) with a narrower view filter, a `quickFilters` section and a `quickFilters` list in the view entry. Afterwards the view was sorted with Bases' Sort control.
- **Result on 1.15.1:** the open tab re-read the file and showed only the one note the new filter allows, with no reload by the test. After the sort, the file Bases wrote still held the section, the view's list and the narrower filter.
- **Probed by hand, not in a specification:** a write that lands inside the two seconds between a change through Bases and its save wins: the file kept the written content and the unsaved change through Bases (a sort) was lost.
- **Source:** a base tab is a text file view; on a file change it parses the file again and hands the controller a new query object. An embedded base listens for the vault's modify event on its file and does the same.
- **Means for KTD8:** authoring can write the base with `vault.process` while the base is open; Bases picks the change up and does not overwrite it later from a stale copy. A view handle must not hold on to a query object across a file change.

## U2.5 Bases' own evaluator judges hand-written criteria against a live view's entries

- **Done:** a base with a formula (`isCheap: price < 3`) was open in a tab, its view holding two notes. Three hand-written expressions were turned into filters by Bases' own parser and tested against the entries the live controller holds: `kind == "project"`, `formula.isCheap`, and `this.file.basename.contains(file.basename)`.
- **Result on 1.15.1:** each expression was met by exactly the expected note. The evaluator works on a live view; the formula resolved against the base's formulas and `this` against the view's current file. The probe only parses and tests; it does not write the base or re-run the view.
- **How it is reached** (all undocumented):

  ```js
  const Query = controller.query.constructor;                  // class of the parsed base
  const filter = Query.parse({ filters: criteria }).filters;   // criteria: a string, or { and | or | not: [...] }
  for (const [file, entry] of controller.results) filter.test(entry);   // true or false
  ```

  `controller.results` is a `Map` from file to entry, holding what the base's and the view's own filters let through. An entry carries its context (`entry.ctx`), which holds the base's formulas and the current file, so a filter built apart from the query still sees both.
- **Source:** the entries the controller passes to `applySearchQuery(entries, order)` are these same entry objects, so the same `filter.test(entry)` can run inside a wrapper of that step. `Query.parse` adds a default view when given none, which is harmless here; with empty criteria it returns no `filters` at all. In a tab of its own the current file follows the active file (the base itself while its tab is active) unless the tab is pinned or linked; a change of current file re-runs the query.
- **Means for KTD1:** the primary route's evaluator exists and works on a live view. U3 can evaluate quick filter criteria with it inside the pre-sort search step.

## U2.6 A controller, the host note and the block position are found for a tab, an embed and a base written in a note

- **Done:** five places were opened: a base in a tab; a base embedded in a note (`![[Base.base]]`) shown for reading and shown for editing (live preview); and two bases written in one note as `base` code blocks, with text and a `js` code block between them, shown for reading and for editing. One technique looked for all of them.
- **Result on 1.15.1:** every place was found with its controller, the name of its view, and for the places in notes the host note; each written base was found with its position among the bases written in the note (1 and 2). No stop condition.
- **Discovery technique (one for all three kinds):** every controller registers a listener for the vault's `config-changed` event with itself as context. Obsidian keeps listeners in the private table `app.vault._`, so `app.vault._['config-changed']` lists `{ fn, ctx }` entries, and each `ctx` that has an `applySearchQuery` function, a `results` Map and a `viewContainerEl` element is a controller. No patching is needed to find them.
- **Kind of place:** `controller.viewContainerEl.closest('.bases-embed')` is null for a tab. Inside a note it is the embed element; `controller.query.file` is then the base file for an embed and is absent for a base written in the note.
- **Host note:** `controller.currentFile`. Bases creates the controller of an embed or of a written base with the file of the note that holds it (source: from the embed's or code block's source path). For a tab `currentFile` is the file in front, not the base; the base is `controller.query.file`.
- **Block position:** the line where the rendered block starts, then counting. For reading: the entry of `noteView.previewMode.renderer.sections` whose `el` contains the embed element gives `start.line`. For editing: `noteView.editor.cm.posAtDOM(embedEl)` gives a document position and from it the line. The position is the number of lines above that line that open a `base` code block in the note's text (`noteView.data`), plus the index of the element among the `.block-language-base` elements of the same rendered block, plus one.
- **Probed by hand, not in a specification:**
  - Bases written inside a callout and inside a list item were given the right position by the same counting, for reading and for editing.
  - While a note is edited, a base written in it is not live when the cursor is inside its code block: the block is shown as text and its controller is gone. Moving the cursor out makes a new controller.
  - A note shown for reading also holds a hidden editor, which has controllers of its own for the same bases (`viewContainerEl.isShown()` is false). One place can therefore have several controllers.
  - The controller of a place in a background tab can stay listed while its element is out of the document (`isConnected` is false). A controller that has not been shown yet holds no results: its scan of the vault waits until its element is shown (source).
- **Limits of the counting:** a line that looks like the start of a `base` block inside a longer fenced block would be counted; text not yet matching what is rendered would shift the count.
- **Means for KTD2 and KTD6:** one locator can serve all three kinds from the listener table. A place is the base path for a tab, host note path plus base path for an embed, and host note path plus block position for a written base, all of which are found. The locator must expect several controllers per place, hidden and disconnected ones, and controllers that come and go while a note is edited.

## U2.7 A background tab that has not been shown yet is found once it is shown

- **Done:** a base was open in a tab behind a note. The open tabs were then restored the way Obsidian restores them at startup, by loading the current layout again (`workspace.changeLayout(workspace.getLayout())`; Obsidian itself was not restarted). After that the tab of the base was brought to the front by clicking its tab header.
- **Result on 1.15.1:** after the restore the technique of U2.6 found no controller for the base: the tab exists but its view is not loaded (`leaf.isDeferred` is true). Once the tab was shown, the controller was found, live and on screen. Without the restore step the specification fails, because a tab that was shown before keeps its controller in the background.
- **Pitfall:** a tab that is not loaded still reports the view type `bases`, so `getLeavesOfType('bases')` returns it, but its view has no `controller`.
- **Not covered:** a real restart of Obsidian, and which event tells the plugin that the tab was shown. The specification polls.
- **Means for KTD2 and KTD3:** wrappers cannot be installed for such a tab when the layout is ready, only once the tab is shown. Until then the view is pending, not unavailable.

## U2.8 A render-completed signal and a view-changed signal are found for a tab, an embed and a base written in a note

- **Done:** a base with two views was put on screen in a tab, embedded in a note, and written in a note (the notes shown for reading). Its controller was found as in U2.6 and watched. A note that the view lets through was then created, and after that the place was changed to the other view through Bases' own list of views (the Views button in the toolbar of the place, then the row of the view).
- **Result on 1.15.1:** both signals exist for all three kinds of place, and neither touches the step that applies the search (`applySearchQuery`).
- **View changed:** `controller.events.on('view-changed', callback)`. It fired once for each change made through the list of views; `controller.viewName` already holds the new name when it fires.
- **Render completed:** there is no event for it (source: the method that pushes data to the view triggers nothing). The signal is the return of `controller.view.onDataUpdated()`, a method of the public view class, which Bases calls each time it has worked out the notes to show, right after setting `controller.view.data`. Wrapping it on the view object itself gave one signal for the new note and one after the change of view. At that moment `view.data.data` holds the entries the view shows.
- **Probed by hand, not in a specification:**
  - When the method returns, the rows are in the document, for the table and the cards layout with a handful of notes. Long lists that are drawn in parts were not probed.
  - A change to a view of another layout fires `view-changed` twice and replaces `controller.view` with a new object, so the wrapper must be put on again at each `view-changed`. A change between views of the same layout keeps the object.
  - A place that is hidden (background tab, the hidden editor of a note shown for reading) fires `view-changed` when its view is changed by a call, but draws nothing until it is shown.
- **Source:** the same event also fires when the base is read again and the shown view is gone or was replaced, and when the controller is cleared. After `onDataUpdated` returns, Bases still updates the result count of the toolbar, so the wrapper runs before that count is current. `view.data.data` is the very array `applySearchQuery` returned, sorted and cut to the view's limit in place.
- **Means for KTD3:** a redraw after narrowing can be confirmed by wrapping `onDataUpdated` per view object, and a change of view by the controller's event. Both are separate from the narrowing wrapper, so each can fail and be reported on its own. The wrapper has to follow the view object across changes of layout.

## U2.9 The evaluator reports unreadable criteria, criteria that call an unknown function, and sound criteria in ways that tell them apart

- **Done:** against the open view of U2.5, three criteria were given to Bases' evaluator: `kind ==` (cannot be read), `file.noSuchFunction()` (calls a function Bases does not have) and `kind == "project"` (sound).
- **Result on 1.15.1:** the three are told apart, but at two different moments.
  - **Unreadable:** reading the criteria (`parse({ filters })`) does not throw. The filter it returns answers `hasError()` with true. Judging a note with it does not throw either: `test(entry)` is false for every note. Without asking `hasError()`, unreadable criteria look like criteria no note meets.
  - **Unknown function:** `hasError()` is false. `test(entry)` throws an `Error` whose message names the function: `Cannot find function "noSuchFunction" on type File`. It is only found out by judging a note, so a view with no notes cannot show it.
  - **Sound:** `hasError()` is false and `test(entry)` returns true or false.
- **Probed by hand, not in a specification:**
  - The text of the reading problem is in `filter.rule.formula.parseError`; it was `Unable to parse formula. (position 0)` for every unreadable text tried, so it does not point at the mistake.
  - `hasError()` also answers true for an `and` group that holds one unreadable expression.
  - Other problems that throw when a note is judged: a formula the base does not define (`Cannot find nope on type Formulas`), a function not known at all (`Cannot find function "nosuch"`), too few arguments (`Cannot call function "contains", not enough arguments.`).
  - A property no note has (`nosuchprop == 1`) is not a problem to Bases: it is false for every note, with no error.
  - Empty criteria give no filter at all (`filters` is undefined).
  - The messages were seen with the interface in English; whether they follow the interface language was not checked.
- **Means for KTD3 and R22:** a quick filter is checked in two steps. First `hasError()` right after reading the criteria, which needs no notes. Then a `try` around `test(entry)`, which reports a failing expression with Bases' own message. The second step needs at least one note, and a misspelt property name cannot be reported at all.

## Independent conditions (13 December 2026)

In Obsidian 1.15.1 the controller's filter menu supplies the constructors for a view section and a filter editor. The [draft adapter](../../src/bases/draft.ts) creates fresh instances. It provides property, widget and expression lookups and a modal scroll host. The change callback receives a list of serialized sections. The editor can omit incomplete conditions and normalize a single comparison into a group.

The [preview examples](../../test/acceptance/specs/preview.spec.ts) exercise a distinguishing case. A low priority note filtered out of the displayed rows by High is present in the raw results map. A completed low priority note excluded by the view is absent. This supports preview before search and limits. It does not establish that a serialized draft is safe to save.

### Capturing a new filter

With a null initial condition, 1.15.1 opens a native section with one editable row. The [creation examples](../../test/acceptance/specs/create.spec.ts) choose priority through its property picker. Adding a second unfinished condition leaves the first in the serialized value. Capture therefore re-reads the section after the last edit and checks the number of native rows against the number of expressions before asking Bases to save. Missing or mismatched rows block creation. This check relies on the current private row markup.

## What U2 supports, in short

- **Storage (KTD5):** a top-level `quickFilters` list of `{ caption, criteria }` and, inside a view's entry, a `quickFilters` list of `{ caption, pinned }`. Bases keeps both through every change tried. A view-entry key must not be named `query`, `type`, `name`, `data` or `groupOrder`.
- **Discovery (KTD2, KTD6):** the `ctx` of each `config-changed` listener of the vault, for tabs, embeds and written bases alike. Host note from `controller.currentFile`, base file from `controller.query.file`, block position from the line of the rendered block.
- **Evaluation (KTD1):** `controller.query.constructor.parse({ filters }).filters.test(entry)` on the entries of `controller.results`.
- **Signals (KTD3):** `controller.events` `view-changed`; the return of `controller.view.onDataUpdated()` for a completed render.
- **Errors (KTD3, R22):** `hasError()` for unreadable criteria, a thrown `Error` from `test(entry)` for failing ones.
- **No stop condition was hit.** Everything above is undocumented and was seen on Obsidian 1.15.1 only.
