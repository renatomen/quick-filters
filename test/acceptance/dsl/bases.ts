import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import type {
	BaseDescription,
	CriteriaVerdict,
	Filter,
	Layout,
	OfferedQuickFilter,
	QuickFilterDefinition,
	StoredView,
	ViewDescription,
} from '../drivers/obsidian-driver';
import { eventually } from './eventually';
import { steadily } from './steadily';

/**
 * How long after a step a base file is watched for a change. Bases saves a change of its own
 * about two seconds after it is made, so a file that will be written is written within this time.
 */
const SAVE_WINDOW_MS = 4000;

/**
 * How long a view is watched for notes going from it after it came on screen. A remembered switch
 * narrows a view within a tenth of a second of that, so a view still whole after this time stays whole.
 */
const NARROWING_WINDOW_MS = 1000;

/** What a base is to hold: either one plain view by name, or its views spelled out. */
type NewBase = Omit<BaseDescription, 'views'> & ({ view: string } | { views: ViewDescription[] });

async function write(name: string, base: NewBase): Promise<void> {
	const views = 'views' in base ? base.views : [{ name: base.view }];
	await obsidian.writeBase(name, { views, filter: base.filter, quickFilters: base.quickFilters, formulas: base.formulas });
}

/** Waits until the file of a base holds an entry for a view, and until that entry meets a condition if one is given. */
async function storedView(base: string, view: string, condition?: (stored: StoredView, position: number) => void): Promise<void> {
	await eventually(async () => {
		const { views } = await obsidian.storedBase(base);
		const position = views.findIndex((candidate) => candidate.name === view);
		const stored = views[position];
		assert.ok(stored, `The base "${base}" holds no view "${view}"`);
		condition?.(stored, position);
	});
}

