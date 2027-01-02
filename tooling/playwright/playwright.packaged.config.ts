import { defineConfig } from '@playwright/test'

// The packaged smoke (decision 0019): the real artifact of a package (the AppImage on Linux, the
// unpacked app on macOS and Windows) driven through `_electron`, no web server, one test at a
// time (each test starts its own app). `TTUFX_APP` names the executable. The main suite
// (tooling/playwright/playwright.config.ts) and the unpackaged smoke (tooling/playwright/playwright.desktop.config.ts) never pick
// these files up.
export default defineConfig({
	outputDir: '../../temp/test-results',
	testDir: '../../tests/packaged',
	testMatch: '**/*.spec.ts',
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? [['github'], ['list']] : [['list']],
	use: { trace: 'retain-on-failure' },
	projects: [{ name: 'packaged' }],
})
