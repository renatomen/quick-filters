import { Platform, renderResults, setIcon, type FuzzyMatch } from 'obsidian';
import type { QuickFilterDefinition } from '../definitions/model';
import { filterOnOneLine } from '../definitions/reader';

interface Actions {
	inspect(): void;
	add(): void;
	switch(): void;
	pin(): void;
	menu(button: HTMLElement): void;
}

/** A missing pin state means the filter is in the base only. */
export function drawCard(row: HTMLElement, { item, match }: FuzzyMatch<QuickFilterDefinition>, pinned: boolean | undefined, actions: Actions): void {
	const local = pinned !== undefined;
	row.addClass('mod-complex', 'quick-filters-row', 'quick-filters-card');
	const body = row.createDiv('suggestion-content');
	const title = body.createDiv('suggestion-title');
	renderResults(title, item.caption, match);
	body.createDiv({ cls: 'quick-filters-summary', text: item.description || filterOnOneLine(item.criteria) });
	const origin = body.createDiv('quick-filters-origin');
	showOrigin(origin, local);
	const beside = row.createDiv('suggestion-aux');
	row.onclick = (event) => {
		event.stopPropagation();
		actions.inspect();
	};
	if (!local) {
		const add = beside.createEl('button', { cls: 'quick-filters-add', text: 'Add', attr: { 'aria-label': `Add ${item.caption} to this view` } });
		add.onclick = (event) => {
			event.stopPropagation();
			actions.add();
		};
		return;
	}
	const state = beside.createEl('button', { cls: 'quick-filters-row-state', attr: { 'aria-label': `Switch ${item.caption}` } });
	state.onclick = (event) => {
		event.stopPropagation();
		actions.switch();
	};
	const pin = beside.createEl('button', { cls: 'clickable-icon quick-filters-pin' });
	setIcon(pin, 'pin');
	pin.onclick = (event) => {
		event.stopPropagation();
		actions.pin();
	};
	const menu = beside.createEl('button', {
		cls: 'clickable-icon quick-filters-row-actions',
		attr: { 'aria-label': `Actions for ${item.caption}`, 'aria-haspopup': 'menu' },
	});
	setIcon(menu, 'more-horizontal');
	menu.onclick = (event) => {
		event.stopPropagation();
		actions.menu(menu);
	};
}

export function showChoice(row: HTMLElement, caption: string, pinned: boolean | undefined, saving: boolean): void {
	const pin = row.querySelector<HTMLButtonElement>('.quick-filters-pin');
	if (pin) {
		pin.disabled = saving;
		const menu = row.querySelector<HTMLButtonElement>('.quick-filters-row-actions');
		if (menu) menu.disabled = saving;
		pin.setAttribute('aria-label', `${pinned ? 'Unpin' : 'Pin'} ${caption}`);
		pin.setAttribute('aria-pressed', String(pinned));
		return;
	}
	const add = row.querySelector<HTMLButtonElement>('.quick-filters-add');
	if (!add) return;
	add.disabled = saving || pinned !== undefined;
	if (pinned === undefined) return;
	add.setText('Added');
	add.setAttribute('aria-label', `${caption} added to this view`);
	const origin = row.querySelector<HTMLElement>('.quick-filters-origin');
	if (origin) showOrigin(origin, true);
}

function showOrigin(origin: HTMLElement, local: boolean): void {
	origin.empty();
	setIcon(origin, local ? 'layout-list' : 'database');
	origin.appendText(local ? 'This view' : 'Base');
}

export interface Inspection {
	views: string[];
	unavailable: string | null;
	open: (mode: 'edit' | 'duplicate') => void;
}

/** Keep a single inspector attached to its card or to the side of the open prompt. */
export class Inspector {
	private current?: HTMLElement;
	private refreshActions?: () => void;
	private readonly panel = createDiv({ cls: 'quick-filters-query', attr: { 'aria-live': 'polite' } });
	private readonly wide: MediaQueryList;

	constructor(private readonly prompt: HTMLElement, private readonly details: (caption: string) => Inspection) {
		this.wide = prompt.win.matchMedia('(min-width: 940px)');
		this.panel.onclick = (event) => event.stopPropagation();
	}

	private readonly place = () => {
		if (this.current) (!Platform.isMobile && this.wide.matches ? this.prompt : this.current).append(this.panel);
	};

	inspect(row: HTMLElement, { caption, criteria, description }: QuickFilterDefinition): void {
		const collapse = this.current === row;
		this.clear();
		if (collapse) return;
		this.current = row;
		row.addClass('is-inspecting');
		this.panel.empty();
		this.panel.createDiv({ cls: 'quick-filters-query-title', text: caption });
		if (description) this.panel.createEl('p', { text: description });
		this.drawActions(caption);
		this.panel.createDiv({ cls: 'setting-item-description', text: 'Query' });
		this.panel.createEl('code', { text: typeof criteria === 'string' ? criteria : JSON.stringify(criteria, null, 2) });
		this.wide.addEventListener('change', this.place);
		this.place();
		row.scrollIntoView({ block: 'nearest' });
	}

	private drawActions(caption: string): void {
		const actions = this.panel.createDiv({ cls: 'quick-filters-inspect-actions' });
		const buttons = (['edit', 'duplicate'] as const).map((mode) => {
			const button = actions.createEl('button', {
				cls: `quick-filters-inspect-${mode}`,
				text: mode === 'edit' ? 'Edit' : 'Duplicate',
			});
			button.onclick = () => this.details(caption).open(mode);
			return button;
		});
		const reason = this.panel.createDiv({ cls: 'setting-item-description' });
		this.panel.createDiv({ cls: 'setting-item-description', text: 'Available in' });
		const where = this.panel.createDiv({ cls: 'quick-filters-where' });
		this.refreshActions = () => {
			const { views, unavailable } = this.details(caption);
			for (const button of buttons) button.disabled = unavailable !== null;
			reason.setText(unavailable ?? '');
			where.setText(views.length ? views.join(', ') : 'Base only');
		};
		this.refresh();
	}

	refresh(): void {
		this.refreshActions?.();
	}

	clear(): void {
		this.current?.removeClass('is-inspecting');
		this.current = undefined;
		this.refreshActions = undefined;
		this.panel.remove();
		this.wide.removeEventListener('change', this.place);
	}
}
