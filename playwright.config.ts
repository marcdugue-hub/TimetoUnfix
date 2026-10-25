import { defineConfig, devices } from '@playwright/test'

/**
 * The port of the dev server the suite drives. 5173 by default; `TTUFX_PORT` lets a run use
 * another one when the default port is already taken by another checkout (or by a server this
 * run must not kill).
 */
const PORT = process.env.TTUFX_PORT ?? '5173'
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? [['github'], ['list']] : [['list']],
	use: {
		baseURL: BASE_URL,
		trace: 'retain-on-failure',
	},
	projects: [
		{
			name: 'chromium',
			testIgnore: '**/fluidity.spec.ts',
			use: { ...devices['Desktop Chrome'] },
		},
		// Measures run after the others and alone, so that parallel workers do not take part in
		// the frame intervals (use --no-deps to run them directly).
		{
			name: 'chromium-fluidity',
			testMatch: '**/fluidity.spec.ts',
			dependencies: ['chromium'],
			fullyParallel: false,
			use: { ...devices['Desktop Chrome'] },
		},
	],
	webServer: {
		command: `npm run dev -- --port ${PORT}`,
		url: BASE_URL,
		reuseExistingServer: !process.env.CI,
	},
})
