import { Notice, type App, type TFile } from 'obsidian';
import type { ViewState } from '../bases/capability';
import type { ViewHandle } from '../bases/locator';
import type { OfferedQuickFilter } from '../definitions/model';
import type { SwitchStore } from '../state/switch-store';
import type { Editing } from '../ui/editing';
import type { ViewAction } from '../ui/menu';
import { settle, type BaseToChange } from './change';
import { discardCopy, EDIT, editByCopy } from './edit';
import { Edits } from './edits';
import { ADD_TO_VIEW, addQuickFilterToView, DELETE, deleteQuickFilter, PIN, pinQuickFilter, REMOVE_FROM_VIEW, removeQuickFilterFromView, RENAME, renameQuickFilter, UNPIN, whyNothingToAdd } from './manage';
import { NOT_WHILE_UNAVAILABLE, SAVE_FILTER, saveFilterAsQuickFilter, whyNothingToSave } from './save-as-quick-filter';

/** What the authoring actions work with, of the rest of the plugin. */
export interface Surroundings {
	app: App;
	/** Which quick filters are switched on, on this device. */
	switches: SwitchStore;
	/** The views that are live right now. */
	liveViews(): ViewHandle[];
	/** Hands a view out again: its toggles, its list and what it says are drawn anew from what its place holds of its base. */
	handOut(view: ViewHandle): void;
}

/** Why the file of a base is not changed from an embed of it, where an action that would is offered all the same. */
export const NOT_FROM_AN_EMBED = 'Open the base in a tab of its own to change its quick filters.';

/** A view of a base as it was handed out: what the actions offered in it are about. */
export interface Offering {
	view: ViewHandle;
	baseFile: TFile;
	viewName: string;
	/** How the view stands with narrowing right now. */
	standing: () => ViewState;
}

/**
 * The authoring actions: what a user can do, from a view, that changes the file of its base. Each
 * action has the file written once, through the one writer, and then, in the same turn, keeps what
 * this device remembers in step. Every live place of the base then reads the file anew, a moment
 * later, and the locator hands its views out again from what it holds. An action does not hand them
 * out itself: right after the write a place still holds the base as it was, and a hand-out from it
 * would forget the switch of a quick filter the action has just saved or renamed.
 */
export class Authoring {
	/** The quick filters that are being edited, by base and view. Kept for as long as the plugin runs, and nowhere else. */
	private readonly edits = new Edits();

	constructor(private readonly around: Surroundings) {}

	/** A file of the vault was renamed or moved: what is remembered of a base goes with it. */
	moved(from: string, to: string): void {
		this.edits.moved(from, to);
	}

	/** A file of the vault was deleted: what is remembered of a base goes with it. */
	deleted(path: string): void {
		this.edits.deleted(path);
	}

	/** What can be done about the quick filters of a view as a whole, for the menu beside the control of its list. */
	actionsOfView(offering: Offering): ViewAction[] {
		const { baseFile, viewName } = offering;
		return this.fromHere(offering, [
			{
				title: SAVE_FILTER,
				icon: 'filter',
				// A filter saved where quick filters cannot narrow would stop narrowing the view at all.
				withheld: async () => {
					if (offering.standing() === 'unavailable') {
						return NOT_WHILE_UNAVAILABLE;
					}
					// While Bases holds a change it has not written, the file does not say what the view has to save: saving waits for it, and says then.
					return this.unsavedIn(baseFile) ? null : whyNothingToSave(this.around.app, baseFile, viewName);
				},
				take: () => void this.saveFilter(offering),
			},
			{
				title: ADD_TO_VIEW,
				icon: 'list-plus',
				// While Bases holds a change it has not written, the file does not say what the view offers: adding waits for it, and says then.
				withheld: () => (this.unsavedIn(baseFile) ? Promise.resolve(null) : whyNothingToAdd(this.around.app, baseFile, viewName)),
				take: () => void this.addToView(offering),
			},
		]);
	}

	/** What can be done about one quick filter a view offers, for the menu in its row of the list. */
	actionsOfQuickFilter(offering: Offering, { caption, pinned }: OfferedQuickFilter): ViewAction[] {
		return this.fromHere(offering, [
			{
				title: EDIT,
				icon: 'pencil',
				withheld: () => Promise.resolve(this.whyNotEdit(offering)),
				take: () => void this.edit(offering, caption),
			},
			{ title: RENAME, icon: 'text-cursor-input', take: () => void this.rename(offering, caption) },
			// One of the two, as fits: a pinned quick filter can be unpinned, and one that is not can be pinned.
			pinned
				? { title: UNPIN, icon: 'pin-off', take: () => void this.pin(offering, caption, false) }
				: { title: PIN, icon: 'pin', take: () => void this.pin(offering, caption, true) },
			{ title: REMOVE_FROM_VIEW, icon: 'list-minus', take: () => void this.removeFromView(offering, caption) },
			{ title: DELETE, icon: 'trash-2', warning: true, take: () => void this.delete(offering, caption) },
		]);
	}

