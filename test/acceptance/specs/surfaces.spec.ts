import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { vault } from '../dsl/vault';

describe('A base embedded in a note', () => {
	// The specifications here share one vault and one device, which remembers switches. Each starts
	// with the vault empty and no switch remembered, so its views show only the notes it makes itself.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const offeringProject = [{ caption: 'Project', pinned: true }];

	// AE21, in each of the two ways a note shows the bases embedded in it.
	for (const [mode, shown] of [
		['reading', 'shown for reading'],
		['editing', 'shown for editing, with its embeds live'],
	] as const) {
		it(`should offer the same quick filters as the base itself, in a note ${shown}: "Project" switched on there shows only the project notes`, async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Embedded', {
				quickFilters: [project],
				views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
			});
			await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Embedded' });
			await notes.open('Home', mode);
			await places.embed('Embedded', { in: 'Home' }).shouldShow('Alpha', 'Beta');

			await places.embed('Embedded', { in: 'Home' }).switchOn('Project');

			await places.embed('Embedded', { in: 'Home' }).shouldShow('Alpha');
		});

		// A note draws what is far down only as it comes on screen.
		it(`should offer the same quick filters in a base embedded far down a note ${shown}, once the note is scrolled to it`, async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Further down', {
				quickFilters: [project],
				views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
			});
			await notes.createHolding('Home', { text: manyScreensOfText }, { embed: 'Further down' });
			await notes.open('Home', mode);
			await notes.scrollToEnd('Home');
			await places.embed('Further down', { in: 'Home' }).shouldShow('Alpha', 'Beta');

			await places.embed('Further down', { in: 'Home' }).switchOn('Project');

			await places.embed('Further down', { in: 'Home' }).shouldShow('Alpha');
		});
	}
});

/** Text that takes many screens, in paragraphs of a line each. */
const manyScreensOfText = Array.from({ length: 300 }, (_, line) => `Line ${line + 1} of what the note says before the base.`).join('\n\n');
