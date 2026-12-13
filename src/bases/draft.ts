import type { Criteria } from '../definitions/model';
import { canEvaluate, parse, readCriteria, type EntryTest } from './evaluator';
import type { BasesController, BasesEntry, BasesFilter, BasesQuery } from './internals';

export type DraftResult = { count: number; names: string[] } | { message: string };

export interface DraftOptions {
	container: HTMLElement;
	scrollEl: HTMLElement;
	mobile: boolean;
	criteria: Criteria;
	/** Other valid quick filters active in this place. */
	others: Criteria[];
	show: (result: DraftResult) => void;
}

interface Section {
	sectionEl: HTMLElement;
	root: { serialize(): Criteria | null };
}

interface Editor {
	updateQuery(changed: (values: (Criteria | null)[]) => void, filters: BasesFilter[]): void;
	display(): void;
	clearSpringLoad(): void;
	saveFn: unknown;
}

/** The native menu has one section for the base and one for the view. Borrow only their constructors. */
interface FilterMenu {
	viewSection: Section & { constructor: new (name: string, icon: string, collapsed: boolean) => Section };
	filterEditor: Editor & {
		constructor: new (context: ReturnType<typeof lookups>, host: () => { isSheet: boolean; scrollEl: HTMLElement }, sections: Section[]) => Editor;
	};
}

function lookups(controller: BasesController) {
	return {
		app: controller.app,
		getViewConfig: controller.getViewConfig.bind(controller),
		getProperties: controller.getProperties.bind(controller),
		evaluateProperty: controller.evaluateProperty.bind(controller),
		getWidgetForProperty: controller.getWidgetForProperty.bind(controller),
		getEditorLanguageSupport: controller.getEditorLanguageSupport.bind(controller),
	};
}

const EXAMPLES = 6;
const INVALID = { message: 'Check the conditions to see matches.' };

function startingFilter(query: BasesQuery, criteria: Criteria): BasesFilter | null {
	try {
		return parse(query, structuredClone(criteria)).filters;
	} catch {
		return null;
	}
}

function matches(query: BasesQuery, criteria: Criteria | null, entries: BasesEntry[], others: EntryTest[]): DraftResult {
	if (!criteria) return { message: 'Complete a condition to see matches.' };
	try {
		const { filters } = parse(query, criteria);
		if (filters.hasError()) return INVALID;
		const names: string[] = [];
		let count = 0;
		for (const entry of entries) {
			if (filters.test(entry) && others.every((test) => test(entry))) {
				count++;
				if (names.length < EXAMPLES) names.push(entry.file.basename);
			}
		}
		return { count, names };
	} catch {
		return INVALID;
	}
}

/** A fresh section with a private change callback. Never call the live menu's updateQuery, which saves. */
export function preview(controller: BasesController, options: DraftOptions, entries: () => BasesEntry[]): () => void {
	const { query, viewName } = controller;
	const menu = controller.filterMenu as FilterMenu | undefined;
	if (!query || !menu?.viewSection || !menu.filterEditor || !canEvaluate(query, entries())) {
		throw new Error('Preview is unavailable here.');
	}

	const initial = startingFilter(query, options.criteria);
	if (!initial) {
		options.show(INVALID);
		return () => options.container.empty();
	}
	const others = options.others.map((rule) => readCriteria(query, rule));
	const section = new menu.viewSection.constructor('Conditions', '', false);
	if (!section.sectionEl || section.sectionEl === menu.viewSection.sectionEl) {
		throw new Error('Cannot open independent conditions.');
	}
	const host = { isSheet: options.mobile, scrollEl: options.scrollEl };
	const editor = new menu.filterEditor.constructor(lookups(controller), () => host, [section]);
	if (editor === menu.filterEditor || typeof editor.clearSpringLoad !== 'function') {
		throw new Error('Cannot open an independent editor.');
	}

	let closed = false;
	function close(): void {
		if (closed) return;
		closed = true;
		editor.saveFn = null;
		editor.clearSpringLoad();
	}
	const refresh = ([value]: (Criteria | null)[]): void => {
		if (closed) return;
		if (controller.query !== query || controller.viewName !== viewName || !controller.viewContainerEl.isConnected) {
			options.show({ message: 'The view changed. Reopen the preview.' });
			return;
		}
		options.show(matches(query, value ?? null, entries(), others));
	};
	try {
		options.container.addClass('bases-filter-page');
		options.container.append(section.sectionEl);
		editor.updateQuery(refresh, [initial]);
		editor.display();
		refresh([section.root.serialize()]);
		return close;
	} catch (error) {
		close();
		throw error;
	}
}
