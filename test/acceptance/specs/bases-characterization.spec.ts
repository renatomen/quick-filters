import { bases } from '../dsl/bases';
import { notes } from '../dsl/notes';
import { quickFilters } from '../dsl/quick-filters';

// What Bases itself does with the data quick filters keep in a base. Quick filters is
// switched off throughout, because a device without it may be the one that changes a base.
// These specifications stay in the suite as the canary for new Obsidian releases.
describe('Bases, with quick filters switched off', () => {
	before(async () => {
		await quickFilters.switchOff();
	});

	describe('quick filter definitions in a base', () => {
		it('should still be in the base after the sort order of a view is changed through Bases', async () => {
			const project = { caption: 'Project', criteria: 'kind == "project"' };
			await bases.create('Sorted definitions', { view: 'Everything', quickFilters: [project] });

			await bases.view('Sorted definitions', 'Everything').sortByNoteName();

			await bases.base('Sorted definitions').shouldDefineQuickFilters(project);
		});
	});

	describe('the quick filters a view offers, kept in the entry of the view', () => {
		const offers = [
			{ caption: 'Project', pinned: true },
			{ caption: 'Area', pinned: false },
		];

		it('should still be in the view after its sort order is changed through Bases', async () => {
			await bases.create('Sorted offers', { views: [{ name: 'Everything', offers }] });

			await bases.view('Sorted offers', 'Everything').sortByNoteName();

			await bases.view('Sorted offers', 'Everything').shouldOffer(...offers);
		});

		it('should still be in the view after its layout is changed through Bases', async () => {
			await bases.create('Restyled offers', { views: [{ name: 'Everything', offers }] });

			await bases.view('Restyled offers', 'Everything').changeLayoutTo('cards');

			await bases.view('Restyled offers', 'Everything').shouldOffer(...offers);
		});

		it('should still be in each view after the views are reordered through Bases', async () => {
			const otherOffers = [{ caption: 'Area', pinned: true }];
			await bases.create('Reordered offers', {
				views: [
					{ name: 'First', offers },
					{ name: 'Second', offers: otherOffers },
				],
			});

			await bases.view('Reordered offers', 'Second').moveToFirstPlace();

			await bases.view('Reordered offers', 'Second').shouldOffer(...otherOffers);
			await bases.view('Reordered offers', 'First').shouldOffer(...offers);
		});

		it('should follow the view when it is renamed through Bases', async () => {
			await bases.create('Renamed offers', { views: [{ name: 'Everything', offers }] });

			await bases.view('Renamed offers', 'Everything').renameTo('All notes');

			await bases.base('Renamed offers').shouldHaveViews('All notes');
			await bases.view('Renamed offers', 'All notes').shouldOffer(...offers);
		});

		it('should be copied to the new view when the view is duplicated through Bases', async () => {
			await bases.create('Duplicated offers', { views: [{ name: 'Everything', offers }] });

			await bases.view('Duplicated offers', 'Everything').duplicateAs('Copy');

			await bases.base('Duplicated offers').shouldHaveViews('Everything', 'Copy');
			await bases.view('Duplicated offers', 'Copy').shouldOffer(...offers);
			await bases.view('Duplicated offers', 'Everything').shouldOffer(...offers);
		});

		it('should go with the view when it is deleted through Bases', async () => {
			const keptOffers = [{ caption: 'Area', pinned: true }];
			await bases.create('Deleted offers', {
				views: [
					{ name: 'Kept', offers: keptOffers },
					{ name: 'Dropped', offers },
				],
			});

			await bases.view('Deleted offers', 'Dropped').delete();

			await bases.base('Deleted offers').shouldHaveViews('Kept');
			await bases.view('Deleted offers', 'Kept').shouldOffer(...keptOffers);
		});
	});

	describe('a change written to the file of a base while the base is open', () => {
		it('should be picked up by the open base and survive the next change made through Bases', async () => {
			await notes.create('Written first');
			await notes.create('Written second');
			await bases.create('Written while open', {
				views: [{ name: 'Everything', filter: 'file.name.contains("Written")' }],
			});
			await bases.view('Written while open', 'Everything').shouldShow('Written first', 'Written second');

			const project = { caption: 'Project', criteria: 'kind == "project"' };
			const offer = { caption: 'Project', pinned: true };
			await bases.base('Written while open').writeFile({
				quickFilters: [project],
				views: [{ name: 'Everything', filter: 'file.name.contains("Written first")', offers: [offer] }],
			});
			await bases.view('Written while open', 'Everything').shouldShow('Written first');

			await bases.view('Written while open', 'Everything').sortByNoteName();

			await bases.base('Written while open').shouldDefineQuickFilters(project);
			await bases.view('Written while open', 'Everything').shouldOffer(offer);
			await bases.view('Written while open', 'Everything').shouldShow('Written first');
		});
	});

	describe('criteria judged by Bases itself, against the notes of an open view', () => {
		const board = bases.view('Board for Judged alpha', 'Everything');

		before(async () => {
			await notes.create('Judged alpha', { kind: 'project', price: 5 });
			await notes.create('Judged beta', { kind: 'area', price: 2 });
			await bases.create('Board for Judged alpha', {
				formulas: { isCheap: 'price < 3' },
				views: [{ name: 'Everything', filter: 'file.name.contains("Judged")' }],
			});
			await board.shouldShow('Judged alpha', 'Judged beta');
		});

		it('should tell which notes meet criteria on a property', async () => {
			await board.criteria('kind == "project"').shouldBeMetBy('Judged alpha');
		});

		it('should tell which notes meet criteria that use a formula of the base', async () => {
			await board.criteria('formula.isCheap').shouldBeMetBy('Judged beta');
		});

		it('should tell which notes meet criteria that refer to the current file', async () => {
			// In a tab of its own, the current file of a base is the base.
			await board.criteria('this.file.basename.contains(file.basename)').shouldBeMetBy('Judged alpha');
		});
	});
});
