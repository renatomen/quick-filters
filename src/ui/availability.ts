import type { Availability } from '../definitions/changes';

const options = ['This view', 'All views', 'Selected'] as const;
type Option = typeof options[number];

export function chooseViews(container: HTMLElement, all: string[], here: string, edit?: { previous: string[]; save: HTMLButtonElement }): Availability {
	container.empty();
	const previous = edit?.previous;
	const choice = { all, selected: previous ?? [here] };
	const group = container.createDiv({ cls: 'quick-filters-options', attr: { role: 'group', 'aria-label': 'Available in' } });
	const list = container.createEl('ul', { cls: 'quick-filters-audience', attr: { 'aria-label': 'Available in' } });
	const note = container.createDiv({ cls: 'setting-item-description', attr: { 'aria-live': 'polite' } });
	const buttons = options.map((text) => {
		const button = group.createEl('button', { text });
		button.onclick = () => select(text);
		return button;
	});

	function describe(): void {
		const count = choice.selected.length;
		if (edit) edit.save.setText(count > 1 ? `Save for ${count} views` : 'Save changes');
		const removed = previous?.filter((name) => !choice.selected.includes(name)) ?? [];
		const message = previous ? 'Saving updates shared conditions. Active results may change.' : creationHint(here, choice.selected);
		note.setText([
			choice.selected.length ? message : 'Saved in the base only.',
			removed.length ? 'Removes this filter, its pin and any active switch from ' + removed.join(', ') + '.' : '',
		].join(' ').trim());
	}

	function select(option: Option): void {
		buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(options[index] === option)));
		list.empty();
		list.toggleClass('is-selecting', option === 'Selected');
		if (option !== 'Selected') {
			choice.selected = option === 'This view' ? [here] : all;
			for (const name of choice.selected) list.createEl('li', { text: name });
		} else {
			for (const name of all) {
				const label = list.createEl('li').createEl('label');
				const box = label.createEl('input', { type: 'checkbox' });
				box.checked = choice.selected.includes(name);
				label.appendText(name);
				box.onchange = () => {
					choice.selected = all.filter((view) => view === name ? box.checked : choice.selected.includes(view));
					describe();
				};
			}
		}
		describe();
	}

	const onlyHere = choice.selected.length === 1 && choice.selected[0] === here;
	select(onlyHere ? 'This view' : initialScope(choice.selected, all));
	return choice;
}

function initialScope(selected: string[], all: string[]): Option {
	return selected.length === all.length ? 'All views' : 'Selected';
}

function creationHint(here: string, selected: string[]): string {
	return selected.includes(here) ? `Pinned in "${here}" only. Starts switched off.` : 'Starts unpinned and switched off.';
}
