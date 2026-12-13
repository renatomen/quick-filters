import { describe, expect, it } from 'vitest';
import { baseKeyOf, type Place } from '../../src/state/place-key';
import { SwitchStore, type SwitchStorage } from '../../src/state/switch-store';

/** A device as the store sees it: it keeps the one thing it was last given, and nothing else. */
function device(kept: unknown = null): SwitchStorage & { kept: unknown; writes: number } {
	return {
		kept,
		writes: 0,
		read() {
			// What a device keeps is text: nothing of what was handed over is shared with what is read back.
			return this.kept === undefined ? null : (JSON.parse(JSON.stringify(this.kept)) as unknown);
		},
		write(document) {
			this.writes += 1;
			this.kept = JSON.parse(JSON.stringify(document)) as unknown;
		},
	};
}

describe('the switches a device keeps', () => {
	const projects: Place = { kind: 'tab', base: 'Work/Projects.base' };

	it('should be there for a store that starts on the same device later', () => {
		const onThisDevice = device();
		new SwitchStore(onThisDevice).flip(projects, 'Everything', 'Project');

		const afterARestart = new SwitchStore(onThisDevice);

		expect(afterARestart.switchedOn(projects, 'Everything')).toEqual(['Project']);
		expect(afterARestart.switchedOn(projects, 'Another view')).toEqual([]);
	});

	it('should be kept as one document that says its version', () => {
		const onThisDevice = device();

		new SwitchStore(onThisDevice).flip(projects, 'Everything', 'Project');

		expect(onThisDevice.kept).toEqual({
			version: 1,
			places: { '["tab","Work/Projects.base"]': { Everything: ['Project'] } },
		});
	});

	it('should count as none when what the device keeps is not a document of this version', () => {
		const everything = { '["tab","Work/Projects.base"]': { Everything: ['Project'] } };

		for (const kept of [null, 'text', 7, [], {}, { version: 2, places: everything }, { version: 1 }, { version: 1, places: 'none' }]) {
			expect(new SwitchStore(device(kept)).switchedOn(projects, 'Everything')).toEqual([]);
		}
	});

	it('should leave out whatever in the document is not a list of captions', () => {
		const store = new SwitchStore(
			device({
				version: 1,
				places: {
					'["tab","Work/Projects.base"]': { Everything: ['Project', 7, null], Broken: 'Project' },
					'["tab","Broken.base"]': 'Project',
				},
			}),
		);

		expect(store.switchedOn(projects, 'Everything')).toEqual(['Project']);
		expect(store.switchedOn(projects, 'Broken')).toEqual([]);
		expect(store.switchedOn({ kind: 'tab', base: 'Broken.base' }, 'Everything')).toEqual([]);
	});

	it('should keep the switches of a view whatever the view is named', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);

		expect(store.switchedOn(projects, 'constructor')).toEqual([]);
		store.flip(projects, '__proto__', 'Project');

		expect(new SwitchStore(onThisDevice).switchedOn(projects, '__proto__')).toEqual(['Project']);
	});
});

describe('the switches of a view, held against what the view offers now', () => {
	const projects: Place = { kind: 'tab', base: 'Work/Projects.base' };

	function withSwitchedOn(...captions: string[]) {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		for (const caption of captions) {
			store.flip(projects, 'Everything', caption);
		}
		onThisDevice.writes = 0;
		return { onThisDevice, store };
	}

	it('should lose the ones whose quick filter the view no longer offers, and keep the others in their order', () => {
		const { store } = withSwitchedOn('Urgent', 'Project', 'High');

		store.keepOnly(projects, 'Everything', ['High', 'Low', 'Urgent']);

		expect(store.switchedOn(projects, 'Everything')).toEqual(['Urgent', 'High']);
	});

	it('should not have a lost one back when its quick filter is offered again', () => {
		const { onThisDevice, store } = withSwitchedOn('Project', 'High');
		store.keepOnly(projects, 'Everything', ['High']);

		store.keepOnly(projects, 'Everything', ['Project', 'High']);

		expect(store.switchedOn(projects, 'Everything')).toEqual(['High']);
		expect(new SwitchStore(onThisDevice).switchedOn(projects, 'Everything')).toEqual(['High']);
	});

	it('should leave the switches of other views and other places alone', () => {
		const { store } = withSwitchedOn('Project');
		const tasks: Place = { kind: 'tab', base: 'Work/Tasks.base' };
		store.flip(projects, 'Another view', 'Project');
		store.flip(tasks, 'Everything', 'Project');

		store.keepOnly(projects, 'Everything', []);

		expect(store.switchedOn(projects, 'Everything')).toEqual([]);
		expect(store.switchedOn(projects, 'Another view')).toEqual(['Project']);
		expect(store.switchedOn(tasks, 'Everything')).toEqual(['Project']);
	});

	it('should write nothing to the device when every one of them is still offered', () => {
		const { onThisDevice, store } = withSwitchedOn('Project', 'High');

		store.keepOnly(projects, 'Everything', ['High', 'Project', 'Low']);
		store.keepOnly(projects, 'Another view', []);

		expect(onThisDevice.writes).toBe(0);
	});
});

