import { Notice, type App } from 'obsidian';
import type { ViewState } from '../bases/capability';
import type { BaseInMemory, ShownBase, ViewHandle } from '../bases/locator';
import type { OfferedQuickFilter } from '../definitions/model';
import { captionOfAnother, viewNames, viewsOffering } from '../definitions/changes';
import { readDefinitions, readOffered } from '../definitions/reader';
import { Preview } from '../ui/preview';
import type { SwitchStore } from '../state/switch-store';
import type { Inspection } from '../ui/card';
import type { Editing } from '../ui/editing';
import type { ViewAction } from '../ui/menu';
import type { BaseToChange } from './change';
import { createQuickFilter, reviseQuickFilter } from './create';
import { COPY_TO_VIEW, discardCopy, editByCopy } from './edit';
import { Edits } from './edits';
import { ADD_TO_VIEW, addQuickFilterToView, DELETE, deleteQuickFilter, PIN, pinQuickFilter, REMOVE_FROM_VIEW, removeQuickFilterFromView, RENAME, renameQuickFilter, UNPIN, whyNothingToAdd } from './manage';
import { NOT_WHILE_UNAVAILABLE, SAVE_FILTER, saveFilterAsQuickFilter, whyNothingToSave } from './save-as-quick-filter';

/** What the authoring actions work with, of the rest of the plugin. */
export interface Surroundings {
	app: App;
	/** Which quick filters are switched on, on this device. */
	switches: SwitchStore;
	/** A base, as Bases holds it in memory in every live place that shows it. */
	baseInMemory(base: ShownBase): BaseInMemory;
}

/** A view of a base as it was handed out: what the actions offered in it are about. */
export interface Offering {
	view: ViewHandle;
	/** The base the view showed: a base file, or a base written in a note. */
	base: ShownBase;
	viewName: string;
	/** How the view stands with narrowing right now. */
	standing: () => ViewState;
}

/**
 * Preview uses a disposable draft. An action that commits a change instead
 * changes the base Bases holds in memory, in every live place that shows it, has Bases save it and
 * reads the file back (KTD8); then, in the turn the base answers, it keeps what this device
 * remembers in step. The locator holds back every hand-out of the views of those places meanwhile,
 * and hands them out once after that turn, from the base with the change: so a hand-out never
 * forgets the switch of a quick filter the action has just saved or renamed. An action does not
 * hand views out itself.
 */
export class Authoring {
	/** The quick filters that are being edited, by base and view. Kept for as long as the plugin runs, and nowhere else. */
	private readonly edits = new Edits();
	private preview: Preview | null = null;

	closePreview(): void {
		this.preview?.close();
	}

	constructor(private readonly around: Surroundings) {}

	/** A file of the vault was renamed or moved: what is remembered of a base goes with it. */
	moved(from: string, to: string): void {
		this.edits.moved(from, to);
	}

	/** A file of the vault was deleted: what is remembered of a base goes with it. */
	deleted(path: string): void {
		this.edits.deleted(path);
	}

	/** What can be done about the quick filters of a view as a whole, for the menu in search. */
	actionsOfView(offering: Offering): ViewAction[] {
		const { base, viewName } = offering;
		return [
			{
				kind: 'create', title: 'New quick filter',
				icon: 'plus',
				withheld: () => Promise.resolve(this.whyNotEdit(offering)),
				take: () => this.openDraft(offering),
			},
			{
				title: SAVE_FILTER,
				icon: 'filter',
				// A filter saved where quick filters cannot narrow would stop narrowing the view at all.
				withheld: () => Promise.resolve(offering.standing() === 'unavailable' ? NOT_WHILE_UNAVAILABLE : whyNothingToSave(this.toChange(base), viewName)),
				take: () => void this.saveFilter(offering),
			},
			{
				title: ADD_TO_VIEW,
				icon: 'list-plus',
				withheld: () => Promise.resolve(whyNothingToAdd(this.toChange(base), viewName)),
				take: () => void this.addToView(offering),
			},
		];
	}

