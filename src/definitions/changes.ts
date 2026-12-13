import type { Criteria, QuickFilterDefinition } from './model';

/**
 * What each authoring action makes of a base: pure functions of the base as plain data, which
 * answer with the base as it is to be, or refuse. Nothing here reads or writes a file: the base they
 * are given is the one Bases holds in memory, and Bases saves what they make of it (KTD8).
 *
 * What a change makes is worked out from that base alone: never from a view on screen, which quick
 * filters may be narrowing. Nothing is changed on a guess: when what was asked for cannot be done to
 * the base as it is, the answer is a refusal, and the base is left alone.
 */

/** What a change makes of a base: the base as it is to be, with whatever else the change has to tell. */
export interface Changed {
	base: unknown;
}

/** Saving the filter of a view as a quick filter. */
export interface SaveRequest {
	/** The name of the view whose filter is saved. */
	view: string;
	/** The caption of the quick filter. */
	caption: string;
	/** The filter of the view as whoever asks to save it saw it, as the file held it then. This is saved, or nothing is. */
	filter: unknown;
	/** Which of the conditions that filter requires is saved, counted from 0, as `savableOf` numbers them. Without one, the whole filter. */
	condition?: number;
	/**
	 * Whether a quick filter the base already defines with the caption, whatever its capitals, is
	 * given what is saved in place of its criteria. Without this such a caption is refused.
	 */
	replace?: boolean;
}

/** A base as it is to be written, and the caption its file then knows the saved quick filter by. */
export interface Saved {
	base: unknown;
	caption: string;
}

/**
 * Why a base stays as it is:
 *
 * - `no-caption`: the caption has nothing in it.
 * - `view-gone`: the base has no view of that name.
 * - `no-filter`: the view has no filter of its own that asks anything of a note.
 * - `filter-changed`: the filter of the view is not the one that was to be saved, or has no such condition to save.
 * - `caption-taken`: the base already defines a quick filter with that caption, whatever its capitals, and replacing it was not asked for.
 * - `not-a-list`: where the base keeps its quick filters, or the view its choices, there is something else than a list.
 */
export type Refusal = 'no-caption' | 'view-gone' | 'no-filter' | 'filter-changed' | 'caption-taken' | 'not-a-list';

/**
 * A base with the filter of one of its views saved as a quick filter, or one of the conditions
 * that filter requires: the base defines the quick filter, with what was saved as its criteria;
 * the view offers it, pinned; and the view no longer has of its own what was saved: no filter, or
 * a filter that requires the conditions that are left. Everything else is as it was given, in the
 * order it was given. What was given is not changed.
 *
 * A caption the base already defines a quick filter with is refused, unless replacing was asked
 * for: then that quick filter gets what was saved as its criteria, for every view that offers it.
 */
export function withFilterSaved(base: unknown, request: SaveRequest): Saved | { refused: Refusal } {
	if (request.caption.trim() === '') {
		return { refused: 'no-caption' };
	}
	const file = mapOf(base);
	const views = listOf(file?.views) ?? [];
	const position = views.findIndex((entry) => mapOf(entry)?.name === request.view);
	const view = mapOf(views[position]);
	if (!file || !view) {
		return { refused: 'view-gone' };
	}
	if (criteriaOf(view.filters) === undefined) {
		return { refused: 'no-filter' };
	}
	if (!same(view.filters, request.filter)) {
		return { refused: 'filter-changed' };
	}
	const saved = savableOf(view.filters).find(({ condition }) => condition === (request.condition ?? null));
	if (!saved) {
		return { refused: 'filter-changed' };
	}
	const { condition, criteria } = saved;
	// What the view keeps of its own: nothing, or a filter that requires the conditions that were not saved.
	const kept = condition === null ? [] : [{ and: (requiredBy(view.filters) ?? []).filter((_, at) => at !== condition) }];
	// A place that is there with nothing in it is an empty list.
	const definitions = file.quickFilters == null ? [] : listOf(file.quickFilters);
	const choices = view.quickFilters == null ? [] : listOf(view.quickFilters);
	if (!definitions || !choices) {
		return { refused: 'not-a-list' };
	}
	const defined = definitions.findIndex((definition) => sameCaption(mapOf(definition)?.caption, request.caption));
	const held = mapOf(definitions[defined]);
	if (held && !request.replace) {
		return { refused: 'caption-taken' };
	}
	// A quick filter the base defines already keeps its caption as the base spells it: views that offer it know it by that.
	const caption = held ? String(held.caption).trim() : request.caption.trim();
	// The view keeps every key it had, in the order it had them, with what is left of its filter where its filter was. Its choices stay where they were, or come last.
	const rest = Object.fromEntries(Object.entries(view).flatMap(([key, value]) => (key === 'filters' ? kept.map((filter) => [key, filter]) : [[key, value]])));
	const chosen = choices.findIndex((choice) => sameCaption(mapOf(choice)?.caption, caption));
	const choice = { ...mapOf(choices[chosen]), caption, pinned: true };
	const viewSaved = { ...rest, quickFilters: chosen < 0 ? [...choices, choice] : choices.map((other, at) => (at === chosen ? choice : other)) };
	return {
		caption,
		base: {
			// The first quick filter of a base goes where Bases itself writes what is not its own: in front. Otherwise they stay where they are.
			...('quickFilters' in file ? {} : { quickFilters: [] }),
			...file,
			// One that is replaced stays where it is, with whatever else its entry holds; a new one comes last.
			quickFilters: held ? definitions.map((other, at) => (at === defined ? { ...held, caption, criteria } : other)) : [...definitions, { caption, criteria }],
			views: views.map((other, at) => (at === position ? viewSaved : other)),
		},
	};
}

