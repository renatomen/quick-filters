import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		// Pure logic only. The acceptance specifications run under WebdriverIO, not here.
		include: ['test/unit/**/*.test.ts'],
		coverage: {
			provider: 'v8',
			include: ['src/**/*.ts'],
			reporter: ['lcovonly', 'text-summary'],
		},
	},
});