describe('the switches of a base or note that is renamed or moved', () => {
	function withSwitchedOn(...places: Place[]) {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		for (const place of places) {
			store.flip(place, 'Everything', 'Project');
		}
		onThisDevice.writes = 0;
		return { onThisDevice, store };
	}

	it('should be found under the new path of the base, for each of its views, and no longer under the old one', () => {
		const before: Place = { kind: 'tab', base: 'Projects.base' };
		const after: Place = { kind: 'tab', base: 'Work/Plans.base' };
		const { onThisDevice, store } = withSwitchedOn(before);
		store.flip(before, 'Another view', 'High');

		store.moved('Projects.base', 'Work/Plans.base');

		expect(store.switchedOn(after, 'Everything')).toEqual(['Project']);
		expect(store.switchedOn(after, 'Another view')).toEqual(['High']);
		expect(store.switchedOn(before, 'Everything')).toEqual([]);
		expect(new SwitchStore(onThisDevice).switchedOn(after, 'Everything')).toEqual(['Project']);
	});

	it('should take the place of whatever was still kept under the new path', () => {
		const before: Place = { kind: 'tab', base: 'Projects.base' };
		const after: Place = { kind: 'tab', base: 'Plans.base' };
		const { store } = withSwitchedOn(before);
		store.flip(after, 'Everything', 'High');
		store.flip(after, 'Left over', 'High');

		store.moved('Projects.base', 'Plans.base');

		expect(store.switchedOn(after, 'Everything')).toEqual(['Project']);
		expect(store.switchedOn(after, 'Left over')).toEqual([]);
	});

	it('should follow the note that holds a base, and a base that is embedded in a note', () => {
		const embedded: Place = { kind: 'embed', note: 'Home.md', base: 'Projects.base' };
		const written: Place = { kind: 'written', note: 'Home.md', block: 1 };
		const { store } = withSwitchedOn(embedded, written);

		store.moved('Home.md', 'Start.md');
		store.moved('Projects.base', 'Plans.base');

		expect(store.switchedOn({ kind: 'embed', note: 'Start.md', base: 'Plans.base' }, 'Everything')).toEqual(['Project']);
		expect(store.switchedOn({ kind: 'written', note: 'Start.md', block: 1 }, 'Everything')).toEqual(['Project']);
		expect(store.switchedOn(embedded, 'Everything')).toEqual([]);
		expect(store.switchedOn(written, 'Everything')).toEqual([]);
	});

	it('should stay as they are, with nothing written to the device, when another file is renamed', () => {
		const projects: Place = { kind: 'tab', base: 'Projects.base' };
		const { onThisDevice, store } = withSwitchedOn(projects);

		store.moved('Projects.md', 'Plans.md');
		store.moved('Tasks.base', 'Projects.base.md');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['Project']);
		expect(onThisDevice.writes).toBe(0);
	});
});

