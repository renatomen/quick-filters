import { Modal, Notice, Platform, type App } from 'obsidian';
import type { Capture, DraftResult } from '../bases/draft';
import type { ViewHandle } from '../bases/locator';
import type { Criteria, QuickFilterDefinition } from '../definitions/model';

type Create = (caption: string, criteria: Criteria) => Promise<string | null>;

interface Draft {
	view: ViewHandle;
	others: Criteria[];
	mode: { chosen: QuickFilterDefinition } | { create: Create };
	closed: () => void;
}

export class Preview extends Modal {
	private dispose?: () => void;
	private capture?: Capture;

	constructor(app: App, private readonly draft: Draft) {
		super(app);
	}

	override onOpen(): void {
		this.modalEl.addClass('quick-filters-preview');
		const { mode, view, others } = this.draft;
		const { contentEl } = this;
		const chosen = 'chosen' in mode ? mode.chosen : null;
		this.setTitle(chosen ? `Preview · ${chosen.caption}` : 'New quick filter');
		const name = chosen ? null : nameField(contentEl);
		contentEl.createDiv({
			cls: 'setting-item-description',
			text: chosen ? 'Try changes here. Your view and saved filter stay as they are.'
				: `Pinned in “${view.viewName}” only. Starts switched off.`,
		});

		const mobile = Platform.isMobile;
		const shell = contentEl.createDiv({ cls: 'menu quick-filters-builder' });
		shell.toggleClass('mod-sheet', mobile);
		const container = shell.createDiv();
		const matches = contentEl.createDiv({ cls: 'quick-filters-matches' });
		const status = matches.createDiv({ attr: { role: 'status' } });
		const list = matches.createEl('ul');
		matches.createDiv({
			cls: 'setting-item-description',
			text: `Completed conditions in “${view.viewName}” with other active filters, before search and row limits.`,
		});
		const error = contentEl.createDiv({ cls: 'quick-filters-problem', attr: { role: 'alert' } });
		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		buttons.createEl('button', { text: 'Cancel' }).onclick = () => this.close();
		try {
			this.dispose = view.preview({
				container, scrollEl: contentEl, mobile, criteria: chosen?.criteria ?? null, others,
				show: (result) => showMatches(status, list, result),
				ready: (capture) => { this.capture = capture; },
			});
			if (name && 'create' in mode) this.offerCreate(name, buttons, error, mode.create);
		} catch {
			shell.remove();
			status.setText('Preview is unavailable in this view.');
		}
	}

	private offerCreate(name: HTMLInputElement, buttons: HTMLElement, error: HTMLElement, create: Create): void {
		const save = buttons.createEl('button', { cls: 'mod-cta', text: 'Create' });
		const submit = async () => {
			if (!this.capture || save.disabled) return;
			const caption = name.value.trim();
			if (!caption) {
				name.focus();
				error.setText('Enter a name for this quick filter.');
				return;
			}
			const result = this.capture();
			if ('message' in result) {
				error.setText(result.message);
				return;
			}
			save.disabled = true;
			this.contentEl.inert = true;
			try {
				const problem = await create(caption, result.criteria);
				this.finishCreate(problem, error);
			} finally {
				this.contentEl.inert = false;
				save.disabled = false;
			}
		};
		save.onclick = () => void submit();
	}

	private finishCreate(problem: string | null, error: HTMLElement): void {
		if (!this.capture) {
			if (problem) new Notice(problem);
			return;
		}
		if (problem) error.setText(problem);
		else this.close();
	}

	override onClose(): void {
		this.capture = undefined;
		try {
			this.dispose?.();
		} finally {
			this.contentEl.empty();
			this.draft.closed();
		}
	}
}

function nameField(content: HTMLElement): HTMLInputElement {
	const label = content.createEl('label', { cls: 'quick-filters-name', text: 'Name' });
	return label.createEl('input', { type: 'text', placeholder: 'e.g. Low priority' });
}

function showMatches(status: HTMLElement, list: HTMLElement, result: DraftResult): void {
	list.empty();
	if ('message' in result) {
		status.setText(result.message);
		return;
	}
	const { count, names } = result;
	const more = count > names.length ? ` · Showing ${names.length}` : '';
	status.setText(`${count} ${count === 1 ? 'match' : 'matches'}${more}`);
	for (const name of names) list.createEl('li', { text: name });
}
