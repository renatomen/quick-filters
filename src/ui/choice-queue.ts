/** Bases updates the live model before confirming a save. A later write could persist a failed change. */
export class ChoiceQueue {
	private tail = Promise.resolve(true);

	async run(save: () => Promise<boolean>): Promise<void> {
		const result = this.tail.then((confirmed) => confirmed && save());
		const next = result.catch(() => false);
		this.tail = next;
		try {
			await result;
		} finally {
			if (this.tail === next) this.tail = Promise.resolve(true);
		}
	}
}
