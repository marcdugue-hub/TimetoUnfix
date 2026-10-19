import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? [['github'], ['list']] : [['list']],
	use: {
		baseURL: 'http://localhost:5173',
		trace: 'retain-on-failure',
	},
	projects: [
		{
			name: 'chromium',
			testIgnore: '**/fluidity.spec.ts',
			use: { ...devices['Desktop Chrome'] },
		},
		{
			name: 'webkit',
			testIgnore: '**/fluidity.spec.ts',
			use: { ...devices['Desktop Safari'] },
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
		{
			name: 'webkit-fluidity',
			testMatch: '**/fluidity.spec.ts',
			dependencies: ['webkit', 'chromium-fluidity'],
			fullyParallel: false,
			use: { ...devices['Desktop Safari'] },
		},
	],
	webServer: {
		command: 'npm run dev',
		url: 'http://localhost:5173',
		reuseExistingServer: !process.env.CI,
	},
})
