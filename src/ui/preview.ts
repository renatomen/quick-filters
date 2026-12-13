import { Modal, Notice, Platform, type App } from 'obsidian';
import type { Capture, DraftResult } from '../bases/draft';
import type { ViewHandle } from '../bases/locator';
import type { Criteria, QuickFilterDefinition } from '../definitions/model';
import type { DraftDetails } from '../authoring/create';
import { chooseViews } from './availability';

type Create = (caption: string, details: DraftDetails) => Promise<string | null>;

interface Draft {
	view: ViewHandle;
	all: string[];
	others: Criteria[];
	copy?: QuickFilterDefinition;
	edit?: {
		original: QuickFilterDefinition;
		views: string[];
		active: boolean;
		save: (details: DraftDetails) => Promise<string | null>;
	};
	create: Create;
	closed: () => void;
}

export class Preview extends Modal {
	private readonly seed?: QuickFilterDefinition;
	private dispose?: () => void;
	private capture?: Capture;
	private includeOriginal?: () => void;

	constructor(app: App, private readonly draft: Draft) {
		super(app);
		this.seed = draft.edit?.original ?? draft.copy;
	}

	override onOpen(): void {
		this.modalEl.addClass('quick-filters-preview');
		const { edit, view, others } = this.draft;
		const { contentEl } = this;
		const heading = contentEl.createDiv();
		this.setTitle(edit ? `Edit · ${edit.original.caption}` : 'New quick filter');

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
		const scope = contentEl.createDiv({ cls: 'quick-filters-scope' });
		const error = contentEl.createDiv({ cls: 'quick-filters-problem', attr: { role: 'alert' } });
		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		buttons.createEl('button', { cls: 'quick-filters-cancel', text: 'Cancel' }).onclick = () => this.close();
		try {
			this.dispose = view.preview({
				container, scrollEl: contentEl, mobile, criteria: this.seed?.criteria ?? null, others,
				show: (result) => showMatches(status, list, result),
				ready: (capture, includeOriginal) => {
					this.capture = capture;
					this.includeOriginal = includeOriginal;
				},
			});
			if (this.capture) this.actions(heading, scope, buttons, error);
		} catch {
			shell.remove();
			status.setText('Preview is unavailable in this view.');
		}
	}

	private actions(heading: HTMLElement, scope: HTMLElement, buttons: HTMLElement, error: HTMLElement): void {
		const { edit, view, create, all } = this.draft;
		const label = createEl('label', { cls: 'quick-filters-about', text: 'Description (optional)' });
		heading.after(label);
		const description = label.createEl('textarea', {
			cls: 'quick-filters-description', placeholder: 'When would you use this filter?', attr: { rows: 2 },
		});
		description.value = this.seed?.description ?? '';
		const startNew = () => {
			this.setTitle('New quick filter');
			heading.empty();
			error.empty();
			const name = nameField(heading);
			const choice = chooseViews(scope, all, view.viewName);
			const save = buttons.createEl('button', { cls: 'mod-cta', text: 'Create' });
			save.onclick = () => {
				const caption = name.value.trim();
				if (!caption) {
					name.focus();
					error.setText('Enter a name for this quick filter.');
					return;
				}
				void this.submit(save, error, (criteria) => create(caption, { criteria, description: description.value, availability: choice }));
			};
			name.focus();
		};
		if (!edit) {
			startNew();
			return;
		}
		const fork = buttons.createEl('button', { cls: 'quick-filters-fork', text: 'Save as new' });
		const save = buttons.createEl('button', { cls: 'mod-cta quick-filters-save-shared' });
		const choice = chooseViews(scope, all, view.viewName, { previous: edit.views, save });
		save.onclick = () => void this.submit(save, error, (criteria) => edit.save({ criteria, description: description.value, availability: choice }));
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
