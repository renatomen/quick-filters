/** The properties of a note, by name. The property `tags` holds the tags of the note. */
export type NoteProperties = Record<string, string | number | string[]>;

/**
 * One thing a note holds below its properties: some text, an embedded base (showing the view it
 * names, or the first of its views), or a base written in the note itself.
 */
export type NotePart = { text: string } | { embed: string; view?: string } | { base: BaseDescription };

/** How a note is shown: for reading, or for editing with its bases shown live. */
export type NoteMode = 'reading' | 'editing';

/**
 * Where a base is shown: in a tab of its own, embedded in a note, or written in a note.
 * A base written in a note has no file, so it is known by its position among the bases
 * written in that note, counted from 1.
 */
export type Place = { base: string } | { note: string; base: string } | { note: string; writtenBase: number };

/** A view of a base that is live in Obsidian right now. */
export interface LiveView {
	place: Place;
	/** The name of the view. */
	view: string;
	/** How the note that holds the base is shown; absent for a base in a tab of its own. */
	noteMode?: NoteMode;
	/** Whether the view can be seen, or is live but hidden for now. */
	onScreen: boolean;
}

/**
 * How Bases judges criteria: sound, unreadable (the text is not an expression Bases can read),
 * or failing (the text is read, but judging a note with it fails).
 */
export type CriteriaVerdict = 'sound' | 'unreadable' | 'failing';

export interface CriteriaJudgement {
	verdict: CriteriaVerdict;
	/** What Bases says is wrong, when the criteria are not sound. */
	problem?: string;
}

/** What a place has told about itself since it was watched, oldest first. */
export interface ViewSignals {
	/** Each time the place finished drawing its notes: the view it drew and the notes that view held. */
	drawn: { view: string; notes: string[] }[];
	/** Each time the place changed to another view: the name of that view. */
	changedTo: string[];
}

/**
 * A filter in Bases' filter syntax, as a base file writes it: one expression, or a group that names
 * how its conditions go together (`and`, `or`, `not`) and lists them, each again a filter.
 */
export type Filter = string | { and: Filter[] } | { or: Filter[] } | { not: Filter[] };

/** A quick filter as a base defines it: a caption and the criteria a note must meet. */
export interface QuickFilterDefinition {
	description?: string;
	caption: string;
	criteria: Filter;
}

/** A quick filter as a view offers it: by caption, pinned to the toolbar or not. */
export interface OfferedQuickFilter {
	caption: string;
	pinned: boolean;
}

/** How a quick filter is drawn: as its toggle in a view, or as its row in the list of the view. */
export interface ToggleDrawing {
	/** As switched on. */
	on: boolean;
	/** As applying: switched on, with the notes not known to be narrowed by it yet. */
	applying: boolean;
	/** As one that cannot be switched. */
	disabled: boolean;
}

/** How the toggle of a quick filter is drawn, apart from its colours. */
export interface ToggleLook {
	/** Its ends are round: its corners are rounded by half its height at least. */
	pill: boolean;
	/** How many signs (icons) it holds besides its caption. */
	signs: number;
	/** Its inside is painted. */
	filled: boolean;
	/** A line is drawn around it. */
	outlined: boolean;
}

/** Something a user can do about one quick filter, from the actions in its row of the list of quick filters. */
export type PillGesture = 'right-click' | 'keyboard' | 'hold';
export type QuickFilterAction = 'copyToView' | 'edit' | 'rename' | 'delete' | 'remove' | 'pin' | 'unpin';

/** How a view lays out its notes. */
export type Layout = 'table' | 'cards';

/**
 * How a view of a new base lays out its notes: one of Bases' own layouts, or the layout of a view type
 * another plugin adds to Bases.
 */
export type ViewLayout = Layout | 'list' | 'board' | 'of another plugin';

/** What the file of a base is to hold. */
export interface BaseDescription {
	/** Its views, in order. Each starts as a table. */
	views: ViewDescription[];
	/** The base's own filter, in Bases' filter syntax: it holds for every view of the base. */
	filter?: string;
	/** The quick filters it defines. */
	quickFilters?: QuickFilterDefinition[];
	/** Its formulas, by name, in Bases' formula syntax. */
	formulas?: Record<string, string>;
}

export interface ViewDescription {
	name: string;
	/** How the view lays out its notes; as a table when nothing is said. */
	layout?: ViewLayout;
	/**
	 * The view's own filter; without one the view lists every file in the vault. One expression is
	 * stored the way Bases stores a filter of one condition, a group as it is given.
	 */
	filter?: Filter;
	/** The quick filters the view offers. */
	offers?: OfferedQuickFilter[];
	/** Whether the view counts its notes: it then shows, below them, how many they are. */
	countsNotes?: boolean;
	/** The most notes the view shows; without a limit it shows every note it has. */
	limit?: number;
	/** The property the view groups its notes by: it then shows one group for each value the property has among them. */
	groupedBy?: string;
}

/** What a base file holds right now, as last saved. */
export interface StoredBase {
	quickFilters: QuickFilterDefinition[];
	/** Its views, in the order the file lists them. */
	views: StoredView[];
}

