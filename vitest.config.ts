import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		// Pure logic only. The acceptance specifications run under WebdriverIO, not here.
		include: ['test/unit/**/*.test.ts'],
		// There is no pure logic yet; the first unit test arrives with the first pure module.
		passWithNoTests: true,
	},
});