/** Editing a quick filter in a view: a copy of its criteria put into the filter of the view. */
export interface CopyRequest {
	/** The name of the view whose filter gets the copy. */
	view: string;
	/** The caption of the quick filter that is edited. */
	caption: string;
}

/** A base with a copy of the criteria of a quick filter in the filter of one of its views. */
export interface Copied extends Changed {
	/** The caption of the quick filter, as the base spells it. */
	caption: string;
	/** Where the copy was put: which of the conditions the filter of the view then requires, counted from 0. */
	at: number;
	/** The filter the view had of its own before, as the file held it; undefined when its entry held none. */
	before: unknown;
}

/**
 * A base with a copy of the criteria of one of its quick filters in the filter of one of its
 * views, as one more condition the view requires: a filter that requires all of its conditions
 * gets one more, after the ones it has; any other filter becomes all of what it was and the copy;
 * a view with no filter that asks anything gets the copy as the one condition it requires. The
 * copy is there to be changed with Bases' own editor. The quick filter is left as it is, and so
 * is everything else, in the order it was given. What was given is not changed.
 *
 * Refused, with the base left as it is: `view-gone`, the base has no view of that name;
 * `not-defined`, the base defines no quick filter with that caption that has criteria to copy.
 */
export function withCriteriaCopied(base: unknown, request: CopyRequest): Copied | { refused: 'view-gone' | 'not-defined' } {
	const file = mapOf(base);
	const views = listOf(file?.views) ?? [];
	const position = views.findIndex((entry) => mapOf(entry)?.name === request.view);
	const view = mapOf(views[position]);
	if (!file || !view) {
		return { refused: 'view-gone' };
	}
	const held = mapOf((listOf(file.quickFilters) ?? []).find((definition) => sameCaption(mapOf(definition)?.caption, request.caption)));
	const criteria = held?.criteria;
	// What the reader takes as criteria: an expression with something in it, or a group with something in it.
	if (!held || !(typeof criteria === 'string' ? criteria.trim() !== '' : Object.keys(mapOf(criteria) ?? {}).length > 0)) {
		return { refused: 'not-defined' };
	}
	const before = view.filters;
	const required = requiredBefore(before);
	const filters = { and: [...required, copyOf(criteria)] };
	// The filter stays where it was among the keys of the view; a view that had none gets it where Bases writes one, after the name.
	const entries = Object.entries(view).flatMap(([key, value]): [string, unknown][] => {
		if (key === 'filters') {
			return [[key, filters]];
		}
		return key === 'name' && !('filters' in view) ? [[key, value], ['filters', filters]] : [[key, value]];
	});
	return {
		caption: String(held.caption).trim(),
		at: required.length,
		before,
		base: { ...file, views: views.map((other, at) => (at === position ? Object.fromEntries(entries) : other)) },
	};
}

