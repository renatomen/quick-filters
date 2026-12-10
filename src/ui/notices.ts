import { Notice } from 'obsidian';

/** What quick filters say in passing, by the reason they have to say it. */
const MESSAGES = {
	/** A view was found that cannot be narrowed. Which one, and for how long, the view says itself. */
	unavailable: 'Quick filters are unavailable: a view cannot be narrowed, so it is showing all its notes.',
};

/** A reason quick filters have to say something in passing. */
export type NoticeReason = keyof typeof MESSAGES;

/**
 * Says things in passing: in a notice of Obsidian, which is on screen for a few seconds and then
 * goes, or goes when it is clicked. A thing is said once for each reason for as long as these
 * notices live, which is for as long as the plugin runs: the first view that has the reason raises
 * the notice, a later one does not. Whatever has to stay readable is said where it holds, not here.
 */
export class Notices {
	private readonly raised = new Set<NoticeReason>();

	/** Raises the notice for a reason, unless it was raised before. */
	raiseOnce(reason: NoticeReason): void {
		if (this.raised.has(reason)) {
			return;
		}
		this.raised.add(reason);
		new Notice(MESSAGES[reason]);
	}
}
