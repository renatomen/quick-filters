import { bases } from '../dsl/bases';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { responsiveness } from '../dsl/responsiveness';

// The budgets come from what was measured on a developer's machine, with a wide margin: a
// narrowing several times slower than today fails them, and the jitter of a busy machine does not.
// The measurements are in docs/build-log.md.

/** From the click on a toggle until the view shows the narrowed notes and the toggle shows as on. Measured: about 0.2 to 0.3 seconds. */
const SWITCH_BUDGET_MS = 1000;
/**
 * From the first key typed into a note until the narrowed view beside it shows the note.
 * Obsidian saves a note two seconds after an edit, so this cannot go under two seconds. Measured: about 2.2 seconds.
 */
const EDIT_BUDGET_MS = 3500;
/** The longest Obsidian may stop reacting meanwhile. The browser reports nothing under 50 milliseconds. Measured: nothing reported. */
const FREEZE_BUDGET_MS = 200;

describe('Quick filters in a vault of several thousand notes', () => {
	const fillers = 3000;
	// The notes the specifications name: three for the first, two for the second.
	const notesInVault = fillers + 5;
	// A base with no filter lists every file of the vault, its own file among them.
	const onlyNotes = 'file.ext == "md"';

	before(async function () {
		// Obsidian takes some milliseconds for each note it creates.
		this.timeout(3 * 60 * 1000);
		await notes.createMany(fillers, 'Filler');
		await notes.createTagged('Alpha', 'project');
		await notes.createTagged('Gamma', 'project');
		await notes.createTagged('Delta', 'project');
		await notes.createTagged('Kappa', 'urgent');
		await notes.create('Lambda');
	});

	it('should narrow a view soon after a quick filter is switched on', async () => {
		await bases.create('Large', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Large', 'Everything').shouldReportResults(notesInVault);

		const freezes = await responsiveness.watchForFreezes();
		const switching = responsiveness.startTiming();
		await quickFilters.inView('Large', 'Everything').switchOn('Project');

		await bases.view('Large', 'Everything').shouldShow('Alpha', 'Gamma', 'Delta');
		await quickFilters.inView('Large', 'Everything').shouldShowAsOn('Project');
		switching.shouldHaveTakenLessThan(SWITCH_BUDGET_MS, 'Narrowing the view');
		await freezes.shouldNotHaveLastedAsLongAs(FREEZE_BUDGET_MS);
	});

	it('should not hold up a note that is edited beside a narrowed view', async () => {
		await bases.create('Beside', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Urgent', criteria: 'file.hasTag("urgent")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Urgent', pinned: true }] }],
		});
		await bases.view('Beside', 'Everything').shouldReportResults(notesInVault);
		await quickFilters.inView('Beside', 'Everything').switchOn('Urgent');
		await bases.view('Beside', 'Everything').shouldShow('Kappa');
		await places.tab('Beside').watchForSignals();
		await notes.openBeside('Lambda');

		const freezes = await responsiveness.watchForFreezes();
		const editing = responsiveness.startTiming();
		await notes.typeInto('Lambda', '#urgent ');

		// The edit reaches the narrowed view beside the note: the note now meets the quick filter.
		await places.tab('Beside').shouldHaveDrawn('Everything', 'Kappa', 'Lambda');
		editing.shouldHaveTakenLessThan(EDIT_BUDGET_MS, 'Showing the edited note in the narrowed view');
		await freezes.shouldNotHaveLastedAsLongAs(FREEZE_BUDGET_MS);
	});
});