/** Discarding the copy of a quick filter that is being edited in a view. */
export interface DiscardRequest {
	/** The name of the view whose filter holds the copy. */
	view: string;
	/** Where the copy was put: which of the conditions the filter of the view requires, counted from 0. */
	at: number;
	/** The filter the view had of its own before the copy was put in, as the file held it then; undefined when its entry held none. */
	before: unknown;
}

/**
 * A base without the copy of a quick filter in the filter of one of its views: the condition where
 * the copy was put is taken out, whatever it was changed to since. When what the view then
 * requires is what its filter required before the copy was put in, the view gets that filter back
 * in the shape it had, or no filter when it had none; otherwise it goes on requiring what else it
 * requires now. Everything else is as it was given, in the order it was given. What was given is
 * not changed.
 *
 * Refused, with the base left as it is: `view-gone`, the base has no view of that name;
 * `copy-gone`, the filter of the view no longer requires all of a list of conditions with one at
 * that place. Which condition is the copy is not guessed.
 */
export function withCopyDiscarded(base: unknown, request: DiscardRequest): Changed | { refused: 'view-gone' | 'copy-gone' } {
	const file = mapOf(base);
	const views = listOf(file?.views) ?? [];
	const position = views.findIndex((entry) => mapOf(entry)?.name === request.view);
	const view = mapOf(views[position]);
	if (!file || !view) {
		return { refused: 'view-gone' };
	}
	const required = requiredBy(view.filters);
	if (!required || request.at < 0 || request.at >= required.length) {
		return { refused: 'copy-gone' };
	}
	const left = required.filter((_, at) => at !== request.at);
	const { before } = request;
	const restored = same(left, requiredBefore(before));
	// The filter stays where it is among the keys of the view; a view that had no filter before has none again.
	const entries = Object.entries(view).flatMap(([key, value]): [string, unknown][] => {
		if (key !== 'filters') {
			return [[key, value]];
		}
		if (!restored) {
			return [[key, { and: left }]];
		}
		return before === undefined ? [] : [[key, before]];
	});
	return { base: { ...file, views: views.map((other, at) => (at === position ? Object.fromEntries(entries) : other)) } };
}

/** Renaming a quick filter. */
export interface RenameRequest {
	/** The caption of the quick filter that is renamed. */
	caption: string;
	/** The caption it is to have. */
	to: string;
}

/** A base with one of its quick filters renamed. */
export interface Renamed extends Changed {
	/** The caption the quick filter had, as the base spelled it. */
	from: string;
	/** The caption it has now. */
	to: string;
}

/**
 * A base with one of its quick filters under another caption: where the base defines it, and in
 * every view that offers it, which goes on offering it in the same place, pinned or not as it
 * was. A view offers it where one of its choices names it by the caption the base spells it
 * with, letter for letter, which is how a choice is read. Everything else is as it was given, in
 * the order it was given. What was given is not changed.
 *
 * Refused, with the base left as it is: `no-caption`, the new caption has nothing in it;
 * `not-defined`, the base defines no quick filter with the caption that is to be renamed;
 * `same-caption`, the quick filter has the new caption already, letter for letter;
 * `caption-taken`, another quick filter of the base has the new caption, whatever its capitals.
 * Its own caption with other capitals is allowed.
 */
export function withQuickFilterRenamed(base: unknown, request: RenameRequest): Renamed | { refused: 'no-caption' | 'not-defined' | 'same-caption' | 'caption-taken' } {
	const to = request.to.trim();
	if (to === '') {
		return { refused: 'no-caption' };
	}
	const file = mapOf(base);
	const definitions = listOf(file?.quickFilters) ?? [];
	const defined = definitions.findIndex((definition) => sameCaption(mapOf(definition)?.caption, request.caption));
	const held = mapOf(definitions[defined]);
	if (!file || !held) {
		return { refused: 'not-defined' };
	}
	const from = String(held.caption);
	if (from === to) {
		return { refused: 'same-caption' };
	}
	if (another(definitions, defined, to) !== undefined) {
		return { refused: 'caption-taken' };
	}
	const views = listOf(file.views);
	return {
		from,
		to,
		base: {
			...file,
			quickFilters: definitions.map((other, at) => (at === defined ? { ...held, caption: to } : other)),
			...(views ? { views: views.map((view) => withChoices(view, (choices) => choices.map((choice) => (mapOf(choice)?.caption === from ? { ...mapOf(choice), caption: to } : choice)))) } : {}),
		},
	};
}