	/** What can be done about one quick filter a view offers, for the menu in its row of the list. */
	actionsOfQuickFilter(offering: Offering, { caption, pinned }: OfferedQuickFilter): ViewAction[] {
		return [
			{
				title: 'Edit',
				icon: 'pencil',
				withheld: () => Promise.resolve(this.whyNotEdit(offering)),
				take: () => this.openDraft(offering, caption),
			},
			{
				title: COPY_TO_VIEW,
				icon: 'copy-plus',
				withheld: () => Promise.resolve(this.whyNotEdit(offering)),
				take: () => void this.copyToViewFilter(offering, caption),
			},
			{ title: RENAME, icon: 'text-cursor-input', take: () => void this.rename(offering, caption) },
			// One of the two, as fits: a pinned quick filter can be unpinned, and one that is not can be pinned.
			pinned
				? { title: UNPIN, icon: 'pin-off', take: () => void this.pin(offering, caption, false) }
				: { title: PIN, icon: 'pin', take: () => void this.pin(offering, caption, true) },
			{ kind: 'remove', title: REMOVE_FROM_VIEW, icon: 'list-minus', take: () => this.removeFromView(offering, caption) },
			{ title: DELETE, icon: 'trash-2', warning: true, take: () => void this.delete(offering, caption) },
		];
	}

	inspect(offering: Offering | null, caption: string): Inspection {
		return {
			views: offering ? viewsOffering(offering.view.baseInMemory(), caption) : [],
			unavailable: offering ? this.whyNotEdit(offering) : NOT_WHILE_UNAVAILABLE,
			open: (mode) => {
				if (offering) this.openDraft(offering, caption, mode);
			},
		};
	}

	private openDraft(offering: Offering, caption?: string, inspection?: 'edit' | 'duplicate'): void {
		const { view, viewName, base } = offering;
		const place = view.place;
		const source = view.baseInMemory();
		if (!this.unambiguous(source, caption)) return;
		const offered = readOffered(source, viewName);
		const chosen = (inspection ? readDefinitions(source) : offered).find((item) => item.caption === caption);
		const all = viewNames(source);
		const current = () => view.base?.key === base.key && view.viewName === viewName && !this.whyNotEdit(offering);
		if (!place || !all.includes(viewName) || (caption !== undefined && !chosen) || !current()) {
			new Notice('This view changed. Open the quick filter again.');
			return;
		}

		const active = this.around.switches.switchedOn(place, viewName);
		const duplicate = inspection === 'duplicate';
		const others = offered.filter((item) => (duplicate || item.caption !== caption) && active.includes(item.caption)).map((item) => item.criteria);
		const invalid = others.length ? view.whyInvalid(others) : [];
		const seed = chosen && structuredClone(chosen);
		const original = duplicate ? undefined : seed;
		const views = original ? viewsOffering(source, original.caption) : [];
		const stale = 'The view changed. Reopen the draft.';
		this.closePreview();
		this.preview = new Preview(this.around.app, {
			view, all,
			copy: duplicate ? seed : undefined,
			others: others.filter((_, index) => !invalid[index]),
			edit: original && {
				original, views, active: active.includes(original.caption),
				save: async (details) => {
					if (!current()) return stale;
					const problem = await reviseQuickFilter(this.toChange(base), original, views, details);
					if (!problem) this.around.switches.reassigned(base.key, original.caption, views, details.availability.selected);
					return problem;
				},
			},
			create: async (name, details) => {
				if (!current()) return stale;
				const problem = await createQuickFilter(this.toChange(base), viewName, name, details);
				// Closed embeds can still remember a filter removed outside this plugin.
				if (!problem) this.around.switches.forgotten(base.key, name);
				return problem;
			},
			closed: () => { this.preview = null; },
		});
		this.preview.open();
	}

