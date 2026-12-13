import { Modal, Platform, type App } from 'obsidian';
import type { DraftResult } from '../bases/draft';
import type { ViewHandle } from '../bases/locator';
import type { Criteria, QuickFilterDefinition } from '../definitions/model';

/** A disposable draft. Only the condition controls belong to Bases. */
export class Preview extends Modal {
	private dispose?: () => void;

	constructor(
		app: App,
		private readonly chosen: QuickFilterDefinition,
		private readonly view: ViewHandle,
		private readonly others: Criteria[],
		private readonly closed: () => void,
	) {
		super(app);
	}

	override onOpen(): void {
		this.modalEl.addClass('quick-filters-preview');
		this.setTitle(`Preview · ${this.chosen.caption}`);
		const { contentEl } = this;
		contentEl.createDiv({ cls: 'setting-item-description', text: 'Try changes here. Your view and saved filter stay as they are.' });
		const mobile = Platform.isMobile;
		const shell = contentEl.createDiv({ cls: 'menu quick-filters-builder' });
		shell.toggleClass('mod-sheet', mobile);
		const container = shell.createDiv();
		const matches = contentEl.createDiv({ cls: 'quick-filters-matches' });
		const status = matches.createDiv({ attr: { role: 'status' } });
		const list = matches.createEl('ul');
		matches.createDiv({
			cls: 'setting-item-description',
			text: `Completed conditions in “${this.view.viewName}” with other active filters, before search and row limits.`,
		});
		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		buttons.createEl('button', { text: 'Cancel' }).onclick = () => this.close();
		try {
			this.dispose = this.view.preview({
				container, scrollEl: contentEl, mobile, criteria: this.chosen.criteria, others: this.others,
				show: (result) => showMatches(status, list, result),
			});
		} catch {
			shell.remove();
			status.setText('Preview is unavailable in this view.');
		}
	}

	override onClose(): void {
		try {
			this.dispose?.();
		} finally {
			this.contentEl.empty();
			this.closed();
		}
	}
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