/** Deleting a quick filter. */
export interface DeleteRequest {
	/** The caption of the quick filter that is deleted. */
	caption: string;
}

/** A base with one of its quick filters deleted. */
export interface Deleted extends Changed {
	/** The caption the quick filter had, as the base spelled it. */
	caption: string;
}

/**
 * A base without one of its quick filters: it is not among the ones the base defines any more,
 * and no view offers it, where a view offered it as `withQuickFilterRenamed` tells. A list that
 * held nothing else stays, with nothing in it. Everything else is as it was given, in the order
 * it was given. What was given is not changed.
 *
 * Refused, with the base left as it is: `not-defined`, the base defines no quick filter with
 * that caption.
 */
export function withQuickFilterDeleted(base: unknown, request: DeleteRequest): Deleted | { refused: 'not-defined' } {
	const file = mapOf(base);
	const definitions = listOf(file?.quickFilters) ?? [];
	const defined = definitions.findIndex((definition) => sameCaption(mapOf(definition)?.caption, request.caption));
	const held = mapOf(definitions[defined]);
	if (!file || !held) {
		return { refused: 'not-defined' };
	}
	const caption = String(held.caption);
	const views = listOf(file.views);
	return {
		caption,
		base: {
			...file,
			quickFilters: definitions.filter((_, at) => at !== defined),
			...(views ? { views: views.map((view) => withChoices(view, (choices) => choices.filter((choice) => mapOf(choice)?.caption !== caption))) } : {}),
		},
	};
}

/** One view of a base, and a quick filter the base defines. */
export interface ChoiceRequest {
	/** The name of the view. */
	view: string;
	/** The caption of the quick filter, whatever its capitals. */
	caption: string;
}

/** All names shown when the draft opened and the subset chosen for this save. */
export interface Availability {
	all: string[];
	selected: string[];
}

/** Never offer a partial list or guess which of two identically named views is meant. */
export function viewNames(base: unknown): string[] {
	const names = new Set<string>();
	for (const entry of listOf(mapOf(base)?.views) ?? []) {
		const name = mapOf(entry)?.name;
		if (typeof name !== 'string' || !name.trim() || names.has(name)) return [];
		names.add(name);
	}
	return [...names];
}

function validChoice(entry: unknown): boolean {
	const choice = mapOf(entry);
	return typeof choice?.caption === 'string' && choice.caption.trim() !== '' &&
		(choice.pinned === undefined || typeof choice.pinned === 'boolean');
}

type AssignmentProblem = 'views-changed' | 'not-a-list';

/** Preserve every retained choice in place. Only creation can add a pin. */
function assignViews(file: Record<string, unknown>, caption: string, { all, selected }: Availability, pinHere?: string): Changed | { refused: AssignmentProblem } {
	const names = viewNames(file);
	const wanted = new Set(selected);
	if (!names.length || !same(names, all) || wanted.size !== selected.length || selected.some((name) => !names.includes(name))) {
		return { refused: 'views-changed' };
	}
	const current = listOf(file.views) ?? [];
	const views: unknown[] = [];
	for (const entry of current) {
		const view = mapOf(entry);
		const choices = listOf(view?.quickFilters ?? []);
		if (typeof view?.name !== 'string' || !choices?.every(validChoice)) return { refused: 'not-a-list' };
		const keep = choices.filter((choice) => mapOf(choice)?.caption !== caption);
		const offered = keep.length !== choices.length;
		const offer = wanted.has(view.name);
		if (offer === offered) {
			views.push(entry);
			continue;
		}
		const quickFilters = offer ? [...choices, { caption, pinned: view.name === pinHere }] : keep;
		views.push({ ...view, quickFilters });
	}
	return { base: views.every((view, at) => view === current[at]) ? file : { ...file, views } };
}

