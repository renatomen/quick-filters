/**
 * A place a base is shown at. So far the only kind is a tab of the base's own, known by the path
 * of the base file. Two tabs of one base are the same place.
 */
export interface Place {
	/** The path of the base file in the vault. */
	base: string;
}

/** The text that stands for a place wherever something is kept by place: equal for the same place, different for any other. */
export function placeKey(place: Place): string {
	return JSON.stringify(['tab', place.base]);
}
