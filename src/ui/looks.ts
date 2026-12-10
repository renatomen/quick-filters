import type { ViewState } from '../bases/capability';

/**
 * How a quick filter is drawn in a view, as a toggle or as a row of the list:
 *
 * - `off`: it is not switched on.
 * - `applying`: it is switched on, and the notes on screen are not known to be narrowed by it. It
 *   is neither on nor off, and can be switched.
 * - `on`: it is switched on, and the view was seen to draw its notes narrowed by it.
 * - `disabled`: it cannot be switched, because quick filters are unavailable in the view. Nothing
 *   is drawn as on then, whatever is remembered as switched on.
 */
export type Look = 'off' | 'applying' | 'on' | 'disabled';

/**
 * How each quick filter a view offers is to be drawn, by caption, given how they were drawn before,
 * which of them are switched on in the view, and how the view stands with those.
 *
 * - `pending`: one that is switched on is applying. One already drawn as on stays so: the notes on
 *   screen were seen narrowed by it, and still are until the view draws again.
 * - `available`: every one that is switched on is on.
 * - `unavailable`: every one is disabled.
 *
 * A view that was unavailable goes on drawing every one as disabled while it is pending: only
 * being seen narrowed ends that. One that is not switched on is off, unless it is disabled.
 */
export function looksOf(before: ReadonlyMap<string, Look>, offered: string[], switchedOn: string[], state: ViewState): Map<string, Look> {
	const wasDisabled = Array.from(before.values()).includes('disabled');
	const disabled = state === 'unavailable' || (state === 'pending' && wasDisabled);
	return new Map(
		offered.map((caption): [string, Look] => {
			if (disabled) {
				return [caption, 'disabled'];
			}
			if (!switchedOn.includes(caption)) {
				return [caption, 'off'];
			}
			return [caption, state === 'available' || before.get(caption) === 'on' ? 'on' : 'applying'];
		}),
	);
}
