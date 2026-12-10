import { describe, expect, it } from 'vitest';
import type { Place } from '../../src/state/place-key';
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