export interface StoredView {
	name: string;
	layout: string;
	/** Whether a sort order is saved for the view. */
	sorted: boolean;
	/** The properties the view shows as columns, in the order the file lists them. */
	columns: string[];
	/** The filter the view has of its own, as the file writes it; null when it has none. */
	filter: Filter | null;
	offers: OfferedQuickFilter[];
}

/**
 * What the acceptance specifications need from a running Obsidian, in the
 * language of the domain. Nothing here names a test tool or an Obsidian
 * internal: an implementation translates each step for the tool it drives.
 */
export interface ObsidianDriver {
	/** Whether Obsidian runs as on a phone: its mobile interface, at the size of a phone. */
	runsAsOnAPhone(): Promise<boolean>;

	/** Whether Obsidian runs as on a tablet: its mobile interface, at the size of a tablet. */
	runsAsOnATablet(): Promise<boolean>;

	/**
	 * Quits Obsidian and starts it again with the same vault, on the same device: the files of the
	 * vault and what the device keeps for it stay as they are.
	 */
	restartObsidian(): Promise<void>;

	/** Takes away what the device keeps about switched-on quick filters for the vault, leaving it as a device that never kept any. */
	forgetSwitches(): Promise<void>;

	/**
	 * The data the quick filters plugin keeps in the vault for every device, which syncs with the
	 * vault, as it is on disk right now, byte for byte; null when the plugin keeps none.
	 */
	bytesOfSyncedData(): Promise<Uint8Array | null>;

	/** Problems seen while the quick filters plugin loaded; empty when it loaded cleanly. */
	pluginLoadProblems(): Promise<string[]>;

	/** What each notice on screen says right now: the messages Obsidian shows for a few seconds, oldest first. */
	noticesShown(): Promise<string[]>;

	/** Has every notice on screen go, with a click on it, as a user does. */
	dismissNotices(): Promise<void>;

	/** Switches the quick filters plugin off, as on a device that does not have it. */
	switchOffQuickFilters(): Promise<void>;

	/**
	 * Switches the quick filters plugin on, the way a user does in the settings of Obsidian: it starts
	 * with whatever is open. Nothing happens when it is on already.
	 */
	switchOnQuickFilters(): Promise<void>;

	/** Takes every file out of the vault, so that it holds no note and no base. A tab that showed one of them no longer does. */
	emptyVault(): Promise<void>;

	/**
	 * Has a CSS snippet of the vault hide the toolbar of every base, and the row quick filters show
	 * themselves in where the toolbar has no room for them, as a user can with a snippet of their own:
	 * written to the folder of snippets of the vault and turned on, as in the settings of Obsidian's
	 * appearance. Done once Obsidian draws with it.
	 */
	hideToolbarsOfBases(): Promise<void>;

	/** Turns the snippet of `hideToolbarsOfBases` off, when it is on. Done once Obsidian draws without it. */
	showToolbarsOfBasesAgain(): Promise<void>;

	/**
	 * Has Obsidian draw the toolbar of every base, the ones it draws already and the ones it draws from
	 * now on, as before but marked in a way quick filters do not know, as a release of Obsidian that
	 * changed how its toolbar is marked would. Done once every toolbar drawn so far is marked so.
	 */
	markToolbarsOfBasesOtherwise(): Promise<void>;

	/** Has Obsidian mark the toolbar of every base as it does, again, when `markToolbarsOfBasesOtherwise` changed it. */
	markToolbarsOfBasesAsBefore(): Promise<void>;

	/** Creates a note with the given properties, holding the given parts in order. */
	createNote(name: string, properties?: NoteProperties, parts?: NotePart[]): Promise<void>;

	/**
	 * Creates this many notes, each with a line of text, named by the given name and a number, and
	 * returns once Obsidian knows what each of them holds.
	 */
	createNotes(count: number, name: string): Promise<void>;

	/** Opens a note in a tab of its own, for reading or for editing. */
	openNote(note: string, mode: NoteMode): Promise<void>;

	/** Closes every tab that shows a note. */
	closeNote(note: string): Promise<void>;

	/** Opens a note for editing in a pane of its own, beside what is on screen, which stays on screen. */
	openNoteBeside(note: string): Promise<void>;

	/** Scrolls the note that is in front to its end, the way a user does with its scroll bar. */
	scrollNoteToEnd(note: string): Promise<void>;

	/** Types text at the end of the note that is in front for editing, key by key, the way a user does. */
	typeIntoNote(note: string, text: string): Promise<void>;

	/** Starts watching for stretches of time in which Obsidian does not react to its user. */
	watchFreezes(): Promise<void>;

	/** The longest stretch, in milliseconds, in which Obsidian did not react since it was watched; 0 when it always did. */
	longestFreeze(): Promise<number>;

	/** Brings the tab of a base to the front, opening one when the base is not the file in front. */
	openBase(base: string): Promise<void>;

	/**
	 * Opens a base in a new tab behind the tab in front, which stays in front, as Obsidian does for a
	 * user who has it not go to new tabs.
	 */
	openBaseBehind(base: string): Promise<void>;

	/** Opens a base once more, in a pane of its own beside what is on screen, which stays on screen. The new pane is in front. */
	openBaseBeside(base: string): Promise<void>;

	/**
	 * Renames or moves a base through Obsidian, which keeps links to it and open tabs of it in step.
	 * A name may start with the folders the base is in; a folder that is not there yet is made.
	 */
	moveBase(base: string, newName: string): Promise<void>;

