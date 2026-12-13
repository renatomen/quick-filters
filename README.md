# Bases Quick Filters

Narrow any Bases view with named, reusable quick filters you switch on and off, without changing the base file.

A quick filter is a named condition, such as "Project" for `file.hasTag("project")`, that a base defines once. Each view of the base chooses which quick filters it offers. The pinned ones are toggles beside the view's toolbar; every one the view offers is in a list you can search by caption from the **Filters** field. Switch one on and the view shows only the notes that meet it. Switch on several and a note must meet all of them, as well as the base's and the view's own filters: quick filters only ever narrow. Groups, summaries, counts and limits apply to what is left. The search field shows how many are on, so you can see that a view is narrowed even when the toggle that does it is not in sight.

## Switching never changes your files

Switching a quick filter on or off writes nothing. The base file, and the note that holds or embeds the base, stay exactly as they were. Which quick filters are on is remembered on this device, for each view in each place it is shown, and comes back when you open that place again. It does not sync to your other devices.

Changing the quick filters themselves (saving, editing, renaming, pinning, deleting, adding to or removing from a view) does change the base, just as a change made with Bases' own controls does, and Bases saves it.

## Find a quick filter

Tap **Filters** or type in the field beside the pills. **This view** shows the filters available here. Choose **Entire base** to include other filters without losing the search text. **Add** offers one of them in this view, unpinned and off.

- Tap the card to inspect the query. It opens beside the results on a wide desktop and inside the card on a narrow screen or mobile device. The inspector lists the views using the filter. Choose **Edit** to change it or **Duplicate** to start a new filter from its conditions and description. Both work without adding the original to this view. Tap the card again to collapse it.
- Use **On** or **Off** to switch. Use the pin icon to keep or remove a shortcut. A filled pin means the shortcut stays visible here.
- With focus in search, use the arrow keys to move, Enter to switch, Ctrl+Enter (Cmd+Enter on Mac) to inspect and Shift+Enter for actions. Escape closes the list.

## Making quick filters in Obsidian

Choose **+ New** inside search to start a draft. The three dots inside search open the view actions. With the toolbar field focused, Enter opens search and Shift+Enter opens the actions directly.

- **New quick filter** opens a blank draft with Obsidian’s condition editor. Name it, add an optional description, choose the conditions and check the preview. By default **Create** pins it here, switched off. The view keeps its own filter. **Cancel** discards the draft. Finish or remove any unfinished conditions before creating.
- **Save filter as quick filter**: build a filter with Bases' own filter editor first. This asks for a caption and moves the view's filter into a new quick filter. If the view's filter requires all of several conditions, it asks whether to save the whole filter or one of them. The new quick filter is offered and pinned in this view and switched on there, so the view shows the same notes as before.
- **Add quick filter to this view**: offers a quick filter the base defines that this view doesn't offer yet.

Right-click a pill, press **Shift+F10** with the pill focused, or hold it on a touch screen. A normal click or tap still switches it. The same menu is available from **Actions for** in each row of the list.

- **Edit** opens a private draft in Obsidian’s condition editor. Describe when to use the filter, try changes and see up to six matching notes. Clearing the description restores the query summary on the card. The preview replaces the chosen filter and keeps the other active filters and the view’s own conditions. Counts use completed conditions before search and row limits. Cancel or close to discard.
- Choose **This view**, **All views** (the views that exist now) or **Selected** in a new draft or an edit. Under **Selected**, tick each view that should offer the filter. Clear every box to keep it in the base alone. The preview always uses the view you started in.
- **Save changes** updates the shared filter and its availability together. Views that keep the filter retain their pins and switches. Removing a view clears its pin and switch. Newly included views start unpinned and off. **Save as new** keeps the original and opens a separate draft with the current conditions and default availability. A new filter starts off and gets a pin only in the current view, if included.
- **Copy to view filter** immediately copies the quick filter's criteria into the view's filter so you can change them in Bases' filter editor. The view says "Editing" and the caption, with **Save over** to replace the quick filter with what the filter now holds (after you confirm), and **Discard copy** to take the copy out again.
- **Rename**: switches stay on under the new name on this device.
- **Pin** or **Unpin**: moves the quick filter between the toggles and the list.
- **Remove from this view**: other views keep offering it.
- **Delete**: asks first, then removes it from the base and from every view.

## Writing quick filters by hand

A base defines its quick filters in a top-level `quickFilters` list. Each view lists the ones it offers in its own `quickFilters` list, by caption, in the order it shows them:

```yaml
quickFilters:
  - caption: Project
    criteria: file.hasTag("project")
  - caption: Urgent and open
    description: High priority tasks that still need attention
    criteria:
      and:
        - priority == "high"
        - status != "done"
views:
  - type: table
    name: Everything
    quickFilters:
      - caption: Project
        pinned: true
      - caption: Urgent and open
```

- `caption` is the name shown on the toggle and in the list. Captions are unique within a base.
- `description` is optional plain text shared by all views that offer the filter. Search still matches the caption.
- `criteria` is written the way Bases writes a view's filter: one expression as text, or a group of conditions under `and`, `or` or `not`.
- `pinned: true` gives the quick filter a toggle in that view; without it, it is in the list only.
- An entry of `quickFilters` without a caption or criteria is ignored, and so is a view's entry naming a caption the base doesn't define.

The same YAML works in a base written in a note, inside its ` ```base ` block.

When the plugin saves a change, Bases writes the whole base in its own layout, as it does after a change made with its own controls: its order of keys, two-space indents, and no YAML comments.

## Where it works

- Base files opened in a tab.
- Bases embedded in a note (`![[Tasks.base]]`), in reading view and in live preview. A base embedded in a note keeps switches of its own there, apart from the base's tab and other notes (two embeds of one base in the same note share them), and offers the same actions as the base's tab.
- Bases written in a note in a ` ```base ` block, in reading view and in live preview. Each block keeps its own switches. A block is not served when its note is shown inside another note, on a canvas or in a hover preview.
- Bases' built-in views (table, cards, list, board) and view types that other plugins add to Bases.
- Desktop, phones and tablets. The plugin is not desktop-only. It has been tried on one real Android phone; iOS and tablets only under the desktop app's mobile emulation so far.

## Supported Obsidian version, and when Obsidian changes

Requires Obsidian 1.15.1 or later. This version was tested on Obsidian 1.15.1, the latest public release when it was made.

Obsidian's public API doesn't offer a way to narrow a Bases view without changing its file, so this plugin relies on undocumented parts of how Bases works. It checks each view as it is drawn. If an Obsidian release changes those parts, the plugin doesn't guess. The view shows all its notes as Bases makes them, its toggles are disabled, and you are told:

> Quick filters are unavailable: this view cannot be narrowed, so it is showing all its notes.

Obsidian also shows a notice once: "Quick filters are unavailable: a view cannot be narrowed, so it is showing all its notes." Saving a filter as a quick filter and editing are withheld in such a view. Your quick filters stay in the base, ready for an update of the plugin.

## Known limits

- **Switches are kept per device.** They don't sync, and a view opened on another device shows all its notes until you switch quick filters on there.
- **A base written in a note is known by its position.** Its switches are kept by the note and which of the note's base blocks it is. Insert, delete or reorder base blocks above it, and its switches can end up on another block.
- **A view renamed with Bases' own controls** keeps its quick filters and toggles. The switches that were on in it stay remembered under its old name on this device, so it starts with none on.
- **An outside write lost to an embed's save.** Bases saves a change made in an embedded base about a second later. If another program or a sync service writes the base file within that second, Bases writes over it. The same holds for any change you make in an embed with Bases' own controls.
- **Deleting a quick filter after Copy to view filter** leaves its copy in the view's filter as ordinary filter conditions.
- **Not yet checked by hand** with a screen reader, on macOS's system menus, on an iPhone or iPad, or on a real tablet.

## Installing

Until the plugin is in the community directory, copy `main.js`, `manifest.json` and `styles.css` from a release into `.obsidian/plugins/quick-filters/` in your vault, then turn on **Bases Quick Filters** under **Settings → Community plugins**.

## Development

```sh
npm ci
npm run build            # type-check and bundle main.js
npm run lint             # ESLint with the Obsidian directory rules, and the type checks
npm run test:unit        # Vitest
npm run test:acceptance  # builds, then runs the WebdriverIO specifications in Obsidian
```

`npm install` also points git at the hooks in `.githooks/`: every commit has the configured identity as its only author, and no commit message or file names an AI tool as an author or co-author. The acceptance suite downloads Obsidian into `.obsidian-cache/` on its first run. Releases are made by pushing a tag equal to the version in `manifest.json` (no `v` in front); `.github/workflows/release.yml` builds the plugin and attaches the three files to a draft release.

## License

MIT. See [LICENSE](LICENSE).