/** The audience shown before saving. References use the exact caption, just as readOffered does. */
export function viewsOffering(base: unknown, caption: string): string[] {
	const names: string[] = [];
	for (const entry of listOf(mapOf(base)?.views) ?? []) {
		const view = mapOf(entry);
		if (typeof view?.name !== 'string') continue;
		const choices = listOf(view.quickFilters) ?? [];
		if (choices.some((choice) => mapOf(choice)?.caption === caption)) names.push(view.name);
	}
	return names;
}

interface Revision {
	description?: string;
	original: QuickFilterDefinition;
	views: string[];
	criteria: Criteria;
}

function sameAudience(base: unknown, { original, views }: Revision): boolean {
	const affected = new Set(views);
	if (!affected.size || affected.size !== views.length) return false;
	const remaining = new Set(affected);
	const entries = listOf(mapOf(base)?.views) ?? [];
	for (const entry of entries) {
		const view = mapOf(entry);
		const choices = listOf(view?.quickFilters) ?? [];
		const count = choices.filter((choice) => mapOf(choice)?.caption === original.caption).length;
		const name = view?.name;
		if (typeof name === 'string' && affected.has(name)) {
			if (count !== 1 || !remaining.delete(name)) return false;
		} else if (count) return false;
	}
	return remaining.size === 0;
}

/** Leave unknown hand-written metadata intact. An explicit empty draft clears a text description. */
function reviseText(held: Record<string, unknown>, { description, original }: Revision): Record<string, unknown> | null {
	if (description === undefined) return held;
	const prior = held.description;
	const text = description.trim();
	if (prior !== undefined && typeof prior !== 'string') {
		return text || original.description ? null : held;
	}
	const current = prior?.trim() ?? '';
	if (current !== (original.description?.trim() ?? '')) return null;
	if (current === text) return held;
	const updated = { ...held };
	if (text) updated.description = text;
	else delete updated.description;
	return updated;
}

/** Refuse stale edits inside the change that Bases will save. */
export function withQuickFilterRevised(base: unknown, request: Revision, availability?: Availability): Changed | { refused: 'filter-changed' | AssignmentProblem | 'no-filter' | 'unchanged' } {
	const file = mapOf(base);
	const definitions = listOf(file?.quickFilters) ?? [];
	const { original } = request;
	const [held, ...others] = definitions.map(mapOf).filter((item) => sameCaption(item?.caption, original.caption));
	if (!file || !held || others.length || held.caption !== original.caption || !same(held.criteria, original.criteria)) {
		return { refused: 'filter-changed' };
	}
	if (!sameAudience(file, request)) return { refused: 'views-changed' };
	const criteria = criteriaOf(request.criteria);
	if (!criteria) return { refused: 'no-filter' };
	const described = reviseText(held, request);
	if (!described) return { refused: 'filter-changed' };
	const revised = same(criteria, criteriaOf(held.criteria)) ? described : { ...described, criteria };
	const updated = revised === held ? file : {
		...file, quickFilters: definitions.map((entry) => entry === held ? revised : entry),
	};
	const result = availability ? assignViews(updated, original.caption, availability) : { base: updated };
	if ('refused' in result) return result;
	return result.base === file ? { refused: 'unchanged' } : result;
}

/** A new definition must not bring a dangling reference in another view to life. */
function nameInUse(definitions: unknown[], views: unknown[], caption: string): boolean {
	const named = (entry: unknown) => sameCaption(mapOf(entry)?.caption, caption);
	return definitions.some(named) || views.some((view) => listOf(mapOf(view)?.quickFilters)?.some(named));
}

/** Create a definition from a private draft, leaving native filters intact. */
export function withQuickFilterCreated(base: unknown, request: ChoiceRequest & QuickFilterDefinition, availability?: Availability): Changed | { refused: Exclude<Refusal, 'filter-changed'> | 'views-changed' } {
	const caption = request.caption.trim();
	if (!caption) return { refused: 'no-caption' };
	const criteria = criteriaOf(request.criteria);
	if (!criteria) return { refused: 'no-filter' };

	const found = viewNamed(base, request.view);
	if (!found || found.views.some((entry, at) => at !== found.position && mapOf(entry)?.name === request.view)) {
		return { refused: 'view-gone' };
	}
	const { file } = found;
	const definitions = listOf(file.quickFilters ?? []);
	if (!definitions) return { refused: 'not-a-list' };
	if (nameInUse(definitions, found.views, caption)) return { refused: 'caption-taken' };

	const description = request.description?.trim();
	const definition = description ? { caption, criteria, description } : { caption, criteria };
	const updated = { ...file, quickFilters: [...definitions, definition] };
	return assignViews(updated, caption, availability ?? { all: viewNames(file), selected: [request.view] }, request.view);
}