	/** Deletes a base through Obsidian, which puts it where the vault is set to put deleted files. */
	deleteBase(base: string): Promise<void>;

	/** Closes every tab that shows a base, and is over once each has written what it held of the base to its file. */
	closeBase(base: string): Promise<void>;

	/**
	 * Restores the open tabs the way Obsidian does when it starts: only the tab in front
	 * of each group is loaded, the others wait until they are shown.
	 */
	restoreTabs(): Promise<void>;

	/** Brings the existing tab of a base to the front, the way a user picks a tab. */
	showTabOf(base: string): Promise<void>;

	/** Every view of a base that is live right now, with the place it is shown at. */
	liveViews(): Promise<LiveView[]>;

	/** Starts collecting the signals of the base that is on screen at a place. */
	watchSignals(place: Place): Promise<void>;

	/** The signals collected at a place since it was watched. */
	signalsOf(place: Place): Promise<ViewSignals>;

	/**
	 * Remembers the controls quick filters are drawn with at a place right now, and answers with what
	 * they are remembered by. Fails when the place shows none.
	 */
	rememberQuickFiltersDrawnAt(place: Place): Promise<number>;

	/** Whether quick filters have been drawn anew at a place since the controls remembered by `remembered`, as they are each time the view there is shown anew. */
	quickFiltersDrawnAgainAt(place: Place, remembered: number): Promise<boolean>;

	/** Changes the base on screen at a place to another of its views, through the list of views of Bases. */
	switchView(place: Place, view: string): Promise<void>;

	/**
	 * Changes the base on screen at a place, which has to be in front, to another of its views with
	 * key presses alone: Obsidian's command palette, its command that changes the view of a base, and
	 * the name of the view. Clicks nothing and sets the keyboard nowhere.
	 */
	switchViewByKeyboard(place: Place, view: string): Promise<void>;

	/**
	 * Writes the file of a base, creating the base when it does not exist yet.
	 * An existing file is rewritten in one step, whether the base is open or not.
	 */
	writeBase(name: string, base: BaseDescription): Promise<void>;

	/**
	 * Writes the file of a base to hold exactly the content given, whatever its sections and keys,
	 * written the way Bases writes a base; creates the base when it does not exist yet.
	 */
	writeBaseHolding(name: string, content: Record<string, unknown>): Promise<void>;

	/**
	 * Everything the file of a base holds on disk right now, as Obsidian reads its text: maps with
	 * their keys in the order the file has them, lists, and plain values. Null when there is no file, or nothing in it.
	 */
	contentOfBase(base: string): Promise<unknown>;

	/** Opens a note a view of a base lists, by its link in the view: the note takes the place of the base in its tab. */
	openNoteListedIn(base: string, view: string, note: string): Promise<void>;

	/** Goes back to what the tab in front showed before, the way a user does with the tab's back button. */
	goBackInTab(): Promise<void>;

	/** The names of the notes a view of a base shows right now. */
	notesShownIn(base: string, view: string): Promise<string[]>;

	/**
	 * Bases' own controls in the toolbar of a view of a base that Bases draws there and that are not in
	 * sight: not whole within the window, with no width, or with something else over their middle. Each
	 * is named by what Bases calls it in its markup and by what it shows.
	 */
	basesControlsOutOfSightIn(base: string, view: string): Promise<string[]>;

	/**
	 * The names of the notes a view of a base shows right now in each pane the base is open in:
	 * one list for each pane. Every pane is read as it is, none is brought to the front.
	 */
	notesShownInEachPaneOf(base: string, view: string): Promise<string[][]>;

	/** The groups a view of a base shows its notes in right now, each by the value its notes share. */
	groupsShownIn(base: string, view: string): Promise<string[]>;

	/** How many results a view of a base says it has, where Bases shows that for every view. */
	resultCountShownIn(base: string, view: string): Promise<number>;

	/** How many notes a view of a base that counts its notes says it has, below its notes. */
	noteCountShownIn(base: string, view: string): Promise<number>;

	/**
	 * What Obsidian shows as gone wrong with a base in its tab: what Bases puts in the place of the
	 * view when it cannot show the base, and every notice on screen. Empty when it shows nothing of the kind.
	 */
	problemsShownWith(base: string): Promise<string[]>;

	/**
	 * The names of the notes of an open view that meet the criteria, judged by Bases' own
	 * evaluator against the entries the view holds right now.
	 */
	notesMeeting(base: string, view: string, criteria: string): Promise<string[]>;

	/** How Bases judges criteria against the notes of a view that is on screen. */
	judgeCriteria(base: string, view: string, criteria: string): Promise<CriteriaJudgement>;

	/** Sorts a view by note name, using Bases' own sort control. */
	sortViewByNoteName(base: string, view: string): Promise<void>;

	/** Sorts the view on screen at a place by note name, using Bases' own sort control there. */
	sortViewByNoteNameAt(place: Place): Promise<void>;

	/** Shows a property of the notes as a column of a view, using Bases' own Properties menu. */
	showPropertyAsColumn(base: string, view: string, property: string): Promise<void>;

	/** Changes the layout of a view, using Bases' own view settings. */
	changeViewLayout(base: string, view: string, layout: Layout): Promise<void>;