describe('the switches of a base or note that is deleted', () => {
	const projects: Place = { kind: 'tab', base: 'Projects.base' };
	const tasks: Place = { kind: 'tab', base: 'Tasks.base' };

	it('should be gone for every view of the base, and stay gone for a base made later under the same path', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		store.flip(projects, 'Everything', 'Project');
		store.flip(projects, 'Another view', 'High');
		store.flip(tasks, 'Everything', 'Project');

		store.deleted('Projects.base');

		expect(store.switchedOn(projects, 'Everything')).toEqual([]);
		expect(store.switchedOn(projects, 'Another view')).toEqual([]);
		expect(store.switchedOn(tasks, 'Everything')).toEqual(['Project']);
		expect(onThisDevice.kept).toEqual({ version: 1, places: { '["tab","Tasks.base"]': { Everything: ['Project'] } } });
	});

	it('should be gone for the bases a deleted note held, and for a deleted base wherever it was embedded', () => {
		const embeddedAtHome: Place = { kind: 'embed', note: 'Home.md', base: 'Projects.base' };
		const embeddedAway: Place = { kind: 'embed', note: 'Away.md', base: 'Projects.base' };
		const tasksAtHome: Place = { kind: 'embed', note: 'Home.md', base: 'Tasks.base' };
		const writtenAtHome: Place = { kind: 'written', note: 'Home.md', block: 0 };
		const writtenAway: Place = { kind: 'written', note: 'Away.md', block: 0 };
		const store = new SwitchStore(device());
		for (const place of [embeddedAtHome, embeddedAway, tasksAtHome, writtenAtHome, writtenAway, tasks]) {
			store.flip(place, 'Everything', 'Project');
		}

		store.deleted('Home.md');
		store.deleted('Tasks.base');

		const stillOn = [embeddedAtHome, embeddedAway, tasksAtHome, writtenAtHome, writtenAway, tasks].filter(
			(place) => store.switchedOn(place, 'Everything').length > 0,
		);
		expect(stillOn).toEqual([embeddedAway, writtenAway]);
	});

	it('should stay as they are, with nothing written to the device, when another file is deleted', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		store.flip(projects, 'Everything', 'Project');
		onThisDevice.writes = 0;

		store.deleted('Projects.md');
		store.deleted('Tasks.base');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['Project']);
		expect(onThisDevice.writes).toBe(0);
	});
});

describe('a quick filter that is switched on because it was just made in a view', () => {
	const projects: Place = { kind: 'tab', base: 'Projects.base' };

	it('should be on in that view afterwards, after the ones that were on, and nowhere else', () => {
		const store = new SwitchStore(device());
		store.flip(projects, 'Everything', 'High');

		store.switchOn(projects, 'Everything', 'Project');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['High', 'Project']);
		expect(store.switchedOn(projects, 'Another view')).toEqual([]);
		expect(store.switchedOn({ kind: 'tab', base: 'Tasks.base' }, 'Everything')).toEqual([]);
	});

	it('should stay on, with nothing written to the device, when it was on already', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		store.flip(projects, 'Everything', 'Project');
		onThisDevice.writes = 0;

		store.switchOn(projects, 'Everything', 'Project');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['Project']);
		expect(onThisDevice.writes).toBe(0);
	});
});

describe('the switches of a quick filter that is renamed in its base', () => {
	const projects: Place = { kind: 'tab', base: 'Projects.base' };
	const tasks: Place = { kind: 'tab', base: 'Tasks.base' };
	const embedded: Place = { kind: 'embed', note: 'Home.md', base: 'Projects.base' };
	const written: Place = { kind: 'written', note: 'Projects.base', block: 0 };

	it('should be kept under the new caption, in the place it had among the ones that are on, in every view of the base', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		for (const caption of ['High', 'Project', 'Urgent']) {
			store.flip(projects, 'Everything', caption);
		}
		store.flip(projects, 'Mine', 'Project');
		store.flip(projects, 'Others', 'High');

		store.renamed('Projects.base', 'Project', 'Projects');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['High', 'Projects', 'Urgent']);
		expect(store.switchedOn(projects, 'Mine')).toEqual(['Projects']);
		expect(store.switchedOn(projects, 'Others')).toEqual(['High']);
		expect(new SwitchStore(onThisDevice).switchedOn(projects, 'Mine')).toEqual(['Projects']);
		expect(JSON.stringify(onThisDevice.kept)).not.toContain('"Project"');
	});

	it('should follow wherever the base is embedded, and nowhere a base of another file is shown', () => {
		const store = new SwitchStore(device());
		for (const place of [projects, tasks, embedded, written]) {
			store.flip(place, 'Everything', 'Project');
		}

		store.renamed('Projects.base', 'Project', 'Projects');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['Projects']);
		expect(store.switchedOn(embedded, 'Everything')).toEqual(['Projects']);
		expect(store.switchedOn(tasks, 'Everything')).toEqual(['Project']);
		// A base written in a note is no file of its own: the note of that path is another thing.
		expect(store.switchedOn(written, 'Everything')).toEqual(['Project']);
	});

	it('should follow in a base written in a note, known by its place, and not in another base written there', () => {
		const other: Place = { kind: 'written', note: 'Projects.base', block: 1 };
		const store = new SwitchStore(device());
		for (const place of [projects, written, other]) {
			store.flip(place, 'Everything', 'Project');
		}

		store.renamed(baseKeyOf(written), 'Project', 'Projects');

		expect(store.switchedOn(written, 'Everything')).toEqual(['Projects']);
		expect(store.switchedOn(other, 'Everything')).toEqual(['Project']);
		expect(store.switchedOn(projects, 'Everything')).toEqual(['Project']);
	});

	it('should be one switch where the new caption was kept as on already', () => {
		const store = new SwitchStore(device());
		for (const caption of ['Projects', 'Project', 'High']) {
			store.flip(projects, 'Everything', caption);
		}

		store.renamed('Projects.base', 'Project', 'Projects');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['Projects', 'High']);
	});

	it('should stay as they are, with nothing written to the device, where the quick filter is not on', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		store.flip(projects, 'Everything', 'High');
		store.flip(tasks, 'Everything', 'Project');
		onThisDevice.writes = 0;

		store.renamed('Projects.base', 'Project', 'Projects');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['High']);
		expect(onThisDevice.writes).toBe(0);
	});
});