/**
 * A base with one of its views no longer offering a quick filter: each choice the view makes of
 * it, where a choice names it by the caption the base spells it with, as `withQuickFilterRenamed`
 * tells, is taken out of the list of its choices. A list left with nothing in it stays, empty. The
 * quick filter stays defined, and offered by every other view that offers it. Everything else is
 * as it was given, in the order it was given. What was given is not changed.
 *
 * Refused, with the base left as it is: `view-gone`, the base has no view of that name;
 * `not-offered`, the base defines no quick filter with that caption, whatever its capitals, or
 * the view makes no choice of it.
 */
export function withChoiceRemoved(base: unknown, request: ChoiceRequest): Changed | { refused: 'view-gone' | 'not-offered' } {
	const found = choicesOfIt(base, request);
	if ('refused' in found) {
		return found;
	}
	const { view, choices, ofIt } = found;
	return { base: withViewAs(found, { ...view, quickFilters: choices.filter((choice) => !ofIt(choice)) }) };
}

/** One view of a base pinning a quick filter it offers, or no longer pinning it. */
export interface PinRequest extends ChoiceRequest {
	/** Whether the view is to pin the quick filter: keep a toggle for it at hand. */
	pinned: boolean;
}

/**
 * A base with one of its views pinning a quick filter it offers, or no longer pinning it: each
 * choice the view makes of it says so, `pinned: true` or `pinned: false`, in its place among the
 * choices and with whatever else it holds. Everything else is as it was given, in the order it
 * was given. What was given is not changed.
 *
 * Refused, with the base left as it is: `view-gone` and `not-offered`, as `withChoiceRemoved`
 * tells; `as-asked`, the view pins it already, or does not pin it, as was asked.
 */
export function withChoicePinned(base: unknown, request: PinRequest): Changed | { refused: 'view-gone' | 'not-offered' | 'as-asked' } {
	const found = choicesOfIt(base, request);
	if ('refused' in found) {
		return found;
	}
	const { view, choices, ofIt } = found;
	// A choice is pinned when it says `pinned: true`, and not pinned otherwise, as the reader takes it.
	if (choices.filter(ofIt).every((choice) => (mapOf(choice)?.pinned === true) === request.pinned)) {
		return { refused: 'as-asked' };
	}
	return { base: withViewAs(found, { ...view, quickFilters: choices.map((choice) => (ofIt(choice) ? { ...mapOf(choice), pinned: request.pinned } : choice)) }) };
}

/** A base with one of its views offering one more quick filter, and the caption the base spells that quick filter with. */
export interface Added extends Changed {
	caption: string;
}

/**
 * A base with one of its views offering a quick filter the base defines, not pinned: a choice of
 * it, by the caption the base spells it with and with `pinned: false`, comes after the choices the
 * view makes; a view with no list of choices gets one, after its other keys. Everything else is as
 * it was given, in the order it was given. What was given is not changed.
 *
 * Refused, with the base left as it is: `view-gone`, the base has no view of that name;
 * `not-defined`, the base defines no quick filter with that caption, whatever its capitals;
 * `offered-already`, the view makes a choice of it already; `not-a-list`, where the view keeps
 * its choices there is something else than a list.
 */
export function withChoiceAdded(base: unknown, request: ChoiceRequest): Added | { refused: 'view-gone' | 'not-defined' | 'offered-already' | 'not-a-list' } {
	const found = viewNamed(base, request.view);
	if (!found) {
		return { refused: 'view-gone' };
	}
	const caption = definedCaption(found.file, request.caption);
	if (caption === undefined) {
		return { refused: 'not-defined' };
	}
	const { view } = found;
	// A place that is there with nothing in it is an empty list.
	const choices = view.quickFilters == null ? [] : listOf(view.quickFilters);
	if (!choices) {
		return { refused: 'not-a-list' };
	}
	if (choices.some((choice) => mapOf(choice)?.caption === caption)) {
		return { refused: 'offered-already' };
	}
	return { caption, base: withViewAs(found, { ...view, quickFilters: [...choices, { caption, pinned: false }] }) };
}

