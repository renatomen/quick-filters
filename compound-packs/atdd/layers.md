---
title: Drive Obsidian through the four acceptance layers
applies_when: Implementing an acceptance example, changing test data, adding driver operations or investigating a flaky interaction.
status: working-rule
---

1. In `test/acceptance/specs/`, create the example’s own notes, bases and device state in a sandbox vault. Reset shared state and dismiss transient UI. Keep deletion and moves inside the sandbox with local trash.
2. In `dsl/`, express intent and observable outcomes in domain terms. Add only the operation the example needs.
3. In `drivers/obsidian-driver.ts`, describe the capability without selectors, host objects or automation details.
4. In `drivers/wdio-obsidian-driver.ts`, perform user actions and read the actual rendered result. Keep WebdriverIO, selectors and Obsidian internals here. Use the driver for controlled file observations such as the base bytes.

Wait for a condition with `eventually` or check it throughout a window with `steadily`. Fixed sleeps make timing accidental. A flag set inside the plugin cannot prove what the user saw.
