import { quickFilters } from '../dsl/quick-filters';

describe('Bases Quick Filters', () => {
	it('should load the plugin in a fresh vault without errors', async () => {
		await quickFilters.shouldHaveLoadedWithoutErrors();
	});
});
