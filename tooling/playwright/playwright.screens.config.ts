import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

/**
 * The captures of `npm run screenshots` (change `provider-assets-and-screenshots`, design D5,
 * decision 0141): the servers and ports of the e2e suite, the tests of `tests/e2e/screens/` only, one
 * Chromium at 1280 by 800. The default configuration matches `*.spec.ts` only, so the e2e suite
 * and CI never run these.
 */
export default defineConfig({
	...base,
	outputDir: '../../temp/test-results',
	testDir: '../../tests/e2e/screens',
	testMatch: '**/*.screen.ts',
	retries: 0,
	reporter: [['list']],
	projects: [
		{
			name: 'chromium',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1280, height: 800 },
				deviceScaleFactor: 1,
				locale: 'en-US',
			},
		},
	],
})