	/** Why no quick filter can be edited in a view right now, in words; nothing when one can. */
	private whyNotEdit({ base, viewName, standing }: Offering): string | null {
		// A copy in the filter of a view that cannot be narrowed could not be saved from there: saving is withheld in such a view.
		if (standing() === 'unavailable') {
			return NOT_WHILE_UNAVAILABLE;
		}
		// One copy at a time in the filter of a view: which condition is the copy is remembered for one.
		const edit = this.edits.of(base.key, viewName);
		return edit ? `"${edit.caption}" is already being edited in this view.` : null;
	}

	/**
	 * The quick filter that is being edited in a view of a base, by its caption, with what can be
	 * done about it from where the view says so; nothing when none is being edited there.
	 */
	editingIn(offering: Offering): Editing | null {
		const edit = this.edits.of(offering.base.key, offering.viewName);
		return edit ? { caption: edit.caption, actions: { saveOver: () => void this.saveFilter(offering, true), discard: () => void this.discard(offering) } } : null;
	}

	/**
	 * Saves the filter a view has of its own as a quick filter, and switches that quick filter on
	 * in the view, in its place, on this device: the view goes on showing the notes it showed.
	 *
	 * The order matters. The base in memory offers the quick filter at once, and the views of the base
	 * are handed out once the change is settled, a moment after Bases saved it. So the quick filter is
	 * switched on in the same turn as the answer, before that hand-out; on no answer, nothing is.
	 *
	 * With `overEdited`, what is saved is offered to go over the quick filter that is being edited
	 * in the view. Either way, an edit whose copy has left the view with what was saved is over.
	 */
	private async saveFilter({ view, base, viewName, standing }: Offering, overEdited = false): Promise<void> {
		const edit = overEdited ? this.edits.of(base.key, viewName) : undefined;
		if (overEdited && !edit) {
			return;
		}
		// The menu of a view withholds saving where quick filters are unavailable; the button that saves over says so when it is pressed.
		if (standing() === 'unavailable') {
			new Notice('Nothing was saved: quick filters are unavailable in this view.');
			return;
		}
		const saved = await saveFilterAsQuickFilter(this.toChange(base), viewName, edit);
		if (saved === null) {
			return;
		}
		this.edits.saved(base.key, viewName, saved.condition);
		// The place is asked for now: a base renamed in the meantime is known by its new path.
		const place = view.place;
		if (place && view.base?.key === base.key && view.viewName === viewName) {
			this.around.switches.switchOn(place, viewName, saved.caption);
		}
	}

	/**
	 * Starts editing a quick filter in a view: a copy of its criteria goes into the filter of the
	 * view, in the base, and the edit is remembered here, in memory, until it ends. It is remembered
	 * in the turn the base answers, before the views of the base are handed out with the copy.
	 */
	private async copyToViewFilter(offering: Offering, caption: string): Promise<void> {
		const { base, viewName } = offering;
		// Asked again: the menu may have been open for a while.
		if (this.whyNotEdit(offering) !== null) {
			return;
		}
		const edit = await editByCopy(this.toChange(base), viewName, caption);
		if (edit === null) {
			return;
		}
		// By the path the base has now: it may have been renamed while its file was written.
		this.edits.begin(base.key, viewName, edit);
	}

	/**
	 * Ends the edit in a view by taking the copy out of the filter of the view; the quick filter
	 * stays as it is. An edit whose copy cannot be told any more is over as well, with nothing
	 * changed, and why is said. The views of the base are handed out once the base has answered,
	 * whether or not it was changed, and draw no edit then.
	 */
	private async discard({ base, viewName }: Offering): Promise<void> {
		const edit = this.edits.of(base.key, viewName);
		if (!edit || !(await discardCopy(this.toChange(base), viewName, edit))) {
			return;
		}
		this.edits.end(base.key, viewName);
	}

