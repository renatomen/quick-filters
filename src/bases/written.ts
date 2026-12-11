import { MarkdownView, type App, type TFile } from 'obsidian';
import type { BasesController } from './internals';

/**
 * Bases written in notes: a ```base code block in the text of a note, which Bases draws where the
 * block is, in reading view and in live preview alike. Such a base has no file. It is known by the
 * note and by which of the bases written in the note it is, counted from 0 from the top (KTD6).
 */

/** A base written in a note: the note, and which of the bases written there it is, counted from 0. */
export interface WrittenBase {
	note: TFile;
	block: number;
}

/** What Bases puts around a base written in a note: the element of its code block. */
const WRITTEN = '.block-language-base';

/** The first line of a base written in a note, also inside a quote or a list item. */
const START_OF_WRITTEN_BASE = /^[\s>]*(?:[-*+]\s+|\d+[.)]\s+)?(?:`{3,}|~{3,})\s*base\s*$/;

/** Whether a controller runs a base written in a note. */
export function isWritten(controller: BasesController): boolean {
	return controller.viewContainerEl.closest(WRITTEN) !== null;
}

/**
 * The base written in a note that a controller runs: the note it was made for, and which of the
 * bases written there it is. Null when the controller runs no such base, or when no note shown in a
 * tab holds it (a note drawn inside another, a canvas, a popover: not served).
 *
 * A note shown for reading runs each of its bases twice, the one drawn and the one of the editor kept
 * hidden behind it: both are found, and both are the same base.
 */
export function writtenBaseOf(app: App, controller: BasesController): WrittenBase | null {
	const blockEl = controller.viewContainerEl.closest(WRITTEN);
	// Bases makes the controller of a base written in a note with that note as its current file.
	const note = controller.currentFile;
	if (!blockEl || !note) {
		return null;
	}
	for (const leaf of app.workspace.getLeavesOfType('markdown')) {
		const view = leaf.view;
		if (!(view instanceof MarkdownView) || view.file !== note) {
			continue;
		}
		const where = lineIn(view, blockEl);
		if (where) {
			const above = where.text.split('\n').slice(0, where.line).filter((line) => START_OF_WRITTEN_BASE.test(line)).length;
			// A quote or a list item can hold more than one base, all drawn in the one element the line is that of.
			const before = Array.from(where.el.querySelectorAll(WRITTEN)).indexOf(blockEl);
			return { note, block: above + Math.max(before, 0) };
		}
	}
	return null;
}

/**
 * The line of the note a base written in it is drawn at, with the text of the note those lines are
 * of and the element that line is drawn as; null when the view of the note does not draw it.
 */
function lineIn(view: MarkdownView, blockEl: Element): { text: string; line: number; el: Element } | null {
	// Reading view: the part of the note the block is drawn in, which knows the line it starts at.
	const info = view.previewMode.renderer.getSectionInfo(blockEl);
	if (info) {
		return { text: info.text, line: info.lineStart, el: sectionElOf(view, blockEl) ?? blockEl };
	}
	// Live preview, and the editor kept hidden behind reading view: where the editor draws the block.
	const editor = view.editor.cm;
	if (!editor.dom.contains(blockEl)) {
		return null;
	}
	const { doc } = editor.state;
	return { text: doc.toString(), line: doc.lineAt(editor.posAtDOM(blockEl)).number - 1, el: blockEl.closest('.cm-embed-block') ?? blockEl };
}

/** The element of the part of the note, in reading view, that a block is drawn in. */
function sectionElOf(view: MarkdownView, blockEl: Element): Element | undefined {
	return view.previewMode.renderer.sections.find((section) => section.el.contains(blockEl))?.el;
}