	/**
	 * Hides a column of a view laid out as a board, using the menu Bases opens on the column: the
	 * column of the group whose notes share the value given.
	 */
	hideColumnOfBoard(base: string, view: string, group: string): Promise<void>;

	/** Moves a view to the first place among the views of its base, using Bases' own view settings. */
	moveViewToFirstPlace(base: string, view: string): Promise<void>;

	/** Renames a view, using Bases' own view settings. */
	renameView(base: string, view: string, newName: string): Promise<void>;

	/** Duplicates a view under a new name, using Bases' own view settings. */
	duplicateView(base: string, view: string, copyName: string): Promise<void>;

	/** Deletes a view, using Bases' own view settings. */
	deleteView(base: string, view: string): Promise<void>;

	/**
	 * Changes the condition of the filter of a view of a base that asks for a tag to ask for another
	 * tag, with Bases' own filter editor, the way a user does. Returns once the editor is closed
	 * again; Bases saves the base in its own time.
	 */
	changeTagAskedForInViewFilter(base: string, view: string, tag: string, newTag: string): Promise<void>;

	/** What the file of a base holds right now. */
	storedBase(base: string): Promise<StoredBase>;

	/** The file of a base as it is on disk right now, byte for byte. */
	bytesOfBase(base: string): Promise<Uint8Array>;

	/** The file of a note as it is on disk right now, byte for byte. */
	bytesOfNote(note: string): Promise<Uint8Array>;

	/**
	 * A base written in a note, by its position among the bases written there, counted from 1, as the
	 * file of the note holds it on disk right now: what its block holds, read as Obsidian reads YAML
	 * (maps with their keys in the order the block has them, lists, plain values); and the text of the
	 * note before the block's first line and after its last line, as it is. Fails when the note has no
	 * such base.
	 */
	writtenBaseOnDisk(note: string, position: number): Promise<{ content: unknown; before: string; after: string }>;

	/**
	 * Saves the filter of a view of a base as a quick filter, the way a user does: opens the actions
	 * of quick filters with their button in the toolbar of the view, chooses to save the filter of the
	 * view, types the caption where it is asked for, and presses the button that saves. Returns once
	 * what asked for the caption has gone. What of the filter is saved is chosen as `askToSaveViewFilter` chooses it.
	 */
	saveViewFilterAsQuickFilter(base: string, view: string, caption: string, condition?: string): Promise<void>;

	/**
	 * Saves the filter of the view of the base on screen at a place as a quick filter, the way a user
	 * does, as `saveViewFilterAsQuickFilter` does in a tab: with the button of the actions of quick
	 * filters in the header of the place.
	 */
	saveViewFilterAsQuickFilterAt(place: Place, caption: string): Promise<void>;

	/**
	 * Asks to save the filter of a view of a base as a quick filter, the way a user does, as far as
	 * the question for the caption: opens the actions of quick filters with their button in the
	 * toolbar of the view and chooses to save the filter of the view. Where it is then asked what of
	 * the filter to save, chooses the whole filter, or the condition written there as `condition`
	 * when one is given; fails when a condition is given and that is not asked. Returns once the
	 * caption is asked for, with the keyboard in the box it is typed in.
	 */
	askToSaveViewFilter(base: string, view: string, condition?: string): Promise<void>;

	/**
	 * Opens the actions of quick filters of a view of a base and looks at the one that saves the
	 * filter of the view: whether it shows as one that cannot be taken, and what is said with it,
	 * in words, about why; null when nothing is said. Then presses it all the same, as a user may
	 * who does not read, and returns at once. Fails when the actions do not show it at all.
	 */
	tryToSaveViewFilter(base: string, view: string): Promise<{ withheld: boolean; says: string | null }>;

	/** Whether something that asks, a dialog or a list to choose from, is open over the window right now. */
	somethingAsks(): Promise<boolean>;

	/**
	 * Asks to save the filter of a view of a base as a quick filter, as `askToSaveViewFilter` does,
	 * as far as the first thing that is asked, and leaves that open. Returns what is offered to
	 * save, each thing as it is written there and in the order it is listed, when it is asked what
	 * of the filter to save; null when the caption is asked for straight away.
	 */
	whatToSaveAskedOfViewFilter(base: string, view: string): Promise<string[] | null>;

	/** Types into the box of what asks for the caption of a quick filter, key by key. Fails when nothing asks with the keyboard in its box. */
	typeCaptionAsked(text: string): Promise<void>;

	/**
	 * Types into the box of what asks for the caption of a quick filter in place of whatever the box
	 * holds: selects all of it with the keyboard, then types key by key. Fails when nothing asks
	 * with the keyboard in its box.
	 */
	typeCaptionAskedInPlace(text: string): Promise<void>;

	/** Presses the button that saves of what asks for the caption of a quick filter, and returns at once. Fails when nothing asks. */
	saveCaptionAsked(): Promise<void>;

	/**
	 * What asks for the caption of a quick filter right now: what it says against the caption in
	 * its box, in the words it shows, or null when it says nothing; and what its box holds. Null when nothing asks.
	 */
	captionAsked(): Promise<{ says: string | null; holds: string } | null>;

