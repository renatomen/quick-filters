import { Modal, Setting, SuggestModal, type App } from 'obsidian';

/** Something to say about a caption as it is typed. */
export interface Remark {
	/** What is said, under the box. */
	words: string;
	/** Whether a caption this is said about cannot be saved. Otherwise it is said, and the caption can be saved all the same. */
	refuses: boolean;
}

/**
 * Asks for the caption of a quick filter, in a dialog of Obsidian's own with a box to type in.
 * Answers with what was typed once it is saved, with the button or with Enter in the box, and with
 * nothing when the dialog is dismissed.
 *
 * What is typed is checked as it is typed: `remarkOn` gives what there is to say about a caption,
 * or nothing. It is said under the box. A caption it refuses is not saved: the dialog stays.
 *
 * The box starts with `holds` in it, all of it selected, so that typing puts something else in
 * its place; what there is to say about a caption the box starts with is said from the start.
 */
export function askCaption(app: App, title: string, remarkOn: (caption: string) => Remark | null, holds = ''): Promise<string | null> {
	return new Promise((answer) => new CaptionPrompt(app, title, remarkOn, holds, answer).open());
}

class CaptionPrompt extends Modal {
	private typed: string;
	private saved: string | null = null;
	/** Whether anything is said about the caption: not before the box holds something or a save was tried. Nobody is told off for a box they have not got to yet. */
	private saying: boolean;
	private box!: HTMLInputElement;
	private problem!: HTMLElement;
	private saveButton!: HTMLButtonElement;

	constructor(
		app: App,
		title: string,
		private readonly remarkOn: (caption: string) => Remark | null,
		holds: string,
		private readonly answer: (caption: string | null) => void,
	) {
		super(app);
		this.typed = holds;
		this.saying = holds !== '';
		this.modalEl.addClass('quick-filters-caption-prompt');
		this.setTitle(title);
	}

	override onOpen(): void {
		new Setting(this.contentEl).setName('Caption').addText((text) => {
			this.box = text.inputEl;
			text.setValue(this.typed);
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
		// What there is to say about the caption, said under the box and read out when it changes; the box points at it.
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
		// The box is what the dialog is for: the keyboard starts there, with what the box holds selected.
		this.box.focus();
		this.box.select();
	}

	override onClose(): void {
		this.contentEl.empty();
		this.answer(this.saved);
	}

	/** Draws the dialog for what the box holds: whether it can be saved, and what there is to say about it when that is to be said. Answers whether it can be saved. */
	private check(): boolean {
		const remark = this.remarkOn(this.typed);
		const refused = remark?.refuses === true;
		const said = this.saying ? remark : null;
		this.problem.setText(said?.words ?? '');
		// Something said about a caption that can be saved all the same is not drawn as something wrong.
		this.problem.toggleClass('is-note', said !== null && !refused);
		// Not the `disabled` of a button, which would take the button out of the reach of the keyboard: pressed, it says why it does not save.
		say(this.saveButton, 'aria-disabled', refused && 'true');
		say(this.box, 'aria-invalid', said !== null && refused && 'true');
		say(this.box, 'aria-describedby', said !== null && this.problem.id);
		return !refused;
	}

	private save(): void {
		this.saying = true;
		if (!this.check()) {
			// Whoever tried to save is where the caption is put right.
			this.box.focus();
			return;
		}
		this.saved = this.typed;
		this.close();
	}
}

/** What a dialog that asks before something is done says. */
export interface Question {
	title: string;
	/** What is asked, in a sentence or two. */
	words: string;
	/** What the button that goes ahead is called. */
	yes: string;
}

/**
 * Asks whether to go ahead with something that cannot be taken back by pressing again, in a dialog
 * of Obsidian's own with a button that goes ahead and one that does not. Answers whether the
 * button that goes ahead was pressed: dismissing the dialog any other way is no.
 *
 * The keyboard starts on the button that does not go ahead, so that a key pressed without reading
 * changes nothing.
 */
export function askWhether(app: App, question: Question): Promise<boolean> {
	return new Promise((answer) => new Confirmation(app, question, answer).open());
}

class Confirmation extends Modal {
	private confirmed = false;
	private cancel: HTMLButtonElement | undefined;

	constructor(
		app: App,
		private readonly question: Question,
		private readonly answer: (confirmed: boolean) => void,
	) {
		super(app);
		this.modalEl.addClass('quick-filters-confirmation');
		this.setTitle(question.title);
	}

	override onOpen(): void {
		this.contentEl.createEl('p', { text: this.question.words });
		new Setting(this.contentEl)
			.addButton((button) =>
				button
					.setButtonText(this.question.yes)
					.setDestructive()
					.onClick(() => {
						this.confirmed = true;
						this.close();
					}),
			)
			.addButton((button) => {
				this.cancel = button.buttonEl;
				button.setButtonText('Cancel').onClick(() => this.close());
			});
	}

	/** Opens with the keyboard on the button that does not go ahead. Obsidian puts it on the first thing in a dialog once the dialog is open, so it is moved after that. */
	override open(): void {
		super.open();
		this.cancel?.focus();
	}

	override onClose(): void {
		this.contentEl.empty();
		this.answer(this.confirmed);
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
