import { describe, expect, it, vi } from 'vitest';
import { preview, type Capture, type DraftOptions } from '../../src/bases/draft';
import type { BasesController, BasesEntry } from '../../src/bases/internals';

function fixture() {
	const show = vi.fn();
	const clear = vi.fn();
	const display = vi.fn();
	let capture: Capture | undefined;
	const rows = [1];
	const options: DraftOptions = {
		container: { append: vi.fn(), addClass: vi.fn(), empty: vi.fn() } as unknown as HTMLElement,
		scrollEl: {} as HTMLElement,
		mobile: false, criteria: 'high', others: [], show,
		ready: (read) => { capture = read; },
	};
	class Section {
		root = { serialize: () => options.criteria };
		sectionEl = { querySelectorAll: () => rows };
	}
	let change: (values: (string | null)[]) => void;
	class Editor {
		saveFn: unknown;
		clearSpringLoad = clear;
		display = display;
		updateQuery(fn: typeof change) {
			this.saveFn = fn;
			change = fn;
		}
	}
	class Query {
		static parse({ filters }: { filters: string | Record<string, unknown> }) {
			if (typeof filters !== 'string' && 'all' in filters) throw new Error('Unknown group');
			return { filters: { hasError: () => filters === 'invalid', test: () => true } };
		}
	}
	const controller = {
		app: {}, query: new Query(), viewName: 'Open', viewContainerEl: { isConnected: true },
		filterMenu: { viewSection: new Section(), filterEditor: new Editor() },
		getViewConfig: vi.fn(), getProperties: vi.fn(), evaluateProperty: vi.fn(),
		getWidgetForProperty: vi.fn(), getEditorLanguageSupport: vi.fn(),
	} as unknown as BasesController;
	return { controller, options, show, clear, display, rows, capture: () => capture?.(), change: (value: string | null) => change([value]) };
}

describe('Independent conditions in Bases', () => {
	it('should preserve the original spelling when the editor normalizes an untouched expression', () => {
		const { controller, options, display, capture } = fixture();
		options.criteria = 'priority=="high"';
		display.mockImplementation(() => { options.criteria = { and: ['priority == "high"'] }; });
		const close = preview(controller, options, () => []);
		expect(capture()).toEqual({ criteria: 'priority=="high"' });
		close();
	});

	it('should start blank and read the latest native conditions on Create', () => {
		const { controller, options, capture, rows } = fixture();
		options.criteria = null;
		const close = preview(controller, options, () => []);
		expect(capture()).toHaveProperty('message');
		rows.push(2);
		const conditions = ['low'];
		options.criteria = { and: ['high', { or: conditions }] };
		const saved = capture();
		conditions.push('medium');
		expect(saved).toEqual({ criteria: { and: ['high', { or: ['low'] }] } });
		close();
		expect(capture()).toHaveProperty('message');
	});

	it('should refuse an omitted row until it is removed', () => {
		const { controller, options, capture, rows } = fixture();
		const close = preview(controller, options, () => []);
		rows.push(2);
		expect(capture()).toHaveProperty('message');
		rows.pop();
		expect(capture()).toEqual({ criteria: 'high' });
		close();
	});

	it('should refuse invalid criteria, empty nested groups and a stale source', () => {
		const { controller, options, capture } = fixture();
		const close = preview(controller, options, () => []);
		options.criteria = 'invalid';
		expect(capture()).toHaveProperty('message');
		options.criteria = { and: ['high', { or: [] }] };
		expect(capture()).toHaveProperty('message');
		options.criteria = 'high';
		controller.viewName = 'All';
		expect(capture()).toHaveProperty('message');
		close();
	});

	it('should explain a malformed saved group without starting an editor', () => {
		const { controller, options, show, display } = fixture();
		options.criteria = { all: ['high'] };
		const close = preview(controller, options, () => []);
		expect(show).toHaveBeenCalledWith({ message: 'Check the conditions to see matches.' });
		expect(display).not.toHaveBeenCalled();
		close();
	});

	it('should decline a view without the native editor', () => {
		const { controller, options, show } = fixture();
		controller.filterMenu = {};
		expect(() => preview(controller, options, () => [])).toThrow('Preview is unavailable here.');
		expect(show).not.toHaveBeenCalled();
	});

	it('should release the draft if native rendering fails', () => {
		const { controller, options, display, clear } = fixture();
		display.mockImplementation(() => { throw new Error('No editor'); });
		expect(() => preview(controller, options, () => [])).toThrow('No editor');
		expect(clear).toHaveBeenCalledOnce();
	});

	it('should count every match and show at most six names', () => {
		const { controller, options, show } = fixture();
		const entries = Array.from({ length: 8 }, (_, i) => ({ file: { basename: String(i) } } as BasesEntry));
		const close = preview(controller, options, () => entries);
		expect(show).toHaveBeenLastCalledWith({ count: 8, names: ['0', '1', '2', '3', '4', '5'] });
		close();
	});

	it('should distinguish an unfinished condition and a broken expression from no matches', () => {
		const { controller, options, change, show } = fixture();
		const close = preview(controller, options, () => []);
		expect(show).toHaveBeenLastCalledWith({ count: 0, names: [] });
		change(null);
		expect(show).toHaveBeenLastCalledWith({ message: 'Complete a condition to see matches.' });
		change('invalid');
		expect(show).toHaveBeenLastCalledWith({ message: 'Check the conditions to see matches.' });
		close();
	});

	it('should stop previewing when the original view goes away and ignore changes after close', () => {
		const { controller, options, change, show, clear } = fixture();
		const close = preview(controller, options, () => []);
		controller.viewName = 'All';
		change('low');
		expect(show).toHaveBeenLastCalledWith({ message: 'The view changed. Reopen the preview.' });
		close();
		show.mockClear();
		change('high');
		expect(show).not.toHaveBeenCalled();
		expect(clear).toHaveBeenCalledOnce();
	});
});
