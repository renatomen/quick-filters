import { Modal, Notice, Platform, type App } from 'obsidian';
import type { Capture, DraftResult } from '../bases/draft';
import type { ViewHandle } from '../bases/locator';
import type { Criteria, QuickFilterDefinition } from '../definitions/model';

type Create = (caption: string, criteria: Criteria) => Promise<string | null>;

interface Draft {
	view: ViewHandle;
	others: Criteria[];
	edit?: {
		original: QuickFilterDefinition;
		views: string[];
		active: boolean;
		save: (criteria: Criteria) => Promise<string | null>;
	};
	create: Create;
	closed: () => void;
}

export class Preview extends Modal {
	private dispose?: () => void;
	private capture?: Capture;
	private includeOriginal?: () => void;

	constructor(app: App, private readonly draft: Draft) {
		super(app);
	}

	override onOpen(): void {
		this.modalEl.addClass('quick-filters-preview');
		const { edit, view, others } = this.draft;
		const { contentEl } = this;
		const heading = contentEl.createDiv();
		this.setTitle(edit ? `Edit · ${edit.original.caption}` : 'New quick filter');
		if (edit) showAudience(heading, edit.views);

		const mobile = Platform.isMobile;
		const shell = contentEl.createDiv({ cls: 'menu quick-filters-builder' });
		shell.toggleClass('mod-sheet', mobile);
		const container = shell.createDiv();
		const matches = contentEl.createDiv({ cls: 'quick-filters-matches' });
		const status = matches.createDiv({ attr: { role: 'status' } });
		const list = matches.createEl('ul');
		matches.createDiv({
			cls: 'setting-item-description',
			text: `Completed conditions in “${view.viewName}” with active filters, before search and row limits.`,
		});
		const error = contentEl.createDiv({ cls: 'quick-filters-problem', attr: { role: 'alert' } });
		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		buttons.createEl('button', { cls: 'quick-filters-cancel', text: 'Cancel' }).onclick = () => this.close();
		try {
			this.dispose = view.preview({
				container, scrollEl: contentEl, mobile, criteria: edit?.original.criteria ?? null, others,
				show: (result) => showMatches(status, list, result),
				ready: (capture, includeOriginal) => {
					this.capture = capture;
					this.includeOriginal = includeOriginal;
				},
			});
			if (this.capture) this.actions(heading, buttons, error);
		} catch {
			shell.remove();
			status.setText('Preview is unavailable in this view.');
		}
	}

	private actions(heading: HTMLElement, buttons: HTMLElement, error: HTMLElement): void {
		const { edit, view, create } = this.draft;
		const startNew = () => {
			this.setTitle('New quick filter');
			heading.empty();
			error.empty();
			const name = nameField(heading);
			heading.createDiv({
				cls: 'setting-item-description',
				text: `Pinned in “${view.viewName}” only. Starts switched off.`,
			});
			const save = buttons.createEl('button', { cls: 'mod-cta', text: 'Create' });
			save.onclick = () => {
				const caption = name.value.trim();
				if (!caption) {
					name.focus();
					error.setText('Enter a name for this quick filter.');
					return;
				}
				void this.submit(save, error, (criteria) => create(caption, criteria));
			};
			name.focus();
		};
		if (!edit) {
			startNew();
			return;
		}
		const fork = buttons.createEl('button', { cls: 'quick-filters-fork', text: 'Save as new' });
		const save = buttons.createEl('button', {
			cls: 'mod-cta quick-filters-save-shared',
			text: edit.views.length > 1 ? `Save for ${edit.views.length} views` : 'Save changes',
		});
		save.onclick = () => void this.submit(save, error, edit.save);
		fork.onclick = () => {
			if (edit.active) this.includeOriginal?.();
			fork.remove();
			save.remove();
			startNew();
		};
	}

	private async submit(save: HTMLButtonElement, error: HTMLElement, commit: (criteria: Criteria) => Promise<string | null>): Promise<void> {
		if (!this.capture || save.disabled) return;
		const result = this.capture();
		if ('message' in result) {
			error.setText(result.message);
			return;
		}
		save.disabled = true;
		this.contentEl.inert = true;
		try {
			this.finishSave(await commit(result.criteria), error);
		} finally {
			this.contentEl.inert = false;
			save.disabled = false;
		}
	}

	private finishSave(problem: string | null, error: HTMLElement): void {
		if (!this.capture) {
			if (problem) new Notice(problem);
			return;
		}
		if (problem) error.setText(problem);
		else this.close();
	}

	override onClose(): void {
		this.capture = undefined;
		this.includeOriginal = undefined;
		try {
			this.dispose?.();
		} finally {
			this.contentEl.empty();
			this.draft.closed();
		}
	}
}

function showAudience(heading: HTMLElement, views: string[]): void {
	heading.createDiv({ cls: 'setting-item-description', text: 'Saving updates this filter wherever it’s used. Active results may change.' });
	const list = heading.createEl('ul', { cls: 'quick-filters-audience', attr: { 'aria-label': 'Used in' } });
	for (const view of views) list.createEl('li', { text: view });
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
