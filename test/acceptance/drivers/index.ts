import type { ObsidianDriver } from './obsidian-driver';
import { WdioObsidianDriver } from './wdio-obsidian-driver';

/** The one place that chooses which implementation drives Obsidian. */
export const obsidian: ObsidianDriver = new WdioObsidianDriver();
