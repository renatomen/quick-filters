import { bases } from '../dsl/bases';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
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

		it('should report criteria that cannot be read as unreadable', async () => {
			await board.criteria('kind ==').shouldBeJudged('unreadable');
		});

		it('should report criteria that call a function Bases does not have as failing, and name the function', async () => {
			await board.criteria('file.noSuchFunction()').shouldBeJudged('failing', { problemNames: 'noSuchFunction' });
		});

		it('should report criteria that are sound as sound', async () => {
			await board.criteria('kind == "project"').shouldBeJudged('sound');
		});
	});

	describe('the places where a base is live', () => {
		it('should include a base in a tab of its own', async () => {
			await bases.create('Tabbed', { view: 'Everything' });

			await bases.open('Tabbed');

			await places.tab('Tabbed').shouldHaveLiveView('Everything');
		});

		it('should include a base embedded in a note that is being read, with the note that holds it', async () => {
			await bases.create('Embedded when read', { view: 'Everything' });
			await notes.createHolding('Host when read', { embed: 'Embedded when read' });

			await notes.open('Host when read', 'reading');

			await places.embed('Embedded when read', { in: 'Host when read' }).shouldHaveLiveView('Everything', 'reading');
		});

		it('should include a base embedded in a note that is being edited, with the note that holds it', async () => {
			await bases.create('Embedded when edited', { view: 'Everything' });
			await notes.createHolding('Host when edited', { embed: 'Embedded when edited' });

			await notes.open('Host when edited', 'editing');

			await places.embed('Embedded when edited', { in: 'Host when edited' }).shouldHaveLiveView('Everything', 'editing');
		});

		// A base written in a note has no file: its place is the note and its position among the bases written there.
		// The note starts with text: while it is edited, a base is not live when the cursor is in the base's own text.
		const writtenBases = [
			{ text: 'Two bases are written below.' },
			{ base: { views: [{ name: 'First' }] } },
			{ text: 'Between the two bases:' },
			{ text: '```js\nnot a base\n```' },
			{ base: { views: [{ name: 'Second' }] } },
		];

		it('should include each base written in a note that is being read, with the note and its position there', async () => {
			await notes.createHolding('Written in when read', ...writtenBases);

			await notes.open('Written in when read', 'reading');

			await places.writtenBase(1, { in: 'Written in when read' }).shouldHaveLiveView('First', 'reading');
			await places.writtenBase(2, { in: 'Written in when read' }).shouldHaveLiveView('Second', 'reading');
		});

		it('should include each base written in a note that is being edited, with the note and its position there', async () => {
			await notes.createHolding('Written in when edited', ...writtenBases);

			await notes.open('Written in when edited', 'editing');

			await places.writtenBase(1, { in: 'Written in when edited' }).shouldHaveLiveView('First', 'editing');
			await places.writtenBase(2, { in: 'Written in when edited' }).shouldHaveLiveView('Second', 'editing');
		});

		it('should include a base whose tab was restored in the background only once that tab is shown', async () => {
			await bases.create('Restored in the background', { view: 'Everything' });
			await bases.open('Restored in the background');
			await notes.create('Restored in front');
			await notes.open('Restored in front', 'reading');

			await places.restoreTabsAsAtStartup();
			await places.tab('Restored in the background').shouldHaveNoLiveView();

			await places.tab('Restored in the background').bringToFront();
			await places.tab('Restored in the background').shouldHaveLiveView('Everything');
		});
	});

	// Signals that are read without touching the step in which a view applies its search.
	describe('the signals of a live view', () => {
		it('should tell when a base in a tab has drawn its notes again, and when it shows another view', async () => {
			await bases.create('Signalling in a tab', {
				views: [{ name: 'One', filter: 'file.name.contains("Noticed in a tab")' }, { name: 'Two', filter: 'file.name.contains("Noticed in a tab")' }],
			});
			await bases.open('Signalling in a tab');
			const place = places.tab('Signalling in a tab');
			await place.shouldHaveLiveView('One');
			await place.watchForSignals();

			await notes.create('Noticed in a tab');
			await place.shouldHaveDrawn('One', 'Noticed in a tab');

			await place.switchTo('Two');
			await place.shouldHaveChangedViewTo('Two');
			await place.shouldHaveDrawn('Two', 'Noticed in a tab');
		});

		it('should tell when a base embedded in a note has drawn its notes again, and when it shows another view', async () => {
			await bases.create('Signalling when embedded', {
				views: [{ name: 'One', filter: 'file.name.contains("Noticed by an embed")' }, { name: 'Two', filter: 'file.name.contains("Noticed by an embed")' }],
			});
			await notes.createHolding('Host of a signalling embed', { embed: 'Signalling when embedded' });
			await notes.open('Host of a signalling embed', 'reading');
			const place = places.embed('Signalling when embedded', { in: 'Host of a signalling embed' });
			await place.shouldHaveLiveView('One', 'reading');
			await place.watchForSignals();

			await notes.create('Noticed by an embed');
			await place.shouldHaveDrawn('One', 'Noticed by an embed');

			await place.switchTo('Two');
			await place.shouldHaveChangedViewTo('Two');
			await place.shouldHaveDrawn('Two', 'Noticed by an embed');
		});

		it('should tell when a base written in a note has drawn its notes again, and when it shows another view', async () => {
			await notes.createHolding(
				'Host of a signalling written base',
				{ text: 'A base is written below.' },
				{ base: { views: [{ name: 'One', filter: 'file.name.contains("Noticed by a written base")' }, { name: 'Two', filter: 'file.name.contains("Noticed by a written base")' }] } },
			);
			await notes.open('Host of a signalling written base', 'reading');
			const place = places.writtenBase(1, { in: 'Host of a signalling written base' });
			await place.shouldHaveLiveView('One', 'reading');
			await place.watchForSignals();

			await notes.create('Noticed by a written base');
			await place.shouldHaveDrawn('One', 'Noticed by a written base');

			await place.switchTo('Two');
			await place.shouldHaveChangedViewTo('Two');
			await place.shouldHaveDrawn('Two', 'Noticed by a written base');
		});
	});
});
