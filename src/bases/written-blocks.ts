/**
 * The bases written in the text of a note, as text: each a ```base code block. Which of them a base
 * is, counted from 0 from the top, is how it is known (KTD6); and the text of its block is what Bases
 * saves it to.
 */

/** The first line of a base written in a note, also inside a quote or a list item: what comes before the fence, and the fence. */
function opening(line: string): { before: string; fence: string } | null {
	const before = /^[\s>]*(?:[-*+]\s+|\d+[.)]\s+)?/.exec(line)?.[0] ?? '';
	const fence = /^(`{3,}|~{3,})\s*base\s*$/.exec(line.slice(before.length))?.[1];
	return fence ? { before, fence } : null;
}

/** How many bases written in a note open on the lines above a line, counted from 0. */
export function writtenBasesAbove(text: string, line: number): number {
	return text
		.split('\n')
		.slice(0, line)
		.filter((one) => opening(one) !== null).length;
}

/**
 * What the block of a base written in a note holds, as Bases reads it: the lines between the fence
 * that opens it and the one that closes it, with what puts it in a quote or a list item taken off the
 * front of each, and leading tabs as four spaces each. Null when the note has no such base, or its
 * block is not closed.
 */
export function textOfWrittenBase(text: string, block: number): string | null {
	const lines = text.split('\n').map((line) => line.replace(/\r$/, ''));
	const starts = lines.flatMap((line, at) => {
		const found = opening(line);
		return found ? [{ at, ...found }] : [];
	});
	const start = starts[block];
	if (start === undefined) {
		return null;
	}
	const { at, before, fence } = start;
	// What a quote puts in front of each line of the block, or the room a list item takes.
	const lead = before.includes('>') ? /^\s*(?:>\s?)+/ : new RegExp(`^ {0,${before.length}}`);
	// Closed by a fence of the same mark, at least as long, with nothing after it.
	const close = new RegExp(String.raw`^\s*${fence[0]}{${fence.length},}\s*$`);
	const body: string[] = [];
	for (const line of lines.slice(at + 1)) {
		const bare = line.replace(lead, '');
		if (close.test(bare)) {
			return body.map((one) => one.replace(/^\t+/, (tabs) => '    '.repeat(tabs.length))).join('\n');
		}
		body.push(bare);
	}
	return null;
}
