# Repeating the isolated builder experiment

Read the [findings](findings.md) first. The [probe](probe.js) is the test instrument used in the experiment, formatted for reading. It needs a running Obsidian instance, its app and its plugin API. The mockup needs none of these.

Use a **disposable local vault with its own profile**, separate from personal vaults. The monitor temporarily wraps query methods and file operations, and the positive control deliberately changes a fixture. Use only one visible base. The probe looks for Alpha and reads the first visible quick filter pill. Do not copy its instrumentation, globals or inline styles into the shipping plugin.

## Prepare the fixture

Use Obsidian 1.15.1 and Quick Filters built from `881496b` for the original baseline. From the repository root, `npm ci` and `npm run build` produce the bundle. In the disposable vault, install and enable the three plugin files described in the [installation guide](../../../../README.md#installing). Keep local trash enabled. Create these four notes with the indicated text properties in frontmatter.

| Path | status | priority |
| --- | --- | --- |
| `Tasks/Alpha.md` | open | high |
| `Tasks/Beta.md` | open | low |
| `Tasks/Gamma.md` | done | high |
| `Tasks/Delta.md` | open | high |

Use this content for `Tasks.base`.

```yaml
filters:
  and:
    - file.inFolder("Tasks")
formulas:
  label: 'status + " task"'
quickFilters:
  - caption: High
    criteria: priority == "high"
views:
  - type: table
    name: Open
    filters:
      and:
        - status != "done"
    order:
      - file.name
      - status
      - priority
      - formula.label
    sort:
      - property: file.name
        direction: ASC
    quickFilters:
      - caption: High
        pinned: true
  - type: table
    name: All
```

Create `Embed.md` with a paragraph **Before**, a blank line, `![[Tasks.base]]`, a blank line and a paragraph **After**. Create `Inline.md` the same way, replacing the embed with a fenced `base` block containing the YAML above. Put the fences at the start of the line.

## Provide the test context

The recorded experiment supplied the Obsidian module through a temporary test plugin and called the probe in the renderer. The following manual equivalent needs only that module and the built-in developer console.

1. In the disposable vault create `.obsidian/plugins/probe/manifest.json` and `.obsidian/plugins/probe/main.js` with the following two blocks respectively. Restart the disposable instance and enable the fixture plugin. It makes the Obsidian API available to the probe.
2. Open a test surface and wait for **Open** to show Alpha, Beta and Delta. Turn on **High** here. Alpha and Delta should remain, in that order. Keep the switch on for the whole measurement.
3. In the developer console for this instance, verify `app.vault.adapter.basePath` points at the disposable vault and `probeApi.apiVersion` is the expected version. The probe expects the names `app` and `probeApi` in this context. Check that `window.run` is unused.
4. The file [probe.js](probe.js) contains a single anonymous async function expression. In a console snippet, put `window.startDraftProbe =` immediately before the file contents. Run that snippet once per page load. Evaluate `await window.startDraftProbe()` after the view has settled for each surface. This installs the monitor and exposes `window.run`. Use `window.run.stop()` before leaving the surface.

```json
{
  "id": "probe",
  "name": "Local test fixture",
  "version": "1.0.0",
  "minAppVersion": "1.15.1",
  "description": "Only for a disposable test vault.",
  "author": "Test"
}
```

```js
const ob = require('obsidian');
module.exports = class extends ob.Plugin {
    onload() {
        window.probeApi = ob;
    }
    onunload() {
        window.run?.stop();
        delete window.startDraftProbe;
        delete window.probeApi;
    }
};
```

## Run the three sessions

Record the content and modification times of the seven fixture files before starting. Keep the monitor running through the three sessions. Use the native controls in each modal and let it close before starting the next one.

1. `window.run.open(null)` starts blank. Open the property picker, check that the formula **label** is available, choose **priority**, use **is**, type **low**, move focus out of the field and choose **Capture draft**.
2. `window.run.open('priority == "high"')` starts with the current definition. Change the value to **low**. Check `window.run.active.read()` before clicking **Cancel**. The preview match is Beta, even though the original High pill stays on.
3. Open the nested expression below. Check `window.run.active.read()`, change only the first value to **low**, move focus out of the field, and choose **Capture draft**. The OR group including the formula must survive.

```js
window.run.open({
    and: ['priority == "high"', { or: ['status == "open"', 'formula.label == "open task"'] }]
});
```

After the normal deferred save delay (the experiment allowed 2.7 seconds), read `window.run.report()`. Compare file contents and modification times again. The recorded runner set `diskSame` from this independent comparison, excluding `.obsidian`. The in-app function alone does not set it.

- Expect `same`, `closed` and the independent disk comparison to be true. Expect no writes, errors, observed transient changes or result redraws. Sample counts vary. Hidden controllers can have null rows or switch values. Check the visible controller's rows and pressed state.
- Expect three records in `opened`. Only the first and third should have `captured`. Both should match just Beta, with valid criteria. Expect zero callbacks after close. A plain condition can return inside a single-item AND group.
- Save the report and call `window.run.stop()`. Repeat in a base tab, the embed in reading and live preview, and the inline block in both modes. Repeat the five runs in the emulated phone layout. The project [test configuration](../../../../wdio.conf.mts) describes the 390 × 844 emulation. The experiment used the desktop app's mobile mode with touch input. Real devices remain a separate test.

## Check the monitor and edge cases

Run these separately from the ten three-session measurements.

- In a desktop base tab, switch the existing condition to advanced mode. Try `priority == "low" && formula.label == "open task"` and capture it. Then try adding a blank second condition in simple mode. Compare the two visible rows with the single serialized rule. In a fresh draft, enter the incomplete formula `priority == `. Check the parser error before attempting evaluation. Cancel invalid drafts.
- Last, with a fresh monitor in a disposable base tab, edit the ordinary **Filter → This view** rule from **status is not done** to **status is not open**. The live view should show Gamma. Expect the query change, save and file mutation in [the positive control](positive-control.json). Stop the monitor and discard the test vault or restore the fixture before repeating.

The evidence describes the tested version. A failure to construct the native editor in another version is a compatibility finding. It does not justify borrowing the user's live editor.