/** A view of a base, found by its name: the base, the views it lists, and the entry of the view with its place among them. */
interface FoundView {
	file: Record<string, unknown>;
	views: unknown[];
	position: number;
	view: Record<string, unknown>;
}

/** The view a base lists under a name; nothing when it lists none. */
function viewNamed(base: unknown, name: string): FoundView | undefined {
	const file = mapOf(base);
	const views = listOf(file?.views) ?? [];
	const position = views.findIndex((entry) => mapOf(entry)?.name === name);
	const view = mapOf(views[position]);
	return file && view ? { file, views, position, view } : undefined;
}

/** A base with another entry in place of a view that was found in it, and everything else as it was. */
function withViewAs({ file, views, position }: FoundView, view: Record<string, unknown>): unknown {
	return { ...file, views: views.map((other, at) => (at === position ? view : other)) };
}

/** A view that was found, with its choices of quick filters and how to tell a choice of one quick filter. */
interface ChoicesOfIt extends FoundView {
	/** Every choice the view makes, in its order. */
	choices: unknown[];
	/** Whether a choice is one of the quick filter. */
	ofIt: (choice: unknown) => boolean;
}

/** The view of a base that a request names, with the choices it makes, when one of them is of the quick filter the request names. */
function choicesOfIt(base: unknown, request: ChoiceRequest): ChoicesOfIt | { refused: 'view-gone' | 'not-offered' } {
	const found = viewNamed(base, request.view);
	if (!found) {
		return { refused: 'view-gone' };
	}
	const caption = definedCaption(found.file, request.caption);
	const choices = listOf(found.view.quickFilters) ?? [];
	const ofIt = (choice: unknown): boolean => caption !== undefined && mapOf(choice)?.caption === caption;
	return choices.some(ofIt) ? { ...found, choices, ofIt } : { refused: 'not-offered' };
}

/** The caption, as the base spells it, of the quick filter a base defines with a caption, whatever its capitals; nothing when it defines none. */
function definedCaption(file: Record<string, unknown>, caption: string): string | undefined {
	const held = (listOf(file.quickFilters) ?? []).map((definition) => mapOf(definition)?.caption).find((one) => sameCaption(one, caption));
	return typeof held === 'string' ? held : undefined;
}

/** A view as a base lists it, with its choices of quick filters changed; as it is when it is no view, or keeps no list of choices. */
function withChoices(view: unknown, change: (choices: unknown[]) => unknown[]): unknown {
	const entry = mapOf(view);
	const choices = listOf(entry?.quickFilters);
	return entry && choices ? { ...entry, quickFilters: change(choices) } : view;
}

/**
 * The caption, as the base spells it, of a quick filter the base defines with a caption, whatever
 * its capitals, that is another than the one it defines with the caption `own`; nothing when
 * there is none. This is what renaming `own` to that caption would be refused for, as far as the
 * base given tells: the change finds out again in the base as it is when it is made.
 */
export function captionOfAnother(base: unknown, own: string, caption: string): string | undefined {
	const definitions = listOf(mapOf(base)?.quickFilters) ?? [];
	const held = another(
		definitions,
		definitions.findIndex((definition) => sameCaption(mapOf(definition)?.caption, own)),
		caption,
	);
	return typeof held === 'string' ? held.trim() : undefined;
}

/** The caption of the first of the quick filters a base defines, other than the one at a place among them, that has a caption, whatever its capitals. */
function another(definitions: unknown[], own: number, caption: string): unknown {
	return definitions.map((definition) => mapOf(definition)?.caption).find((held, at) => at !== own && sameCaption(held, caption));
}

/**
 * The caption, as the base spells it, of the quick filter a base already defines with a caption,
 * whatever its capitals; nothing when it defines none. This is what saving with that caption would
 * replace, as far as the base given tells: the change finds out again in the base as it is when it is made.
 */
export function captionTaken(base: unknown, caption: string): string | undefined {
	const held = (listOf(mapOf(base)?.quickFilters) ?? []).map((definition) => mapOf(definition)?.caption).find((one) => sameCaption(one, caption));
	return typeof held === 'string' ? held.trim() : undefined;
}

