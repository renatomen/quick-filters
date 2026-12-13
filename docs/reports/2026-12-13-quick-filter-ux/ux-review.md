# A quick filter should be something you can open

**Bases Quick Filters · UX review · 13 December 2026**

The best test of this redesign is whether you can delete your workbench view and never miss it. Start in the middle of a task list, make a filter, try a few conditions, and change your mind. The same rows should still be there, in the same order, at the same scroll position. There should be nothing to clean up.

## Where the current design breaks down

**Creation has a hidden prerequisite.** The person looking for “New quick filter” needs to know how to edit the view first. On a phone that means starting in Display, finding Filter, selecting This view, and then leaving those controls to look for the plugin's actions. The view changes before the person has even named the filter. Building a spare view is a rational response.

**Edit is a write operation before the first keystroke.** The current Edit action puts a copy into the view and asks Bases to save it. Discard needs a second successful change. That makes the person responsible for the difference between a copy, the original rule and the view's original filter. Moving the same sequence behind a nicer menu would preserve the main problem.

**The list hides reusable work.** A search can fail because the current view doesn't offer a filter that exists in the base. Finding it requires knowing about a separate Add action. That encourages duplicate definitions and makes later changes harder to predict.

Keep the existing strengths. Switching is local, active pills stay visible even when unpinned, the count reveals hidden narrowing, and the filled and outlined states work without tick marks.

## Two things on the view

**A searchable Quick filters field.** Tap the text area to type immediately. Tap the chevron to browse without summoning a phone keyboard. Put **New** beside the list heading, even when there are no filters. When a search finds nothing, offer to create a filter with those words already filled in. A new user can discover creation in the same place as retrieval.

**Pills.** Tap to narrow or widen. Right-click or long-press for Edit, Pin or Unpin, Choose views, and Duplicate. The same actions must be reachable through a card. Keep Clear beside active pills and limit it to quick filters. Unpinning an active filter leaves its pill visible until it's off. Explain that once in the confirmation and offer Undo.

On a crowded phone, keep the field on its own line. Reserve space for active pills before inactive shortcuts. Test overflow with long captions and many pins. If rows start to consume the view, show an overflow count that opens the same list with the hidden active items first.

## Give each gesture one consequence

| User action | What changes | What stays put |
| --- | --- | --- |
| Tap the card body | Its details open or fold | Results, pins and availability |
| Switch or tap a pill | Results here, on this device | Every file and every other view |
| Pin | A shortcut in this view | Results and other views' pins |
| Add | This view offers the existing filter | Other views and current results |
| Change available views | Which views offer it | The shared query and switches in retained views |
| Edit and save | One shared definition | The view's own filter, sort and layout |
| Duplicate | A separate draft | The original and every place using it |

Use **Available in** for configuration and **On** for filtering. “Enable everywhere” leaves those meanings dangerously close. Someone assigning one rule to four views should be able to predict what happens to the rows in the other three.

Default the list to **Entire base**, with a **This view** option. In a large base, rank current-view matches first, keep a stable order while people toggle multiple items, and search names, descriptions and query terms. A card outside this view offers **Add** in place of the controls it cannot yet use. Describe the rule automatically when no description is supplied. Don't require users to maintain two versions of a query in prose.

## One editor for creation and maintenance

1. **Start from New, Edit or Duplicate.** New starts with an empty condition. Offer **Copy from view** when there is a rule worth reusing. Explain when the original will keep restricting results. Keep any future action that removes a view rule separate and explicitly named.
2. **Let the person experiment.** Show a count and a few matching note names as the conditions change. Start with the current view plus the other active quick filters. When editing an active filter, replace its old rule in the preview. Applying both would make it impossible to preview a broader rule.
3. **Explain zero.** With Today on, Tomorrow may match zero here and four across the base. Let the person compare both without switching anything off. Show the preview context by name. Distinguish invalid criteria from no matches and avoid promising exact counts if results are limited or sampled.
4. **Choose availability.** Default to This view. Offer All 4 views or Selected with checkboxes. All means the views that exist at save time in this proposal. Pin only in the current view by default. Creating starts off, so the list behind the editor stays still. A separate choice to switch on after saving is worth testing if people consistently reach for it.
5. **Make the impact visible before saving.** Name the affected views, use a button such as **Save for 3 views**, and offer **Save as a new filter** for a personal variation. Warn about active results changing and any removed views losing their pins or switches. Keep remove and delete distinct. Delete names the whole base and requires confirmation.
6. **Return to the same place.** Restore search, list position, focus and the selected card. Cancel discards an untouched draft immediately. Ask about unsaved work only when needed. If another editor changed this filter, preserve the draft and offer to compare or save a copy.

## Responsive layout and accessibility

The reference interaction the owner pointed to uses a resizable details pane that collapses to a rail, folded sections with counts, labels above fields and actions beside section headings. Reuse that hierarchy. The list needs less machinery than a full task editor.

- **Wide pane** — Keep the list steady and show the selected query and preview alongside it. Allow the inspector to collapse. Reserve a draggable divider for a larger editor if testing shows people need it.
- **Narrow pane or phone** — Expand one card in place so its name and switch remain the anchor. Use a taller sheet for typing, with the preview count directly under conditions and Save within reach above the keyboard. A narrow desktop split should behave like a phone.
- **Input and access** — Use approximately 44 px touch targets, visible focus, full text for reasons an action is unavailable, and an accessible name and state for each switch and pin. Escape or Back closes the innermost layer first. The chevron, switch position and filled pill each carry meaning beyond colour.

## What the native editor must support

The [native editor experiment](native-builder/findings.md) answered the first feasibility question. A fresh editor can use native property suggestions and formulas while keeping the draft separate. It needs the current controller for context. No temporary view or file is needed on the tested version.

Avoid writing a hidden view or temporary note into a vault. A sync, crash or interrupted save could leave that object behind. If an update breaks isolation, keep existing filters usable and explain why editing is unavailable.

Before shipping, repeat the exercise in a throwaway vault with a base tab, an embed and an inline block. Exercise typing, cancellation, app interruption, a concurrent change and a failed save. Check for transient writes as well as final content. Verify that the editor preserves complex criteria and that only an explicit save changes filter definitions or view references. Repeat with a real phone keyboard.

## Five tasks for a first usability session

Give the goal without pointing to controls. Observe the first tap and ask what will change before the person commits.

1. “Keep Today on. Find out which tasks Tomorrow would match across the base.” Watch for accidental switching.
2. “Make a filter for high-priority studio work. Offer it in Open tasks and Studio. Keep today's list as it is.” Watch for a trip to the native view editor.
3. “Try a broader rule and then abandon the change.” Check that they trust Cancel and don't go looking for cleanup.
4. “Make your own variation of a filter three views use.” Watch for accidental edits to the shared definition.
5. “On your phone, remove a shortcut but keep the results filtered. Then show all the original results again.” Watch for confusion between unpin, switch off and delete.

The first decision is whether a card tap naturally means inspect. If people tap the name expecting the results to change, test a larger switching target with a separately labelled Details control. Keep the underlying draft and scope rules the same.

### Evidence and limits

This review draws on the owner's workflow and the implementation at `881496b`. The [mockup](mockup.html) uses sample data and a small simulated condition editor. The native editor was tested separately. Real device ergonomics and usability with people remain unverified. See the [decision record](README.md) for the scope of approval.
