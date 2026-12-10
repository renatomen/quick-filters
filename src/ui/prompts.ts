import { Modal, Setting, type App } from 'obsidian';

/**
 * Asks for the caption of a quick filter, in a dialog of Obsidian's own with a box to type in.
 * Answers with what was typed once it is saved, with the button or with Enter in the box, and with
 * nothing when the dialog is dismissed.
 */
export function askCaption(app: App, title: string): Promise<string | null> {
	return new Promise((answer) => new CaptionPrompt(app, title, answer).open());
}

class CaptionPrompt extends Modal {
	private typed = '';
	private saved: string | null = null;

	constructor(
		app: App,
		title: string,
		private readonly answer: (caption: string | null) => void,
	) {
		super(app);
		this.modalEl.addClass('quick-filters-caption-prompt');
		this.setTitle(title);
	}

	override onOpen(): void {
		new Setting(this.contentEl).setName('Caption').addText((box) => {
			box.onChange((typed) => (this.typed = typed));
			box.inputEl.addEventListener('keydown', (event) => {
				// Enter that ends a composition of characters is not Enter for the dialog.
				if (event.key === 'Enter' && !event.isComposing) {
					event.preventDefault();
					this.save();
				}
			});
			// The box is what the dialog is for: the keyboard starts there.
			box.inputEl.focus();
		});
		new Setting(this.contentEl)
			.addButton((button) =>
				button
					.setButtonText('Save')
					.setCta()
					.onClick(() => this.save()),
			)
			.addButton((button) => button.setButtonText('Cancel').onClick(() => this.close()));
	}

	override onClose(): void {
		this.contentEl.empty();
		this.answer(this.saved);
	}

	private save(): void {
		this.saved = this.typed;
		this.close();
	}
}