	/**
	 * Renames a quick filter of the base of a view, and keeps it switched on under its new caption
	 * wherever it was on, on this device.
	 *
	 * The order matters, as it does for saving. A switch for a caption the base does not offer is
	 * dropped at a hand-out. So the switches follow the caption in the turn the base answers, before
	 * its views are handed out with the new caption.
	 */
	private async rename({ base }: Offering, caption: string): Promise<void> {
		const renamed = await renameQuickFilter(this.toChange(base), caption);
		if (renamed === null) {
			return;
		}
		// By the path the base has now: it may have been renamed while the change was saved.
		this.around.switches.renamed(base.key, renamed.from, renamed.to);
		// A copy of it that is being edited is saved over it under its new caption.
		this.edits.renamed(base.key, renamed.from, renamed.to);
	}

	/**
	 * Deletes a quick filter of the base of a view, after asking: the base no longer defines it, and
	 * no view offers it. Its switches on this device are forgotten wherever the base is shown, and
	 * once the base has answered its views are handed out again: a view that had it on shows what it
	 * shows without it.
	 *
	 * A hand-out forgets the switch of a quick filter its view no longer offers, but only in the
	 * views that are handed out. The switches are forgotten here too, so that a view not on screen
	 * now does not have on a quick filter that the base defines again later with the same caption.
	 *
	 * An edit of it in progress, in whichever view of the base, is over: there is nothing left to
	 * save its copy over. The copy stays in the filter of its view, as a filter like any other.
	 */
	private async delete({ base }: Offering, caption: string): Promise<void> {
		const deleted = await deleteQuickFilter(this.toChange(base), caption);
		if (deleted === null) {
			return;
		}
		// By the path the base has now: it may have been renamed while the change was saved.
		this.around.switches.forgotten(base.key, deleted);
		this.edits.forgotten(base.key, deleted);
	}

	/**
	 * Has a view of a base offer one more of the quick filters its base defines, not pinned. Once the
	 * base has answered, the view lists it, switched off.
	 */
	async addToView(offering: Offering, selected?: string): Promise<boolean> {
		if (!this.stillShowing(offering, selected)) return false;
		const { base, viewName } = offering;
		const caption = await addQuickFilterToView(this.toChange(base), viewName, selected);
		if (caption === null) return false;
		this.around.switches.removedFromView(base.key, viewName, caption);
		return true;
	}

	/**
	 * Has a view of a base pin a quick filter it offers, or no longer pin it. Once the base has
	 * answered, the view draws a toggle for it, or none while it is off. Nothing is switched: the
	 * switches of the view go on as they were.
	 */
	async pin(offering: Offering, caption: string, pinned: boolean): Promise<boolean> {
		if (!this.stillShowing(offering, caption)) return false;
		const { base, viewName } = offering;
		return pinQuickFilter(this.toChange(base), viewName, caption, pinned);
	}

	private stillShowing({ view, base, viewName }: Offering, caption?: string): boolean {
		const live = view.baseInMemory();
		if (view.base?.key !== base.key || view.viewName !== viewName || !viewNames(live).includes(viewName)) {
			new Notice('This view changed. Open quick filters again.');
			return false;
		}
		return this.unambiguous(live, caption);
	}

	private unambiguous(live: unknown, caption?: string): boolean {
		if (caption !== undefined && captionOfAnother(live, caption, caption) !== undefined) {
			new Notice('More than one quick filter has this name. Check the base before trying again.');
			return false;
		}
		return true;
	}

	/**
	 * Has a view of a base stop offering a quick filter. Its switch is forgotten in that view of every
	 * place that shows the base, shown right now or not, so that it is not on again when the view
	 * offers the quick filter once more. Once the base has answered its views are handed out again,
	 * and the other views go on as they were.
	 */
	private async removeFromView(offering: Offering, caption: string): Promise<boolean> {
		if (!this.stillShowing(offering, caption)) return false;
		const { base, viewName } = offering;
		if (!(await removeQuickFilterFromView(this.toChange(base), viewName, caption))) return false;
		this.around.switches.removedFromView(base.key, viewName, caption);
		return true;
	}

	/** A base, as an action gets at it: through the base Bases holds in memory wherever it is shown. */
	private toChange(base: ShownBase): BaseToChange {
		return { app: this.around.app, inMemory: this.around.baseInMemory(base) };
	}
}
