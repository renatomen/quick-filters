/**
 * A place a base is shown at. Whatever is kept by place is the same wherever that place is on
 * screen: in two tabs of one base, or in two embeds of one base in one note.
 */
export type Place =
	/** A base in a tab of its own, known by the path of the base file. */
	| { kind: 'tab'; base: string }
	/** A base embedded in a note, known by the path of the note and the path of the base file. */
	| { kind: 'embed'; note: string; base: string }
	/** A base written in a note, known by the path of the note and which of the bases written there it is, counted from 0. */
	| { kind: 'written'; note: string; block: number };

/**
 * The text that stands for a place wherever something is kept by place: equal for the same place,
 * different for any other. It is a list written as JSON, so that no path can be mistaken for part
 * of another, and so that the kind and the paths can be read back from it.
 */
export function placeKey(place: Place): string {
	switch (place.kind) {
		case 'tab':
			return JSON.stringify(['tab', place.base]);
		case 'embed':
			return JSON.stringify(['embed', place.note, place.base]);
		case 'written':
			return JSON.stringify(['written', place.note, place.block]);
	}
}