	/**
	 * The actions as they are offered in a view: each one withheld, with why, where the view cannot
	 * tell whether Bases holds a change it has not written to the file yet. An action waits for such a
	 * change to be written before it writes; one that wrote meanwhile would be written over by Bases.
	 */
	private fromHere({ view }: Offering, actions: ViewAction[]): ViewAction[] {
		return view.tellsUnsavedChange ? actions : actions.map((action) => ({ ...action, withheld: () => Promise.resolve(NOT_FROM_AN_EMBED) }));
	}

	/** Why no quick filter can be edited in a view right now, in words; nothing when one can. */
	private whyNotEdit({ baseFile, viewName, standing }: Offering): string | null {
		// A copy in the filter of a view that cannot be narrowed could not be saved from there: saving is withheld in such a view.
		if (standing() === 'unavailable') {
			return NOT_WHILE_UNAVAILABLE;
		}
		// One copy at a time in the filter of a view: which condition is the copy is remembered for one.
		const edit = this.edits.of(baseFile.path, viewName);
		return edit ? `"${edit.caption}" is already being edited in this view.` : null;
	}

	/**
	 * The quick filter that is being edited in a view of a base, by its caption, with what can be
	 * done about it from where the view says so; nothing when none is being edited there.
	 */
	editingIn(offering: Offering): Editing | null {
		// Where the actions are withheld, so is what ends an edit: both write the file of the base.
		if (!offering.view.tellsUnsavedChange) {
			return null;
		}
		const edit = this.edits.of(offering.baseFile.path, offering.viewName);
		return edit ? { caption: edit.caption, actions: { saveOver: () => void this.saveFilter(offering, true), discard: () => void this.discard(offering) } } : null;
	}

	/**
	 * Saves the filter a view has of its own as a quick filter, and switches that quick filter on
	 * in the view, in its place, on this device: the view goes on showing the notes it showed.
	 *
	 * The order matters. A switch for a quick filter that the base does not offer is dropped at a
	 * hand-out. So the quick filter is switched on once the file is written, in the same turn, before
	 * any place of the base has read it anew and handed its views out again.
	 *
	 * With `overEdited`, what is saved is offered to go over the quick filter that is being edited
	 * in the view. Either way, an edit whose copy has left the view with what was saved is over.
	 */
	private async saveFilter({ view, baseFile, viewName, standing }: Offering, overEdited = false): Promise<void> {
		const edit = overEdited ? this.edits.of(baseFile.path, viewName) : undefined;
		if (overEdited && !edit) {
			return;
		}
		// The menu of a view withholds saving where quick filters are unavailable; the button that saves over says so when it is pressed.
		if (standing() === 'unavailable') {
			new Notice('Nothing was saved: quick filters are unavailable in this view.');
			return;
		}
		const saved = await saveFilterAsQuickFilter(this.toChange(baseFile), viewName, edit);
		if (saved === null) {
			return;
		}
		this.edits.saved(baseFile.path, viewName, saved.condition);
		// The place is asked for now: a base renamed in the meantime is known by its new path.
		const place = view.place;
		if (place && view.baseFile === baseFile && view.viewName === viewName) {
			this.around.switches.switchOn(place, viewName, saved.caption);
		}
	}

	/**
	 * Starts editing a quick filter in a view: a copy of its criteria goes into the filter of the
	 * view, in the file of the base, and the edit is remembered here, in memory, until it ends.
	 */
	private async edit(offering: Offering, caption: string): Promise<void> {
		const { baseFile, viewName } = offering;
		// Asked again: the menu may have been open for a while.
		if (this.whyNotEdit(offering) !== null) {
			return;
		}
		const edit = await editByCopy(this.toChange(baseFile), viewName, caption);
		if (edit === null) {
			return;
		}
		// By the path the base has now: it may have been renamed while its file was written.
		this.edits.begin(baseFile.path, viewName, edit);
	}

