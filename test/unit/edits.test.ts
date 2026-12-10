import { describe, expect, it } from 'vitest';
import { Edits } from '../../src/authoring/edits';

const tagged = 'file.hasTag("project")';

describe('the edits in progress', () => {
	it('should remember an edit by the base and the view it is in, and no other', () => {
		const edits = new Edits();

		edits.begin('Work.base', 'Everything', { caption: 'Project', at: 1, before: { and: [tagged] } });

		expect(edits.of('Work.base', 'Everything')).toEqual({ caption: 'Project', at: 1, before: { and: [tagged] } });
		expect(edits.of('Work.base', 'Other')).toBeUndefined();
		expect(edits.of('Home.base', 'Everything')).toBeUndefined();
	});

	it('should forget an edit that is ended, and leave the others', () => {
		const edits = new Edits();
		edits.begin('Work.base', 'Everything', { caption: 'Project', at: 0, before: undefined });
		edits.begin('Work.base', 'Other', { caption: 'High', at: 0, before: undefined });

		edits.end('Work.base', 'Everything');
		edits.end('Work.base', 'Never begun');

		expect(edits.of('Work.base', 'Everything')).toBeUndefined();
		expect(edits.of('Work.base', 'Other')).toMatchObject({ caption: 'High' });
	});

	describe('when something of the filter of the view is saved as a quick filter', () => {
		const editing = (at: number): Edits => {
			const edits = new Edits();
			edits.begin('Work.base', 'Everything', { caption: 'Project', at, before: tagged });
			edits.begin('Work.base', 'Other', { caption: 'High', at: 2, before: undefined });
			return edits;
		};

		it('should end the edit when the whole filter is saved: the copy has left the view with it', () => {
			const edits = editing(1);

			edits.saved('Work.base', 'Everything', null);

			expect(edits.of('Work.base', 'Everything')).toBeUndefined();
			expect(edits.of('Work.base', 'Other')).toMatchObject({ at: 2 });
		});

		it('should end the edit when the condition where the copy was put is saved', () => {
			const edits = editing(1);

			edits.saved('Work.base', 'Everything', 1);

			expect(edits.of('Work.base', 'Everything')).toBeUndefined();
		});

		it('should go on with the edit, the copy one place earlier, when a condition in front of the copy is saved', () => {
			const edits = editing(2);

			edits.saved('Work.base', 'Everything', 0);

			expect(edits.of('Work.base', 'Everything')).toEqual({ caption: 'Project', at: 1, before: tagged });
		});

		it('should go on with the edit as it is when a condition after the copy is saved, or the view has no edit', () => {
			const edits = editing(1);

			edits.saved('Work.base', 'Everything', 2);
			edits.saved('Work.base', 'Never begun', 0);

			expect(edits.of('Work.base', 'Everything')).toEqual({ caption: 'Project', at: 1, before: tagged });
		});
	});

	it('should go with a base that is renamed or moved: its edits are known by the new path, and those of other bases stay', () => {
		const edits = new Edits();
		edits.begin('Work.base', 'Everything', { caption: 'Project', at: 0, before: undefined });
		edits.begin('Work.base', 'Other', { caption: 'High', at: 1, before: tagged });
		edits.begin('Home.base', 'Everything', { caption: 'Chores', at: 0, before: undefined });

		edits.moved('Work.base', 'Archive/Work.base');
		edits.moved('Notes.md', 'Other notes.md');

		expect(edits.of('Work.base', 'Everything')).toBeUndefined();
		expect(edits.of('Archive/Work.base', 'Everything')).toEqual({ caption: 'Project', at: 0, before: undefined });
		expect(edits.of('Archive/Work.base', 'Other')).toEqual({ caption: 'High', at: 1, before: tagged });
		expect(edits.of('Home.base', 'Everything')).toMatchObject({ caption: 'Chores' });
	});

	it('should forget the edits of a base that is deleted, and no other', () => {
		const edits = new Edits();
		edits.begin('Work.base', 'Everything', { caption: 'Project', at: 0, before: undefined });
		edits.begin('Work.base', 'Other', { caption: 'High', at: 1, before: tagged });
		edits.begin('Home.base', 'Everything', { caption: 'Chores', at: 0, before: undefined });

		edits.deleted('Work.base');

		expect(edits.of('Work.base', 'Everything')).toBeUndefined();
		expect(edits.of('Work.base', 'Other')).toBeUndefined();
		expect(edits.of('Home.base', 'Everything')).toMatchObject({ caption: 'Chores' });
	});
});

describe('the edits of a quick filter that is renamed', () => {
	it('should be known by its new caption in every view of its base, and leave the other edits as they are', () => {
		const edits = new Edits();
		edits.begin('Work.base', 'Everything', { caption: 'Project', at: 0, before: undefined });
		edits.begin('Work.base', 'Mine', { caption: 'Project', at: 1, before: tagged });
		edits.begin('Work.base', 'Other', { caption: 'High', at: 0, before: undefined });
		edits.begin('Home.base', 'Everything', { caption: 'Project', at: 0, before: undefined });

		edits.renamed('Work.base', 'Project', 'Projects');
		edits.renamed('Never.base', 'Project', 'Projects');

		expect(edits.of('Work.base', 'Everything')).toEqual({ caption: 'Projects', at: 0, before: undefined });
		expect(edits.of('Work.base', 'Mine')).toEqual({ caption: 'Projects', at: 1, before: tagged });
		expect(edits.of('Work.base', 'Other')).toMatchObject({ caption: 'High' });
		expect(edits.of('Home.base', 'Everything')).toMatchObject({ caption: 'Project' });
	});
});

describe('the edits of a quick filter that is deleted', () => {
	it('should be over in every view of its base, and leave the other edits as they are', () => {
		const edits = new Edits();
		edits.begin('Work.base', 'Everything', { caption: 'Project', at: 0, before: undefined });
		edits.begin('Work.base', 'Mine', { caption: 'Project', at: 1, before: tagged });
		edits.begin('Work.base', 'Other', { caption: 'High', at: 0, before: undefined });
		edits.begin('Home.base', 'Everything', { caption: 'Project', at: 0, before: undefined });

		edits.forgotten('Work.base', 'Project');
		edits.forgotten('Never.base', 'Project');

		expect(edits.of('Work.base', 'Everything')).toBeUndefined();
		expect(edits.of('Work.base', 'Mine')).toBeUndefined();
		expect(edits.of('Work.base', 'Other')).toMatchObject({ caption: 'High' });
		expect(edits.of('Home.base', 'Everything')).toMatchObject({ caption: 'Project' });
	});
});