/** Something of the filter of a view that can be saved as a quick filter. */
export interface Savable {
	/** Which of the conditions the filter requires this is, counted from 0 among all it lists; null for the whole filter. */
	condition: number | null;
	/** What it holds, as the criteria of a quick filter. */
	criteria: Criteria;
}

/**
 * What of the filter of a view can be saved as a quick filter: the whole filter first, and, when
 * the filter requires all of several conditions and says nothing else, each of those conditions.
 * A filter that allows any of its conditions, or none, is not taken apart: one of its conditions
 * taken out would change what the view shows. Nothing for a filter that holds no condition at all.
 */
export function savableOf(filter: unknown): Savable[] {
	const whole = criteriaOf(filter);
	if (whole === undefined) {
		return [];
	}
	const conditions = (requiredBy(filter) ?? []).flatMap((condition, at) => {
		const criteria = criteriaOf(condition);
		return criteria === undefined ? [] : [{ condition: at, criteria }];
	});
	return [{ condition: null, criteria: whole }, ...(conditions.length > 1 ? conditions : [])];
}

/**
 * What a view requires by its filter, as the conditions a copy is put after: the conditions of a
 * filter that requires all of them, or its filter as one condition, when it asks anything.
 */
function requiredBefore(filter: unknown): unknown[] {
	return requiredBy(filter) ?? (criteriaOf(filter) === undefined ? [] : [filter]);
}

/** The conditions a filter requires all of, when that is all it says: the list of a group that has `and` and no other key. */
function requiredBy(filter: unknown): unknown[] | undefined {
	const group = mapOf(filter);
	const keys = Object.keys(group ?? {});
	return group && keys.length === 1 && keys[0] === 'and' ? listOf(group.and) : undefined;
}

/**
 * What a filter of a view holds, as the criteria of a quick filter: the filter itself, as its file
 * writes it. A filter that requires all of one condition is that condition. Nothing when the filter
 * holds no condition at all.
 */
export function criteriaOf(filter: unknown): Criteria | undefined {
	if (typeof filter === 'string') {
		return filter.trim() === '' ? undefined : filter;
	}
	const group = mapOf(filter);
	if (!group) {
		return undefined;
	}
	const keys = Object.keys(group);
	const required = requiredBy(group);
	if (required?.length === 1) {
		return criteriaOf(required[0]);
	}
	// A group with no condition in any of its lists asks nothing of a note.
	const asksSomething = keys.some((key) => (listOf(group[key]) ?? [group[key]]).some((condition) => criteriaOf(condition) !== undefined));
	return asksSomething ? group : undefined;
}

/** Whether a caption a file holds names the same quick filter as another: captions are told apart without regard to capitals. */
function sameCaption(held: unknown, caption: string): boolean {
	return typeof held === 'string' && held.trim().toLowerCase() === caption.trim().toLowerCase();
}

/** Whether two values read from a file hold the same: the same text, number or the like, or lists and maps of the same. */
function same(one: unknown, other: unknown): boolean {
	const [list, otherList] = [listOf(one), listOf(other)];
	if (list || otherList) {
		return !!list && !!otherList && list.length === otherList.length && list.every((item, at) => same(item, otherList[at]));
	}
	const [map, otherMap] = [mapOf(one), mapOf(other)];
	if (map || otherMap) {
		const keys = Object.keys(map ?? {});
		return !!map && !!otherMap && keys.length === Object.keys(otherMap).length && keys.every((key) => key in otherMap && same(map[key], otherMap[key]));
	}
	return one === other;
}

/** A value read from a file, once more: lists and maps of its own, holding the same. Nothing of it is shared with the value given. */
function copyOf(value: unknown): unknown {
	const list = listOf(value);
	if (list) {
		return list.map(copyOf);
	}
	const map = mapOf(value);
	return map ? Object.fromEntries(Object.entries(map).map(([key, held]) => [key, copyOf(held)])) : value;
}

/** A value read from a file, as a map of keys to values; nothing when it is not a map. */
function mapOf(value: unknown): Record<string, unknown> | undefined {
	return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

/** A value read from a file, as a list; nothing when it is not a list. */
function listOf(value: unknown): unknown[] | undefined {
	return Array.isArray(value) ? (value as unknown[]) : undefined;
}
