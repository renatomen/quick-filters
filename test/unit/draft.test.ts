import { describe, expect, it, vi } from 'vitest';
import { preview, type DraftOptions } from '../../src/bases/draft';
import type { BasesController, BasesEntry } from '../../src/bases/internals';

function fixture() {
	const show = vi.fn();
	const clear = vi.fn();
	const display = vi.fn();
	const options: DraftOptions = {
		container: { append: vi.fn(), addClass: vi.fn(), empty: vi.fn() } as unknown as HTMLElement,
		scrollEl: {} as HTMLElement,
		mobile: false, criteria: 'high', others: [], show,
	};
	class Section {
		root = { serialize: () => options.criteria };
		sectionEl = {};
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
		static parse({ filters }: { filters: string }) {
			if (typeof filters !== 'string') throw new Error('Unknown group');
			return { filters: { hasError: () => filters === 'invalid', test: () => true } };
		}
	}
	const controller = {
		app: {}, query: new Query(), viewName: 'Open', viewContainerEl: { isConnected: true },
		filterMenu: { viewSection: new Section(), filterEditor: new Editor() },
		getViewConfig: vi.fn(), getProperties: vi.fn(), evaluateProperty: vi.fn(),
		getWidgetForProperty: vi.fn(), getEditorLanguageSupport: vi.fn(),
	} as unknown as BasesController;
	return { controller, options, show, clear, display, change: (value: string | null) => change([value]) };
}

describe('Independent conditions in Bases', () => {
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
