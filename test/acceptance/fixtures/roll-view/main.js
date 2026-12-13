'use strict';

/*
 * A stand-in for a community plugin that adds a view type to Bases, for the acceptance tests of
 * Bases Quick Filters. It takes the route such a plugin takes: Obsidian's public `registerBasesView`,
 * with a view of its own that draws the entries Bases gives it. Plain JavaScript, as a plugin ships.
 */
const { BasesView, Plugin } = require('obsidian');

/** The id of the view type, as a base file names it under `type`. */
const ROLL = 'roll';

/** Draws each entry it is given as a line of its own holding the name of the file, under classes of its own. */
class RollView extends BasesView {
	constructor(controller, containerEl) {
		super(controller);
		this.type = ROLL;
		this.rollEl = containerEl.createDiv({ cls: 'roll-view' });
	}

	onDataUpdated() {
		this.rollEl.empty();
		for (const entry of this.data.data) {
			this.rollEl.createDiv({ cls: 'roll-view-entry', text: entry.file.name });
		}
	}
}

module.exports = class RollViewPlugin extends Plugin {
	onload() {
		this.registerBasesView(ROLL, {
			name: 'Roll',
			icon: 'scroll-text',
			factory: (controller, containerEl) => new RollView(controller, containerEl),
		});
	}
};
