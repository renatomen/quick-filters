import { bases } from '../dsl/bases';
import { notes } from '../dsl/notes';
import { quickFilters } from '../dsl/quick-filters';

describe('Bases Quick Filters', () => {
	it('should load the plugin in a fresh vault without errors', async () => {
		await quickFilters.shouldHaveLoadedWithoutErrors();
	});

	it("should show a base's notes in its view", async () => {
		await notes.create('Alpha');
		await notes.create('Beta');
		await bases.create('Projects', { view: 'Everything' });

		await bases.view('Projects', 'Everything').shouldShow('Alpha', 'Beta');
	});
});