	/** Opens the actions of the quick filters of a view of a base with their button, as a user does. Returns once the menu has come to rest. */
	openActionsOfView(base: string, view: string): Promise<void>;

	/** Opens the actions of the quick filters of the base on screen at a place with their button there, as a user does. Returns once the menu has come to rest. */
	openActionsOfViewAt(place: Place): Promise<void>;

	/**
	 * Opens the actions of the quick filters of the view of the base on screen at a place and takes
	 * the one that adds a quick filter to the view, as `askToAddQuickFilterToView` does in a tab.
	 */
	askToAddQuickFilterToViewAt(place: Place): Promise<void>;

	/**
	 * Opens the actions of the quick filters of a view of a base and takes the one that adds a quick
	 * filter to the view. Returns once what asks which one has come to rest. Fails when the actions
	 * do not offer it, or nothing asks.
	 */
	askToAddQuickFilterToView(base: string, view: string): Promise<void>;

	/** The captions of the quick filters that what asks which one to add to a view offers, in its order; null when nothing asks. */
	quickFiltersOfferedToAdd(): Promise<string[] | null>;

	/** Chooses, with a click, the quick filter of that caption in what asks which one to add to a view, and returns once it has gone. Fails when it is not offered. */
	chooseQuickFilterToAdd(caption: string): Promise<void>;

	/**
	 * Opens the actions of a quick filter a view of a base offers, the way a user does: opens the
	 * list of quick filters of the view when it is not open, and presses the button of the actions
	 * in the row of the quick filter. Returns once the menu of the actions has come to rest.
	 */
	openActionsOfQuickFilter(base: string, view: string, caption: string): Promise<void>;

	openNewQuickFilter(base: string, view: string): Promise<void>;
	nameNewQuickFilter(caption: string): Promise<void>;
	describeDraft(description: string): Promise<void>;
	addPriorityCondition(priority: string): Promise<void>;
	addUnfinishedCondition(): Promise<void>;
	createFromDraft(): Promise<void>;
	saveSharedDraft(): Promise<void>;
	forkDraft(): Promise<void>;
	draftViews(): Promise<string[]>;
	availabilityOptions(): Promise<string[]>;
	chooseAvailability(option: 'This view' | 'All views' | 'Selected'): Promise<void>;
	toggleDraftView(view: string): Promise<void>;
	draftProblem(): Promise<string | null>;
	changePreviewPriority(priority: string): Promise<void>;
	previewMatches(): Promise<{ summary: string; names: string[] } | null>;
	cancelPreview(): Promise<void>;

	/**
	 * Opens the actions of a quick filter in the list of quick filters that is open, with the
	 * keyboard alone: one step down the list a press until the list has the quick filter picked out,
	 * then the keys that open its actions. Returns once the menu of the actions has come to rest.
	 */
	openActionsOfQuickFilterByKeyboard(caption: string): Promise<void>;

	/** What the list of quick filters that is open says on screen about its keys: for each, the keys as it shows them, and what it says they do. */
	keysSaidInQuickFilterList(): Promise<{ keys: string; does: string }[]>;

	/**
	 * Takes an action of the menu that is open over the window with the keyboard alone: one step
	 * down the menu a press until the menu has the action picked out, then the key that confirms.
	 */
	takeActionShownByKeyboard(title: string): Promise<void>;

	/**
	 * The actions the menu that is open over the window shows, in its order: what each is called,
	 * whether it shows as one that cannot be taken, and what is said with it, in words, about why;
	 * null when nothing is said. Empty when no menu is open.
	 */
	actionsShown(): Promise<{ title: string; withheld: boolean; says: string | null }[]>;

	/** Dismisses the menu that is open over the window with one press of the key that dismisses a menu. Fails when none is open, or when it stays. */
	dismissActionsShown(): Promise<void>;

	/**
	 * Takes an action on a quick filter a view of a base offers, the way a user does: opens the list
	 * of quick filters of the view when it is not open, presses the button of the actions in the
	 * row of the quick filter, and chooses the action from the menu that opens. Returns once the
	 * list has gone, as it goes when an action is taken; what the action does then is not waited for.
	 */
	takeActionOnQuickFilter(base: string, view: string, caption: string, action: QuickFilterAction): Promise<void>;
	openPillActions(base: string, view: string, caption: string, gesture: PillGesture): Promise<void>;

	/**
	 * Takes an action on a quick filter the view of the base on screen at a place offers, the way a
	 * user does, as `takeActionOnQuickFilter` does in a tab: the list is opened with its control in the
	 * header of the place.
	 */
	takeActionOnQuickFilterAt(place: Place, caption: string, action: QuickFilterAction): Promise<void>;

	/**
	 * Presses the button that saves the copy of a quick filter that is being edited in a view of a
	 * base over that quick filter, where the view says the quick filter is being edited, and waits
	 * for nothing.
	 */
	pressSaveCopyOver(base: string, view: string): Promise<void>;

	/**
	 * Saves the copy of a quick filter that is being edited in a view of a base over that quick
	 * filter with the keyboard alone: goes to the button that saves over one stop a press, presses
	 * it with a key, confirms the caption that is filled in with the key that confirms, goes from
	 * where the keyboard starts in the question whether to replace to its button that replaces, and
	 * presses that with a key. Returns once the question has gone. Fails when a stop is not reached.
	 */
	saveCopyOverByKeyboard(base: string, view: string): Promise<void>;

