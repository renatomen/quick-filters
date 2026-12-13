# Isolating the native Bases filter builder

**13 December 2026 · Obsidian 1.15.1 · Windows · Quick Filters at 881496b**

**Feasible on the tested version.** A new instance of the native editor can render a single Conditions section inside a plugin modal. Obsidian supplied the controls for choosing properties and operators, editing values and handling groups. The live view provided context for suggestions and formulas. It remained independent of draft changes. No workbench view, scratch note or temporary base was needed.

[Decision record](../README.md) · [Reproduce the experiment](reproduce.md)

## What made this work

The regular Filter menu owns an editor with two sections and supplies a callback that calls the live query's `setFilters`. The editor and the code that writes the query can be separated. The [experimental probe](probe.js) used the following approach in a disposable vault.

1. Take the constructors from the current controller's `filterMenu.filterEditor` and `filterMenu.viewSection`. Leave those instances, their elements and their callbacks alone.
2. Create a new native section and editor. Supply one section, a scroll container, a sheet flag and a limited context providing the app and five lookup methods for view configuration, properties, types, evaluation and editor language support. This limits coupling and is not a security boundary.
3. Pass a fresh parsed copy of the criteria, or nothing for New. Call the new editor's `updateQuery` with a callback that stores serialized conditions in memory. Calling the menu's own `updateQuery` would wire up the normal write path.
4. Read the new section's `root.serialize()` on capture. Parse and evaluate that value against the original results before the plugin narrows them. Drop the draft on cancel, disconnect callbacks and remove the modal. This experiment never committed a captured draft to a base.

The probe also includes temporary instrumentation for observing normal saves. It was only used in the test vault. The instrumentation is unnecessary in production.

## Results

Each cell links to a log of three sessions. The first started blank, opened the native property picker, selected priority, entered low and captured the result. The second opened High, changed high to low and cancelled. The third edited and captured a nested AND/OR group referencing a base formula. Each started with a native view filter, a sort and an active High quick filter. Live preview is called source in the filenames.

| Location | Desktop | Emulated phone, 390 × 844 |
| --- | --- | --- |
| Base tab | [3 passed](desktop-Tasks-base.json) | [3 passed](mobile-Tasks-base.json) |
| Embedded base, reading | [3 passed](desktop-Embed-preview.json) | [3 passed](mobile-Embed-preview.json) |
| Embedded base, live preview | [3 passed](desktop-Embed-source.json) | [3 passed](mobile-Embed-source.json) |
| Inline base block, reading | [3 passed](desktop-Inline-preview.json) | [3 passed](mobile-Inline-preview.json) |
| Inline base block, live preview | [3 passed](desktop-Inline-source.json) | [3 passed](mobile-Inline-source.json) |

**The distinguishing test** was changing high to low while High was switched on. Alpha and Delta stayed on screen. The independent draft matched Beta, which the active quick filter excluded. This establishes that we can preview a replacement rule without first switching off the old one. The fixture had one active quick filter. A production preview must also respect other active filters when appropriate.

Across all 30 sessions there were zero observed calls to the monitored live query setters or saves, zero observed result redraws, and no detected changes to the live query, native filter sections, displayed rows or switch. Content files retained their bytes and modification times. Monitoring combined event hooks, DOM observation and sampling, with an additional 2.7 seconds after each set of three for deferred writes. App settings and workspace files under `.obsidian` were excluded from the disk comparison.

**Positive control.** In the disposable desktop vault, changing the native view filter from status is not done to status is not open changed the rows to Gamma. The same [monitor](positive-control.json) recorded setFilters, save, setQuery, a file write, a modify event and two redraws. The disk comparison failed as expected.

**Additional desktop checks.** [Advanced mode](desktop-advanced.json) accepted a compound expression that used the base formula and matched Beta. An invalid expression still serialized but the parser flagged it. A newly added unfinished condition disappeared from the serialized value, leaving the previous valid condition. A simple expression could also return as a one-item AND group.

## Design consequences

- Keep one Conditions section. View assignment belongs outside the builder. Mount fresh controls for every draft. The phone layout needs the correct sheet styling context as well as the mobile mode flag.
- Check unfinished rows, validation errors and the final focused input before saving. Preserve the existing definition when an untouched expression is merely normalized by the builder.
- Treat explicit Save as a separate operation. Check for stale definitions, persist only the intended quick filter changes and leave the native view criteria alone. Keep the draft if saving fails.
- Restrict the adapter to a version-checked capability. These are undocumented internals. If isolation fails, disable this editing path and preserve switching. Never fall back silently to editing the current view.
- Remaining checks include real Android and iOS keyboards and dismissal, lifecycle cleanup, concurrent edits, formula edge cases, and committing the captured criteria. These tests establish feasibility, not release readiness.

## Native controls in the test modal

The title, buttons and container were supplied by the test. The controls between them came from Obsidian.

![Desktop native filter editor](desktop-proof.png)

![Phone emulation with the native sheet layout](mobile-proof.png)
