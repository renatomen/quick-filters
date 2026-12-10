import { parseYaml, stringifyYaml, type App, type TFile } from 'obsidian';
import { changeBase, type Changed, type Yaml } from '../definitions/writer';

/** Obsidian's own reading and writing of YAML, which is how Bases reads and writes a base. */
const YAML: Yaml = { parse: (text) => parseYaml(text) as unknown, stringify: (value) => stringifyYaml(value) };

/**
 * Changes the file of a base for an authoring action, through the one writer of base files: the
 * file is read, changed as `how` says, and written, once. Answers with what `how` made of the
 * base, or with why the file was left as it is.
 */
export function change<Made extends Changed, Reason extends string>(
	app: App,
	baseFile: TFile,
	how: (base: unknown) => Made | { refused: Reason },
): Promise<Made | { refused: Reason | 'unreadable' }> {
	return changeBase(app.vault, YAML, baseFile, how);
}