	/**
	 * Ends the edit in a view by taking the copy out of the filter of the view; the quick filter
	 * stays as it is. An edit whose copy cannot be told any more is over as well, with nothing
	 * written, and why is said.
	 */
	private async discard({ baseFile, viewName }: Offering): Promise<void> {
		const edit = this.edits.of(baseFile.path, viewName);
		if (!edit || !(await discardCopy(this.toChange(baseFile), viewName, edit))) {
			return;
		}
		this.edits.end(baseFile.path, viewName);
		// The copy may have been gone already, and nothing written: no place reads the file anew then. Handed
		// out from what they hold, the views draw no edit, and no switch is changed here to be forgotten.
		this.handOutViewsOf(baseFile);
	}

	/**
	 * Renames a quick filter of the base of a view, and keeps it switched on under its new caption
	 * wherever it was on, on this device.
	 *
	 * The order matters, as it does for saving. A switch for a caption the base does not offer is
	 * dropped at a hand-out. So the switches follow the caption once the file is written, in the same
	 * turn, before any place of the base has read it anew and handed its views out again.
	 */
	private async rename({ baseFile }: Offering, caption: string): Promise<void> {
		const renamed = await renameQuickFilter(this.toChange(baseFile), caption);
		if (renamed === null) {
			return;
		}
		// By the path the base has now: it may have been renamed while its file was written.
		this.around.switches.renamed(baseFile.path, renamed.from, renamed.to);
		// A copy of it that is being edited is saved over it under its new caption.
		this.edits.renamed(baseFile.path, renamed.from, renamed.to);
	}

	/**
	 * Deletes a quick filter of the base of a view, after asking: the base no longer defines it, and
	 * no view offers it. Its switches on this device are forgotten wherever the base is shown, and
	 * once each place of the base has read the file anew its views are handed out again: a view that
	 * had it on shows what it shows without it.
	 *
	 * A hand-out forgets the switch of a quick filter its view no longer offers, but only in the
	 * views that are handed out. The switches are forgotten here too, so that a view not on screen
	 * now does not have on a quick filter that the base defines again later with the same caption.
	 *
	 * An edit of it in progress, in whichever view of the base, is over: there is nothing left to
	 * save its copy over. The copy stays in the filter of its view, as a filter like any other.
	 */
	private async delete({ baseFile }: Offering, caption: string): Promise<void> {
		const deleted = await deleteQuickFilter(this.toChange(baseFile), caption);
		if (deleted === null) {
			return;
		}
		// By the path the base has now: it may have been renamed while its file was written.
		this.around.switches.forgotten(baseFile.path, deleted);
		this.edits.forgotten(baseFile.path, deleted);
	}

	/**
	 * Has a view of a base offer one more of the quick filters its base defines, not pinned. Once its
	 * place has read the file anew, the view lists it, switched off.
	 */
	private async addToView({ baseFile, viewName }: Offering): Promise<void> {
		await addQuickFilterToView(this.toChange(baseFile), viewName);
	}

	/**
	 * Has a view of a base pin a quick filter it offers, or no longer pin it. Once its place has read
	 * the file anew, the view draws a toggle for it, or none while it is off. Nothing is switched: the
	 * switches of the view go on as they were.
	 */
	private async pin({ baseFile, viewName }: Offering, caption: string, pinned: boolean): Promise<void> {
		await pinQuickFilter(this.toChange(baseFile), viewName, caption, pinned);
	}

	/**
	 * Has a view of a base stop offering a quick filter. Its switch is forgotten in that view of every
	 * place that shows the base, shown right now or not, so that it is not on again when the view
	 * offers the quick filter once more. Once each place of the base has read the file anew its views
	 * are handed out again, and the other views go on as they were.
	 */
	private async removeFromView({ baseFile, viewName }: Offering, caption: string): Promise<void> {
		if (await removeQuickFilterFromView(this.toChange(baseFile), viewName, caption)) {
			this.around.switches.removedFromView(baseFile.path, viewName, caption);
		}
	}

	/** The file of a base, as an action gets at it: read and written once Bases has written what it holds of the base. */
	private toChange(file: TFile): BaseToChange {
		return {
			app: this.around.app,
			file,
			settled: () => settle(() => this.unsavedIn(file)),
		};
	}

	/** Whether Bases holds, in any live view of a base, a change of the base that it has not written to the file yet. */
	private unsavedIn(baseFile: TFile): boolean {
		return this.around.liveViews().some((live) => live.baseFile === baseFile && live.holdsUnsavedChange());
	}

	/** Hands every live view of a base out again: its toggles, its list and what it says are drawn anew. */
	private handOutViewsOf(baseFile: TFile): void {
		for (const live of this.around.liveViews()) {
			if (live.baseFile === baseFile) {
				this.around.handOut(live);
			}
		}
	}
}
