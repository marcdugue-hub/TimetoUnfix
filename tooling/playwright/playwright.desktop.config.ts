import { defineConfig } from '@playwright/test'

// The desktop smoke (decision 0017): Electron driven through `_electron`, no web server, one
// worker at a time (each test starts its own app). The main suite (tooling/playwright/playwright.config.ts) never
// picks these files up.
export default defineConfig({
	outputDir: '../../temp/test-results',
	testDir: '../../tests/desktop',
	testMatch: '**/*.spec.ts',
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? [['github'], ['list']] : [['list']],
	use: { trace: 'retain-on-failure' },
	projects: [{ name: 'electron' }],
})
