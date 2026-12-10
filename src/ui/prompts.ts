import { Modal, Setting, SuggestModal, type App } from 'obsidian';

/**
 * Asks for the caption of a quick filter, in a dialog of Obsidian's own with a box to type in.
 * Answers with what was typed once it is saved, with the button or with Enter in the box, and with
 * nothing when the dialog is dismissed.
 *
 * What is typed is checked as it is typed: `problemWith` says, in words, what is wrong with a
 * caption, or nothing when it can be saved. A caption with something wrong is not saved: the
 * dialog stays, and says what is wrong under the box.
 */
export function askCaption(app: App, title: string, problemWith: (caption: string) => string | null): Promise<string | null> {
	return new Promise((answer) => new CaptionPrompt(app, title, problemWith, answer).open());
}

class CaptionPrompt extends Modal {
	private typed = '';
	private saved: string | null = null;
	/** Whether what is wrong is said: not before something was typed or a save was tried. Nobody is told off for a box they have not got to yet. */
	private saying = false;
	private box!: HTMLInputElement;
	private problem!: HTMLElement;
	private saveButton!: HTMLButtonElement;

	constructor(
		app: App,
		title: string,
		private readonly problemWith: (caption: string) => string | null,
		private readonly answer: (caption: string | null) => void,
	) {
		super(app);
		this.modalEl.addClass('quick-filters-caption-prompt');
		this.setTitle(title);
	}

	override onOpen(): void {
		new Setting(this.contentEl).setName('Caption').addText((text) => {
			this.box = text.inputEl;
			text.onChange((typed) => {
				this.typed = typed;
				this.saying = true;
				this.check();
			});
			this.box.addEventListener('keydown', (event) => {
				// Enter that ends a composition of characters is not Enter for the dialog.
				if (event.key === 'Enter' && !event.isComposing) {
					event.preventDefault();
					this.save();
				}
			});
		});
		// What is wrong with the caption, said under the box and read out when it changes; the box points at it.
		this.problem = this.contentEl.createDiv({
			cls: 'quick-filters-prompt-problem',
			attr: { id: `quick-filters-prompt-problem-${++promptsOpened}`, role: 'alert' },
		});
		new Setting(this.contentEl)
			.addButton((button) => {
				this.saveButton = button.buttonEl;
				button
					.setButtonText('Save')
					.setCta()
					.onClick(() => this.save());
			})
			.addButton((button) => button.setButtonText('Cancel').onClick(() => this.close()));
		this.check();
		// The box is what the dialog is for: the keyboard starts there.
		this.box.focus();
	}

	override onClose(): void {
		this.contentEl.empty();
		this.answer(this.saved);
	}

	/** Draws the dialog for what the box holds: whether it can be saved, and what is wrong with it when that is to be said. */
	private check(): string | null {
		const wrong = this.problemWith(this.typed);
		const said = this.saying ? wrong : null;
		this.problem.setText(said ?? '');
		// Not the `disabled` of a button, which would take the button out of the reach of the keyboard: pressed, it says why it does not save.
		say(this.saveButton, 'aria-disabled', wrong !== null && 'true');
		say(this.box, 'aria-invalid', said !== null && 'true');
		say(this.box, 'aria-describedby', said !== null && this.problem.id);
		return wrong;
	}

	private save(): void {
		this.saying = true;
		if (this.check() !== null) {
			// Whoever tried to save is where the caption is put right.
			this.box.focus();
			return;
		}
		this.saved = this.typed;
		this.close();
	}
}

/**
 * Asks which of several things is meant, each given as the words it goes by, in a list of
 * Obsidian's own to choose from, with a box to type in that leaves the ones that hold what is
 * typed, whatever its capitals. Answers with the place of the one chosen among those given,
 * counted from 0, and with nothing when the list is dismissed.
 */
export function askWhich(app: App, placeholder: string, choices: string[]): Promise<number | null> {
	return new Promise((answer) => new Chooser(app, placeholder, choices, answer).open());
}

class Chooser extends SuggestModal<number> {
	private chosen: number | null = null;

	constructor(
		app: App,
		placeholder: string,
		private readonly choices: string[],
		private readonly answer: (choice: number | null) => void,
	) {
		super(app);
		this.modalEl.addClass('quick-filters-part-chooser');
		this.setPlaceholder(placeholder);
	}

	override getSuggestions(typed: string): number[] {
		const wanted = typed.trim().toLowerCase();
		return this.choices.map((_, place) => place).filter((place) => (this.choices[place] ?? '').toLowerCase().includes(wanted));
	}

	override renderSuggestion(place: number, row: HTMLElement): void {
		// One line for each: what does not fit is cut, by the styles.
		row.createDiv({ cls: 'quick-filters-choice', text: this.choices[place] ?? '' });
	}

	/**
	 * Takes the choice and closes. Obsidian's own list closes itself first and reports the choice
	 * after, so that whoever waits for it to close would be told of no choice.
	 */
	override selectSuggestion(place: number): void {
		this.chosen = place;
		this.close();
	}

	override onChooseSuggestion(): void {
		// The choice is taken in `selectSuggestion`.
	}

	override onClose(): void {
		this.answer(this.chosen);
	}
}

/** How many dialogs have asked for a caption, to give what each says a name of its own. */
let promptsOpened = 0;

/** Has an element say something about itself to assistive technology, or nothing when there is nothing to say. */
function say(element: HTMLElement, attribute: string, value: string | false): void {
	if (value) {
		element.setAttribute(attribute, value);
	} else {
		element.removeAttribute(attribute);
	}
}
