import { bases } from '../../dsl/bases';
import { devices } from '../../dsl/devices';
import { notes } from '../../dsl/notes';
import { quickFilters } from '../../dsl/quick-filters';
import { vault } from '../../dsl/vault';

// The specifications in this folder run on a phone only: Obsidian's mobile interface at phone
// size, emulated on the desktop app. No real phone is involved.
describe('Quick filters on a phone', () => {
	before(async () => {
		await devices.shouldBeAPhone();
	});

	// A view lists every note in the vault that meets its filter, and a device remembers switches: each starts with neither.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// AE24
	it('should show only project notes once "Project" is switched on with a tap on its toggle, which is large enough for a finger', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('In hand', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('In hand', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('In hand', 'Everything').shouldBeLargeEnoughToTouch('Project');

		await quickFilters.inView('In hand', 'Everything').tap('Project');

		await bases.view('In hand', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('In hand', 'Everything').shouldShowAsOn('Project');
	});
});
