import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import type { NoteMode, NotePart, NoteProperties } from '../drivers/obsidian-driver';
import { eventually } from './eventually';
import { steadily } from './steadily';

/**
 * How long after a step the file of a note is watched for a change. A base written in a note is saved
 * by Bases a tenth of a second after a change made in reading view, and by the note's editor about two
 * seconds after one made in live preview, so a note that will be written is written within this time.
 */
const SAVE_WINDOW_MS = 4000;

export const notes = {
	async create(name: string, properties?: NoteProperties): Promise<void> {
		await obsidian.createNote(name, properties);
	},

	/** Creates a note that carries the given tags. */
	async createTagged(name: string, ...tags: string[]): Promise<void> {
		await obsidian.createNote(name, { tags });
	},

	/** Creates a note that holds the given parts in order: text, embedded bases, bases written in the note. */
	async createHolding(name: string, ...parts: NotePart[]): Promise<void> {
		await obsidian.createNote(name, {}, parts);
	},

	/** Creates this many notes, named by the given name and a number, each with a line of text. */
	async createMany(count: number, name: string): Promise<void> {
		await obsidian.createNotes(count, name);
	},

	/** Closes the note: every tab that shows it. */
	async close(name: string): Promise<void> {
		await obsidian.closeNote(name);
	},

	/** Opens the note for editing in a pane beside what is on screen, which stays on screen. */
	async openBeside(name: string): Promise<void> {
		await obsidian.openNoteBeside(name);
	},

	/** Scrolls the note, which is in front, to its end, the way a user does. */
	async scrollToEnd(name: string): Promise<void> {
		await obsidian.scrollNoteToEnd(name);
	},

	/** Types the text at the end of the note, which is in front for editing, the way a user does. */
	async typeInto(name: string, text: string): Promise<void> {
		await obsidian.typeIntoNote(name, text);
	},

	/** Opens the note in a tab of its own, for reading or for editing. */
	async open(name: string, mode: NoteMode): Promise<void> {
		await obsidian.openNote(name, mode);
	},

	/** A note as its file holds it. */
	note(name: string) {
		return {
			/** Remembers the file of the note as it is on disk right now, byte for byte. */
			async rememberedAsItIs() {
				const before = Buffer.from(await obsidian.bytesOfNote(name));
				return {
					/**
					 * The file of the note holds the very bytes it held when it was remembered, and goes on
					 * holding them for as long as Bases or the note's editor could still be about to save it.
					 */
					async shouldBeExactlyAsItWas(): Promise<void> {
						await steadily(async () => {
							const now = Buffer.from(await obsidian.bytesOfNote(name));
							assert.ok(
								now.equals(before),
								`The file of the note "${name}" is not exactly as it was.\n` +
									`It was, in ${before.length} bytes:\n${before.toString()}\nIt is, in ${now.length} bytes:\n${now.toString()}`,
							);
						}, SAVE_WINDOW_MS);
					},
				};
			},

			/** A base written in the note, by its position among the bases written there, counted from 1, as the file of the note holds it. */
			writtenBase(position: number) {
				const description = `base ${position} written in the note "${name}"`;
				return {
					/**
					 * The block of the base holds exactly the content given, as data: every key with what it
					 * holds, and nothing more, whatever the order of the keys and however the block is laid out.
					 */
					async shouldHold(content: Record<string, unknown>): Promise<void> {
						await eventually(async () => {
							const { content: held } = await obsidian.writtenBaseOnDisk(name, position);
							assert.deepEqual(held, content, `The ${description} does not hold what is expected`);
						});
					},

					/** Remembers the text of the note around the block of the base, before it and after it, as it is on disk right now. */
					async rememberedWithWhatSurroundsIt() {
						const { before, after } = await obsidian.writtenBaseOnDisk(name, position);
						return {
							/**
							 * The note holds, before and after the block of the base, the very text it held there when it was
							 * remembered, and goes on holding it for as long as Bases or the note's editor could still be about to save it.
							 */
							async shouldBeSurroundedExactlyAsItWas(): Promise<void> {
								await steadily(async () => {
									const now = await obsidian.writtenBaseOnDisk(name, position);
									assert.equal(now.before, before, `The note "${name}" is not exactly as it was before the ${description}`);
									assert.equal(now.after, after, `The note "${name}" is not exactly as it was after the ${description}`);
								}, SAVE_WINDOW_MS);
							},
						};
					},
				};
			},
		};
	},
};