	/**
	 * Discards the copy of a quick filter that is being edited in a view of a base, the way a user
	 * does: presses the button that discards it, where the view says the quick filter is being edited.
	 */
	discardCopy(base: string, view: string): Promise<void>;

	/**
	 * Asks to save the copy of a quick filter that is being edited in a view of a base over that
	 * quick filter, the way a user does: presses the button that saves over, where the view says the
	 * quick filter is being edited. Returns once something asks: what of the filter to save, or the caption.
	 */
	askToSaveCopyOver(base: string, view: string): Promise<void>;

	/**
	 * What asks whether to go ahead with something, such as replacing a quick filter or deleting
	 * one, says right now, title and words, once it has come to rest over the window. Null when
	 * nothing of the kind asks.
	 */
	whetherAsked(): Promise<string | null>;

	/**
	 * Answers what asks whether to go ahead with something, and returns once it has gone: with its
	 * button that goes ahead, with its button that does not, with the key that confirms, pressed
	 * where the keyboard is as the question opens, or with the keyboard alone: from where the
	 * keyboard starts, one stop a press to the button that goes ahead, then the key that presses
	 * it. Fails when nothing of the kind asks, or the button is not reached.
	 */
	answerWhether(how: 'go ahead' | 'cancel' | 'key that confirms' | 'keys that go ahead'): Promise<void>;

	/**
	 * Saves the filter of a view of a base as a quick filter with the keyboard alone: goes to the
	 * search field and presses Shift+Enter, goes down the menu to the
	 * action that saves the filter of the view and takes it, types the caption where it is asked
	 * for, and presses the key that confirms. Returns once what asked for the caption has gone.
	 */
	saveViewFilterAsQuickFilterByKeyboard(base: string, view: string, caption: string, condition?: string): Promise<void>;

	/** Switches a quick filter on in a view of a base, with the toggle the view shows for it. */
	switchOnQuickFilter(base: string, view: string, caption: string): Promise<void>;

	/** Switches a quick filter that is on in a view of a base off again, with the toggle the view shows for it. */
	switchOffQuickFilter(base: string, view: string, caption: string): Promise<void>;

	/** Switches a quick filter on, or off when it is on, in a view of a base, with a tap of a finger on the toggle the view shows for it. */
	tapQuickFilterToggle(base: string, view: string, caption: string): Promise<void>;

	/**
	 * Switches a quick filter on, or off when it is on, in the base on screen at a place, with the toggle it
	 * shows there for it. Where the place is on screen more than once, as a base embedded twice in one note,
	 * `which` says in which of them, counted from 1 from the top of the window.
	 */
	clickQuickFilterToggleAt(place: Place, caption: string, which?: number): Promise<void>;

	/** The captions of the toggles the base on screen at a place shows right now, in order. */
	togglesShownAt(place: Place): Promise<string[]>;

	/** The names of the notes the base on screen at a place shows right now, with the view it shows them in. */
	notesShownAt(place: Place): Promise<{ view: string; notes: string[] }>;

	/** As `notesShownAt`, for each time the place is on screen, from the top of the window down. */
	notesShownInEachAt(place: Place): Promise<{ view: string; notes: string[] }[]>;

	/** For each time the place is on screen, from the top of the window down, whether it shows the toggle of a quick filter as on. */
	quickFilterShownAsOnInEachAt(place: Place, caption: string): Promise<boolean[]>;

	/**
	 * Whether a view of a base keeps a place for quick filters in its toolbar: whether the control
	 * that opens its list of quick filters is shown there, whatever the view offers.
	 */
	placeForQuickFiltersKeptIn(base: string, view: string): Promise<boolean>;

	/**
	 * The captions of the quick filters a view of a base offers, in the order its list of quick
	 * filters holds them: the list is opened with its control in the view, read, and dismissed.
	 */
	quickFiltersOfferedIn(base: string, view: string): Promise<string[]>;

	/** Opens the list of quick filters of a view of a base, with a click on its control in the toolbar of the view. */
	openQuickFilterList(base: string, view: string): Promise<void>;

	/**
	 * Opens the list of quick filters of a view of a base with the keyboard alone: goes to its control
	 * key by key, with keys a user has from the moment the base is on screen, and presses the key that
	 * presses a button. Fails when the keyboard does not get to the control.
	 */
	openQuickFilterListByKeyboard(base: string, view: string): Promise<void>;
	searchFromToolbar(base: string, view: string, words: string): Promise<void>;
	searchScopes(): Promise<string[]>;
	searchEntireBase(): Promise<void>;
	offersToAdd(caption: string): Promise<boolean>;
	showsAdded(caption: string): Promise<boolean>;
	cardPinned(caption: string): Promise<boolean | null>;
	addFromCard(caption: string): Promise<void>;
	addFromCardsTogether(first: string, second: string): Promise<void>;
	pinFromCard(caption: string): Promise<void>;
	inspectCard(caption: string): Promise<void>;
	inspectedQuery(): Promise<string | null>;
	inspectorActions(): Promise<string[]>;
	inspectedAvailability(): Promise<string | null>;
	takeInspectorAction(action: 'Edit' | 'Duplicate'): Promise<void>;
	cardSummary(caption: string): Promise<string | null>;

