import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('The quick filters that are switched on in a view', () => {
	// A view with no filter of its own lists every note in the vault, and the specifications here
	// share one vault. Each starts with it empty, so its views show only the notes it makes itself.
	// They share one device too, which remembers switches: each starts with none remembered.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const offeringProject = [{ caption: 'Project', pinned: true }];

	// AE7
	it('should leave another view of the same base showing its normal results', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Two views', {
			quickFilters: [project],
			views: [
				{ name: 'First', offers: offeringProject },
				{ name: 'Second', offers: offeringProject },
			],
		});
		await quickFilters.inView('Two views', 'First').switchOn('Project');
		await bases.view('Two views', 'First').shouldShow('Alpha');

		await places.tab('Two views').switchTo('Second');

		await bases.view('Two views', 'Second').shouldShow('Alpha', 'Beta');
	});

	it('should still be switched on when the base comes back to the view from another of its views', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('There and back', {
			quickFilters: [project],
			views: [
				{ name: 'First', offers: offeringProject },
				{ name: 'Second', offers: offeringProject },
			],
		});
		await quickFilters.inView('There and back', 'First').switchOn('Project');
		await bases.view('There and back', 'First').shouldShow('Alpha');
		await places.tab('There and back').switchTo('Second');
		await bases.view('There and back', 'Second').shouldShow('Alpha', 'Beta');

		await places.tab('There and back').switchTo('First');

		await bases.view('There and back', 'First').shouldShow('Alpha');
		await quickFilters.inView('There and back', 'First').shouldShowAsOn('Project');
	});

	it('should show the same switches for a view in both panes its base is open in', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Twice', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await bases.open('Twice');
		await bases.openBeside('Twice');
		await bases.view('Twice', 'Everything').shouldShowInBothPanes('Alpha', 'Beta');

		await quickFilters.inView('Twice', 'Everything').switchOn('Project');

		await bases.view('Twice', 'Everything').shouldShowInBothPanes('Alpha');
		await quickFilters.inView('Twice', 'Everything').shouldShowAsOnInBothPanes('Project');
	});

	// AE8
	it('should remember the switches of a view when its base is closed and opened again', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Reopened', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Reopened', 'Everything').switchOn('Project');
		await bases.view('Reopened', 'Everything').shouldShow('Alpha');

		await bases.close('Reopened');
		await bases.open('Reopened');

		await bases.view('Reopened', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Reopened', 'Everything').shouldShowAsOn('Project');
	});

	it('should remember the switches of a view when Obsidian is restarted', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Restarted', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Restarted', 'Everything').switchOn('Project');
		await bases.view('Restarted', 'Everything').shouldShow('Alpha');

		await devices.restartObsidian();

		await bases.view('Restarted', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Restarted', 'Everything').shouldShowAsOn('Project');
	});

	it('should forget a switch, and say nothing, once the view no longer offers its quick filter', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Withdrawn', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Withdrawn', 'Everything').switchOn('Project');
		await bases.view('Withdrawn', 'Everything').shouldShow('Alpha');
		await bases.close('Withdrawn');

		await bases.base('Withdrawn').writeFile({ quickFilters: [project], views: [{ name: 'Everything' }] });
		await bases.view('Withdrawn', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await bases.base('Withdrawn').shouldShowNoProblem();
		await bases.close('Withdrawn');
		await bases.base('Withdrawn').writeFile({
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});

		await bases.view('Withdrawn', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Withdrawn', 'Everything').shouldNotShowAsOn('Project');
	});

	it('should leave what quick filters sync between devices exactly as it was when a quick filter is switched on or off', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('On this device only', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await bases.view('On this device only', 'Everything').shouldShow('Alpha', 'Beta');
		const synced = await devices.whatQuickFiltersSyncRememberedAsItIs();

		await quickFilters.inView('On this device only', 'Everything').switchOn('Project');
		await bases.view('On this device only', 'Everything').shouldShow('Alpha');
		await synced.shouldBeExactlyAsItWas();
		await quickFilters.inView('On this device only', 'Everything').switchOff('Project');
		await bases.view('On this device only', 'Everything').shouldShow('Alpha', 'Beta');

		await synced.shouldBeExactlyAsItWas();
	});

	it('should remember the switches of a view when its base is renamed', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Before', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Before', 'Everything').switchOn('Project');
		await bases.view('Before', 'Everything').shouldShow('Alpha');

		await bases.base('Before').renameTo('After');
		await bases.close('After');

		await bases.view('After', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('After', 'Everything').shouldShowAsOn('Project');
	});

	it('should remember the switches of a view when its base is moved to another folder', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Moved', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Moved', 'Everything').switchOn('Project');
		await bases.view('Moved', 'Everything').shouldShow('Alpha');
		await bases.close('Moved');

		await bases.base('Moved').moveToFolder('Archive');

		await bases.view('Archive/Moved', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Archive/Moved', 'Everything').shouldShowAsOn('Project');
	});

	it('should go on switching the quick filters of a view whose base was renamed while it is open', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Open before', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Open before', 'Everything').switchOn('Project');
		await bases.view('Open before', 'Everything').shouldShow('Alpha');

		await bases.base('Open before').renameTo('Open after');
		await quickFilters.inView('Open after', 'Everything').switchOff('Project');

		await bases.view('Open after', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Open after', 'Everything').shouldNotShowAsOn('Project');
	});

	it('should forget the switches of a base that is deleted', async () => {
		const offeringProjectInOneView = {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		};
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Gone', offeringProjectInOneView);
		await quickFilters.inView('Gone', 'Everything').switchOn('Project');
		await bases.view('Gone', 'Everything').shouldShow('Alpha');

		await bases.base('Gone').delete();
		await bases.create('Gone', offeringProjectInOneView);

		await bases.view('Gone', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Gone', 'Everything').shouldNotShowAsOn('Project');
	});
});