describe('the switches of a quick filter that is deleted from its base', () => {
	const projects: Place = { kind: 'tab', base: 'Projects.base' };
	const tasks: Place = { kind: 'tab', base: 'Tasks.base' };
	const embedded: Place = { kind: 'embed', note: 'Home.md', base: 'Projects.base' };

	it('should be gone from every view of every place that shows the base, with the other switches left in their order', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		for (const caption of ['High', 'Project', 'Urgent']) {
			store.flip(projects, 'Everything', caption);
		}
		store.flip(projects, 'Mine', 'Project');
		store.flip(embedded, 'Everything', 'Project');
		store.flip(tasks, 'Everything', 'Project');

		store.forgotten('Projects.base', 'Project');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['High', 'Urgent']);
		expect(store.switchedOn(projects, 'Mine')).toEqual([]);
		expect(store.switchedOn(embedded, 'Everything')).toEqual([]);
		// A base of another file may have a quick filter of the same caption.
		expect(store.switchedOn(tasks, 'Everything')).toEqual(['Project']);
		expect(new SwitchStore(onThisDevice).switchedOn(projects, 'Mine')).toEqual([]);
	});

	it('should stay as they are, with nothing written to the device, where the quick filter is not on', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		store.flip(projects, 'Everything', 'High');
		onThisDevice.writes = 0;

		store.forgotten('Projects.base', 'Project');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['High']);
		expect(onThisDevice.writes).toBe(0);
	});
});

describe('the switches of a quick filter that a view of its base no longer offers', () => {
	const projects: Place = { kind: 'tab', base: 'Projects.base' };
	const tasks: Place = { kind: 'tab', base: 'Tasks.base' };
	const embedded: Place = { kind: 'embed', note: 'Home.md', base: 'Projects.base' };

	it('should clear added and removed views together and preserve a retained switch', () => {
		const local = device();
		const store = new SwitchStore(local);
		store.flip(embedded, 'New', 'Project');
		store.flip(projects, 'Old', 'Project');
		store.flip(embedded, 'Kept', 'Project');
		local.writes = 0;

		store.reassigned('Projects.base', 'Project', ['Old', 'Kept'], ['Kept', 'New']);

		expect(local.writes).toBe(1);
		expect(store.switchedOn(embedded, 'Kept')).toEqual(['Project']);
		expect(store.switchedOn(embedded, 'New')).toEqual([]);
		expect(store.switchedOn(projects, 'Old')).toEqual([]);
	});

	it('should be gone from that view in every place that shows the base, and stay in the other views', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		for (const caption of ['High', 'Project', 'Urgent']) {
			store.flip(projects, 'Everything', caption);
		}
		store.flip(projects, 'Mine', 'Project');
		store.flip(embedded, 'Everything', 'Project');
		store.flip(tasks, 'Everything', 'Project');

		store.removedFromView('Projects.base', 'Everything', 'Project');

		expect(store.switchedOn(projects, 'Everything')).toEqual(['High', 'Urgent']);
		expect(store.switchedOn(embedded, 'Everything')).toEqual([]);
		expect(store.switchedOn(projects, 'Mine')).toEqual(['Project']);
		// A base of another file may have a view of the same name, offering a quick filter of the same caption.
		expect(store.switchedOn(tasks, 'Everything')).toEqual(['Project']);
		expect(new SwitchStore(onThisDevice).switchedOn(embedded, 'Everything')).toEqual([]);
	});

	it('should stay as they are, with nothing written to the device, where the quick filter is not on in that view', () => {
		const onThisDevice = device();
		const store = new SwitchStore(onThisDevice);
		store.flip(projects, 'Everything', 'High');
		store.flip(projects, 'Mine', 'Project');
		onThisDevice.writes = 0;

		store.removedFromView('Projects.base', 'Everything', 'Project');

		expect(store.switchedOn(projects, 'Mine')).toEqual(['Project']);
		expect(onThisDevice.writes).toBe(0);
	});
});