	/** Types words into the search of the list of quick filters that is open, key by key. Fails when the keyboard is not there. */
	searchQuickFilterList(words: string): Promise<void>;

	/** Presses the switch on a card in the open list. */
	chooseFromQuickFilterList(caption: string): Promise<void>;

	/**
	 * Chooses a quick filter from the list of quick filters that is open with the keyboard alone: one
	 * step down the list a press until the list has the quick filter picked out, then the key that
	 * chooses. Fails when the list does not get to it.
	 */
	chooseFromQuickFilterListByKeyboard(caption: string): Promise<void>;

	/** Presses the key that chooses what a list has picked out, in the search of the list of quick filters that is open. Fails when the keyboard is not there. */
	pressChoosingKeyInQuickFilterList(): Promise<void>;

	/**
	 * The words the open list of quick filters shows in place of quick filters, when it has none to
	 * show; null when it shows no such words. Fails when no such list is open.
	 */
	whatQuickFilterListSaysInsteadOfQuickFilters(): Promise<string | null>;

	/** The captions of the quick filters the open list of quick filters holds right now, in the order shown. Fails when no such list is open. */
	quickFiltersInList(): Promise<string[]>;

	/**
	 * What the list of quick filters that is open says of a quick filter it holds, in the words it
	 * shows beside the caption: that it is on, that it is applying, or that it cannot be switched.
	 * Fails when the list does not hold the quick filter, or says something else of it.
	 */
	quickFilterListedAs(caption: string): Promise<ToggleDrawing>;

	/**
	 * Why the list of quick filters that is open says a quick filter it holds is invalid: the words it
	 * shows under the caption, when it says beside the caption that the quick filter is invalid. Null
	 * when it says something else of it. Fails when the list does not hold the quick filter.
	 */
	whyListedAsInvalid(caption: string): Promise<string | null>;

	/**
	 * Dismisses the menu of the actions of quick filters and whatever asks something over the
	 * window, with the key that dismisses them, until none is open; presses nothing when none is.
	 */
	dismissQuickFilterActions(): Promise<void>;

	/** Dismisses the list of quick filters that is open, with the key that dismisses a list; presses nothing when none is open. */
	dismissQuickFilterList(): Promise<void>;

	/** Whether a list of quick filters is open over the window right now. */
	quickFilterListOpen(): Promise<boolean>;

	/**
	 * Whether the control that opens the list of quick filters of a view of a base has the keyboard
	 * and shows that it has.
	 */
	keyboardShownOnQuickFilterListControl(base: string, view: string): Promise<boolean>;

	/**
	 * Switches a quick filter on or off in a view of a base with the keyboard alone: goes to the toggle
	 * the view shows for it key by key, with keys a user has from the moment the base is on screen, and
	 * presses the key that switches a button. Fails when the keyboard does not get to the toggle.
	 */
	switchQuickFilterByKeyboard(base: string, view: string, caption: string): Promise<void>;

	/**
	 * What the control that opens the list of quick filters of a view of a base shows and says of how
	 * many quick filters are on: the number drawn on it, null when it draws none; what it is called
	 * to assistive technology; and whether it is in sight as the view stands, whole within the window
	 * with nothing drawn over it. Fails when the view shows no such control.
	 */
	quickFilterListControlIn(base: string, view: string): Promise<{ number: number | null; name: string; inSight: boolean }>;

	/**
	 * Whether the toggle a view of a base shows for a quick filter is in sight as the view stands:
	 * whole within the window and with nothing drawn over it. Nothing is scrolled to find out.
	 */
	quickFilterToggleInSight(base: string, view: string, caption: string): Promise<boolean>;

	/** How wide and how high, in pixels, the toggle a view of a base shows for a quick filter can be pressed. */
	quickFilterToggleSize(base: string, view: string, caption: string): Promise<{ width: number; height: number }>;

	/** Where in the window, in pixels from its left and top, the toggle a view of a base shows for a quick filter lies. */
	quickFilterTogglePosition(base: string, view: string, caption: string): Promise<{ left: number; top: number }>;

	/** The captions of the quick filters a view of a base shows a toggle for, in the order shown. */
	togglesShownIn(base: string, view: string): Promise<string[]>;

	/** Whether the toggle a view of a base shows for a quick filter is drawn as switched on. */
	quickFilterShownAsOn(base: string, view: string, caption: string): Promise<boolean>;

	/**
	 * Whether the toggle a view of a base shows for a quick filter has the keyboard and shows it with
	 * a ring drawn around it.
	 */
	focusRingShownOnToggle(base: string, view: string, caption: string): Promise<boolean>;

	/**
	 * How the toggle a view of a base shows for a quick filter is drawn: whether its ends are round
	 * (a pill), whether it holds a sign besides its caption, whether its inside is filled, and whether
	 * it has an outline. Filled or only outlined tells on from off by more than colour.
	 */
	quickFilterToggleLook(base: string, view: string, caption: string): Promise<ToggleLook>;

	/** Whether the toggle a view of a base shows for a quick filter is drawn as one that cannot be switched. */
	quickFilterShownAsDisabled(base: string, view: string, caption: string): Promise<boolean>;

