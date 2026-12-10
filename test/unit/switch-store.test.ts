import { describe, expect, it } from 'vitest';
import type { Place } from '../../src/state/place-key';
import { SwitchStore, type SwitchStorage } from '../../src/state/switch-store';

/** A device as the store sees it: it keeps the one thing it was last given, and nothing else. */
function device(kept: unknown = null): SwitchStorage & { kept: unknown } {
	return {
		kept,
		read() {
			// What a device keeps is text: nothing of what was handed over is shared with what is read back.
			return this.kept === undefined ? null : (JSON.parse(JSON.stringify(this.kept)) as unknown);
		},
		write(document) {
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