export const bases = {
	async create(name: string, base: NewBase): Promise<void> {
		await write(name, base);
	},

	/**
	 * Makes a base whose file holds exactly the content given, written the way Bases writes a
	 * base: sections and keys that quick filters know nothing about included.
	 */
	async createHolding(name: string, content: Record<string, unknown>): Promise<void> {
		await obsidian.writeBaseHolding(name, content);
	},

	/** Opens the base in a tab of its own. */
	async open(name: string): Promise<void> {
		await obsidian.openBase(name);
	},

	/** Closes the base: every tab that shows it. */
	async close(name: string): Promise<void> {
		await obsidian.closeBase(name);
	},

	/**
	 * Opens the base in a new tab behind the tab in front, which stays in front: what Obsidian does
	 * for a user who has it not go to the tabs they open. The base has not been on screen there yet.
	 */
	async openBehind(name: string): Promise<void> {
		await obsidian.openBaseBehind(name);
	},

	/** Opens the base once more, in a pane beside what is on screen, which stays on screen. */
	async openBeside(name: string): Promise<void> {
		await obsidian.openBaseBeside(name);
	},

	/** A base as its file holds it. */
	base(name: string) {
		return {
			/** Replaces what the file of the base holds, without going through Bases. */
			async writeFile(base: NewBase): Promise<void> {
				await write(name, base);
			},

			/** Renames the base through Obsidian, in the folder it is in. From then on it is known by the new name. */
			async renameTo(newName: string): Promise<void> {
				await obsidian.moveBase(name, newName);
			},

			/** Moves the base through Obsidian to a folder, which is made when it is not there. From then on its name starts with the folder. */
			async moveToFolder(folder: string): Promise<void> {
				await obsidian.moveBase(name, `${folder}/${name}`);
			},

			/** Deletes the base through Obsidian, the way a user deletes a file. */
			async delete(): Promise<void> {
				await obsidian.deleteBase(name);
			},

			/** The file of the base holds exactly the content given: every section and key with what it holds, and nothing more. */
			async shouldHold(content: Record<string, unknown>): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(await obsidian.contentOfBase(name), content, `The file of the base "${name}" does not hold what is expected`);
				});
			},

			/**
			 * The file of the base holds exactly the content given: every section and key with what it
			 * holds, nothing more, and the keys of every map in the order given.
			 */
			async shouldHoldInThisOrder(content: Record<string, unknown>): Promise<void> {
				await eventually(async () => {
					const held = await obsidian.contentOfBase(name);
					assert.deepEqual(held, content, `The file of the base "${name}" does not hold what is expected`);
					// Equality of maps does not look at the order of their keys; their text does.
					assert.equal(JSON.stringify(held, null, 2), JSON.stringify(content, null, 2), `The file of the base "${name}" does not hold its keys in the expected order`);
				});
			},

			/** Remembers the file of the base as it is on disk right now, byte for byte. */
			async rememberedAsItIs() {
				const before = Buffer.from(await obsidian.bytesOfBase(name));
				return {
					/**
					 * The file of the base holds the very bytes it held when it was remembered, and goes
					 * on holding them for as long as Bases could still be about to save it.
					 */
					async shouldBeExactlyAsItWas(): Promise<void> {
						await steadily(async () => {
							const now = Buffer.from(await obsidian.bytesOfBase(name));
							assert.ok(
								now.equals(before),
								`The file of the base "${name}" is not exactly as it was.\n` +
									`It was, in ${before.length} bytes:\n${before.toString()}\nIt is, in ${now.length} bytes:\n${now.toString()}`,
							);
						}, SAVE_WINDOW_MS);
					},
				};
			},

			/** Obsidian shows nothing that has gone wrong with the base, in its tab or as a notice, right now. */
			async shouldShowNoProblem(): Promise<void> {
				assert.deepEqual(await obsidian.problemsShownWith(name), [], `Obsidian shows a problem with the base "${name}"`);
			},

			async shouldHaveViews(...views: string[]): Promise<void> {
				await eventually(async () => {
					const stored = await obsidian.storedBase(name);
					assert.deepEqual(
						stored.views.map((view) => view.name),
						views,
						`The base "${name}" does not hold the expected views`,
					);
				});
			},

			async shouldDefineQuickFilters(...definitions: QuickFilterDefinition[]): Promise<void> {
				await eventually(async () => {
					const stored = await obsidian.storedBase(name);
					assert.deepEqual(
						stored.quickFilters,
						definitions,
						`The base "${name}" does not define the expected quick filters`,
					);
				});
			},

			/** The file of the base goes on defining these quick filters and no other, for as long as Bases could still write the base itself. */
			async shouldGoOnDefiningQuickFilters(...definitions: QuickFilterDefinition[]): Promise<void> {
				await steadily(async () => {
					const stored = await obsidian.storedBase(name);
					assert.deepEqual(stored.quickFilters, definitions, `The base "${name}" has stopped defining the expected quick filters`);
				}, SAVE_WINDOW_MS);
			},
		};
	},

	view(base: string, view: string) {
		return {
			/**
			 * Every control Bases itself draws in the toolbar of the view is in sight, whole and with
			 * nothing over it, so that quick filters take none of them out of reach.
			 */
			async shouldHaveItsOwnControlsInSight(): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.basesControlsOutOfSightIn(base, view),
						[],
						`Controls of Bases are out of sight in the toolbar of the view "${view}" of the base "${base}"`,
					);
				});
			},

			/** The base is open in two panes, and the view shows these notes in the one and in the other. */
			async shouldShowInBothPanes(...notes: string[]): Promise<void> {
				const expected = [...notes].sort();
				await eventually(async () => {
					const shown = await obsidian.notesShownInEachPaneOf(base, view);
					assert.deepEqual(
						shown.map((inOnePane) => [...inOnePane].sort()),
						[expected, expected],
						`The view "${view}" of the base "${base}" does not show the expected notes in both panes`,
					);
				});
			},

			async shouldShow(...notes: string[]): Promise<void> {
				await eventually(async () => {
					const shown = await obsidian.notesShownIn(base, view);
					assert.deepEqual(
						[...shown].sort(),
						[...notes].sort(),
						`The view "${view}" of the base "${base}" does not show the expected notes`,
					);
				});
			},

			/** The view shows these notes, and goes on showing every one of them: nothing narrows it a moment later. */
			async shouldGoOnShowing(...notes: string[]): Promise<void> {
				await this.shouldShow(...notes);
				await steadily(async () => {
					const shown = await obsidian.notesShownIn(base, view);
					assert.deepEqual([...shown].sort(), [...notes].sort(), `The view "${view}" of the base "${base}" did not go on showing its notes`);
				}, NARROWING_WINDOW_MS);
			},

			/** The view shows exactly this many notes, every one of them among the given notes. */
			async shouldShowThisManyOf(count: number, ...notes: string[]): Promise<void> {
				await eventually(async () => {
					const shown = await obsidian.notesShownIn(base, view);
					assert.ok(
						shown.length === count && shown.every((note) => notes.includes(note)),
						`The view "${view}" of the base "${base}" does not show ${count} of the notes ${notes.join(', ')}; it shows ${shown.join(', ') || 'none'}`,
					);
				});
			},

			/** The view shows its notes in exactly these groups, each named by the value its notes share. */
			async shouldShowGroups(...groups: string[]): Promise<void> {
				await eventually(async () => {
					const shown = await obsidian.groupsShownIn(base, view);
					assert.deepEqual(
						[...shown].sort(),
						[...groups].sort(),
						`The view "${view}" of the base "${base}" does not show the expected groups`,
					);
				});
			},

			/** The view says it has this many results, where Bases says so for every view. */
			async shouldReportResults(count: number): Promise<void> {
				await eventually(async () => {
					assert.equal(
						await obsidian.resultCountShownIn(base, view),
						count,
						`The view "${view}" of the base "${base}" does not report the expected number of results`,
					);
				});
			},

			/** The view counts its notes, and shows this many as their number. */
			async shouldCountItsNotesAs(count: number): Promise<void> {
				await eventually(async () => {
					assert.equal(
						await obsidian.noteCountShownIn(base, view),
						count,
						`The view "${view}" of the base "${base}" does not count its notes as expected`,
					);
				});
			},

			/**
			 * The view is on screen with no note in it, and Obsidian shows nothing that has gone wrong
			 * with the base: the view is empty, it has not failed.
			 */
			async shouldShowNoNotesAndNoProblem(): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(await obsidian.notesShownIn(base, view), [], `The view "${view}" of the base "${base}" shows notes`);
				});
				// One look, with no second try: a problem Bases reports is on screen by the time the view
				// is drawn, and a notice goes away by itself, so waiting for none to be there proves nothing.
				assert.deepEqual(await obsidian.problemsShownWith(base), [], `Obsidian shows a problem with the base "${base}"`);
			},

			/** Opens a note the view lists, by its link there: the note takes the place of the base in its tab. */
			async openListedNote(note: string): Promise<void> {
				await obsidian.openNoteListedIn(base, view, note);
			},

			/** Criteria as a quick filter would hold them, judged by Bases itself against the notes the open view holds. */
			criteria(criteria: string) {
				return {
					async shouldBeMetBy(...notes: string[]): Promise<void> {
						await eventually(async () => {
							const met = await obsidian.notesMeeting(base, view, criteria);
							assert.deepEqual(
								[...met].sort(),
								[...notes].sort(),
								`Bases does not find the criteria ${criteria} met by the expected notes of the view "${view}" of the base "${base}"`,
							);
						});
					},

					/** Bases judges the criteria as given; what it says is wrong names the given thing, when one is given. */
					async shouldBeJudged(verdict: CriteriaVerdict, { problemNames }: { problemNames?: string } = {}): Promise<void> {
						await eventually(async () => {
							const judgement = await obsidian.judgeCriteria(base, view, criteria);
							assert.equal(judgement.verdict, verdict, `Bases does not judge the criteria ${criteria} as ${verdict}`);
							if (problemNames !== undefined) {
								assert.ok(
									judgement.problem?.includes(problemNames),
									`What Bases says is wrong with the criteria ${criteria} does not name ${problemNames}: ${judgement.problem}`,
								);
							}
						});
					},
				};
			},

			/** Sorts the view through Bases, and waits until Bases has saved the base with the new order. */
			async sortByNoteName(): Promise<void> {
				await obsidian.sortViewByNoteName(base, view);
				await storedView(base, view, (stored) => {
					assert.ok(stored.sorted, `Bases has not saved a sort order for the view "${view}" of the base "${base}"`);
				});
			},

			/** Shows a property of the notes as a column of the view through Bases, and waits until Bases has saved the base with the column. */
			async showColumn(property: string): Promise<void> {
				await obsidian.showPropertyAsColumn(base, view, property);
				await storedView(base, view, (stored) => {
					assert.ok(stored.columns.includes(property), `Bases has not saved the column "${property}" of the view "${view}" of the base "${base}"`);
				});
			},

			/** Changes the layout through Bases, and waits until Bases has saved the base with the new layout. */
			async changeLayoutTo(layout: Layout): Promise<void> {
				await obsidian.changeViewLayout(base, view, layout);
				await storedView(base, view, (stored) => {
					assert.equal(stored.layout, layout, `Bases has not saved the new layout of the view "${view}" of the base "${base}"`);
				});
			},

			/** Hides, through Bases, the column of a view laid out as a board that holds the notes whose grouped property has this value. */
			async hideColumn(group: string): Promise<void> {
				await obsidian.hideColumnOfBoard(base, view, group);
			},

			/** Reorders the views through Bases, and waits until Bases has saved the base with this view first. */
			async moveToFirstPlace(): Promise<void> {
				await obsidian.moveViewToFirstPlace(base, view);
				await storedView(base, view, (_stored, position) => {
					assert.equal(position, 0, `Bases has not saved the view "${view}" as the first view of the base "${base}"`);
				});
			},

			/** Renames the view through Bases, and waits until Bases has saved the base with the new name. */
			async renameTo(newName: string): Promise<void> {
				await obsidian.renameView(base, view, newName);
				await storedView(base, newName);
			},

			/** Renames the view through Bases, and goes on at once: Bases saves the base with the new name a moment later. */
			async renameToWithoutWaitingForBasesToSave(newName: string): Promise<void> {
				await obsidian.renameView(base, view, newName);
			},

			/** Duplicates the view through Bases, and waits until Bases has saved the base with the copy. */
			async duplicateAs(copyName: string): Promise<void> {
				await obsidian.duplicateView(base, view, copyName);
				await storedView(base, copyName);
			},

			/** Deletes the view through Bases, and waits until Bases has saved the base without it. */
			async delete(): Promise<void> {
				await obsidian.deleteView(base, view);
				await eventually(async () => {
					const stored = await obsidian.storedBase(base);
					assert.ok(
						!stored.views.some((candidate) => candidate.name === view),
						`Bases has not saved the base "${base}" without the view "${view}"`,
					);
				});
			},

			/**
			 * Changes, through Bases' own filter editor, the condition of the filter of the view that asks
			 * for a tag to ask for another tag, and waits until Bases has saved the base with the change.
			 */
			async changeTagAskedForThroughBases(tag: string, newTag: string): Promise<void> {
				await obsidian.changeTagAskedForInViewFilter(base, view, tag, newTag);
				await storedView(base, view, (stored) => {
					assert.ok(
						JSON.stringify(stored.filter).includes(JSON.stringify(`file.hasTag("${newTag}")`)),
						`Bases has not saved the filter of the view "${view}" of the base "${base}" asking for the tag "${newTag}"`,
					);
				});
			},

			/**
			 * Changes, through Bases' own filter editor, the condition of the filter of the view that asks
			 * for a tag to ask for another tag, and goes straight on, as a user does who does not wait:
			 * Bases has the change, and has not written it to the file of the base yet.
			 */
			async changeTagAskedForThroughBasesAndGoStraightOn(tag: string, newTag: string): Promise<void> {
				await obsidian.changeTagAskedForInViewFilter(base, view, tag, newTag);
			},

			/** The file of the base holds this as the filter the view has of its own, as the file writes a filter. */
			async shouldHaveAsItsOwnFilter(filter: Filter): Promise<void> {
				await storedView(base, view, (stored) => {
					assert.deepEqual(stored.filter, filter, `The view "${view}" of the base "${base}" does not have the expected filter of its own`);
				});
			},

			/** The file of the base holds no filter that the view has of its own. */
			async shouldHaveNoFilterOfItsOwn(): Promise<void> {
				await storedView(base, view, (stored) => {
					assert.equal(stored.filter, null, `The view "${view}" of the base "${base}" has a filter of its own`);
				});
			},

			async shouldOffer(...offers: OfferedQuickFilter[]): Promise<void> {
				await storedView(base, view, (stored) => {
					assert.deepEqual(stored.offers, offers, `The view "${view}" of the base "${base}" does not offer the expected quick filters`);
				});
			},
		};
	},
};