	/**
	 * Goes to the toggle a view of a base shows for a quick filter with the keyboard alone, key by
	 * key, starting from where the view says quick filters are unavailable, and tells whether the
	 * keyboard got to it.
	 */
	reachToggleByKeyboard(base: string, view: string, caption: string): Promise<boolean>;

	/**
	 * Goes to the toggle a view of a base shows for a quick filter with the keyboard alone, key by
	 * key, through the toolbar of the base, and tells what the toggle says of itself once the keyboard
	 * is on it, as it is read out to a user who cannot see it; null when it says nothing. Fails when
	 * the keyboard does not get to it.
	 */
	whatToggleSaysWhenKeyboardReachesIt(base: string, view: string, caption: string): Promise<string | null>;

	/**
	 * What the toggle a view of a base shows for a quick filter says of itself to assistive
	 * technology, beyond its caption: its description. Null when it has none.
	 */
	whatToggleSaysOfItself(base: string, view: string, caption: string): Promise<string | null>;

	/** How the toggle a view of a base shows for a quick filter is drawn. */
	quickFilterDrawnIn(base: string, view: string, caption: string): Promise<ToggleDrawing>;

	/**
	 * How the toggle for a quick filter is drawn in the one tab of a base that is behind another tab:
	 * as switched on, as applying, as one that cannot be switched. The tab is not brought to the front.
	 */
	quickFilterDrawnBehind(base: string, caption: string): Promise<ToggleDrawing>;

	/**
	 * Whether the toggle a view of a base shows for a quick filter is drawn as switched on, in each
	 * pane the base is open in: one answer for each pane. None is brought to the front.
	 */
	quickFilterShownAsOnInEachPaneOf(base: string, view: string, caption: string): Promise<boolean[]>;

	/**
	 * Has something other than quick filters decide which notes the base on screen at a place shows,
	 * as another plugin might: every note the base's and the view's own filters let through, whatever
	 * narrowing asks for.
	 */
	keepEveryNoteAt(place: Place): Promise<void>;

	/**
	 * From now on nothing can narrow the base on screen at a place, as in a version of Obsidian that
	 * leaves quick filters no way in: the base goes on working out and showing its notes as it always
	 * does. It has to be done before quick filters act on the place.
	 */
	makeNarrowingImpossibleAt(place: Place): Promise<void>;

	/**
	 * Undoes `makeNarrowingImpossibleAt`: the base on screen at the place can be narrowed again, as it
	 * could at first. Nothing is told to quick filters, and the base is not made to draw.
	 */
	makeNarrowingPossibleAgainAt(place: Place): Promise<void>;

	/**
	 * From now on quick filters find no evaluator at a place to have criteria judged by, as in a
	 * version of Obsidian whose bases no longer carry it where quick filters look for it: the base goes
	 * on working out and showing its notes with its own filters as it always does. It has to be done
	 * before quick filters act on the place.
	 */
	takeEvaluatorAwayAt(place: Place): Promise<void>;

	/**
	 * From now on the evaluator quick filters find at a place fails, whatever the criteria: it reads
	 * them, and throws for every note it is asked to judge, as one might in a version of Obsidian that
	 * changed it. The base goes on working out and showing its notes with its own filters as it always
	 * does. It has to be done before quick filters act on the place.
	 */
	makeEvaluatorFailAt(place: Place): Promise<void>;

	/**
	 * From now on Obsidian works out which notes the base on screen at a place shows without the
	 * step narrowing is applied at, as a later version of Obsidian might. The step stays where it is
	 * and can be used as before; nothing comes of using it.
	 */
	leaveNarrowingWithoutEffectAt(place: Place): Promise<void>;

	/**
	 * From now on Obsidian does not get to working out the notes of the base on screen at a place, as
	 * while it is busy: every request to work them out again is kept until `workOutAgainAt`.
	 */
	holdBackWorkingOutAt(place: Place): Promise<void>;

	/** Ends `holdBackWorkingOutAt`: the notes of the base on screen at the place are worked out again when that was asked meanwhile. */
	workOutAgainAt(place: Place): Promise<void>;

	/**
	 * Has something other than quick filters take part in which notes the base on screen at a place
	 * shows, on top of the narrowing that is there already, as another plugin might: it is handed the
	 * notes the narrowing leaves and leaves out the named note. The place has to be narrowed already.
	 */
	leaveOutOnTopOfNarrowingAt(place: Place, note: string): Promise<void>;

	/**
	 * What the base on screen at a place still holds of quick filters, each thing in a few words: a
	 * step that is not Obsidian's own where the base works out or draws its notes, or something
	 * shown. Empty when the base is as Obsidian itself makes it.
	 */
	leftOfQuickFiltersAt(place: Place): Promise<string[]>;

	/**
	 * What a view of a base says, in words that stay on screen, about a quick filter being edited in
	 * it, and what the buttons it offers with those words are called, in their order; null when it
	 * says nothing of the kind.
	 */
	editingSaidIn(base: string, view: string): Promise<{ says: string; offers: string[] } | null>;

	/**
	 * What a view of a base says, in words that stay on screen, about quick filters being unavailable
	 * in it; null when it says nothing of the kind.
	 */
	unavailabilitySaidIn(base: string, view: string): Promise<string | null>;
}
