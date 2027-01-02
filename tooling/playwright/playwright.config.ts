import { resolve } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

/**
 * The port of the dev server the suite drives. 5173 by default; `TTUFX_PORT` lets a run use
 * another one when the default port is already taken by another checkout (or by a server this
 * run must not kill).
 */
const PORT = process.env.TTUFX_PORT ?? '5173'
const BASE_URL = `http://localhost:${PORT}`
/**
 * The port of the board-server the live-sync tests join (collab-spike, design D8). 7171 by
 * default; `TTUFX_SERVER_PORT` moves it like `TTUFX_PORT` moves the dev server.
 */
const SERVER_PORT = process.env.TTUFX_SERVER_PORT ?? '7171'
/**
 * The port of the board-server that serves the built web page with its content security policy
 * (change `online-client`, design D9). 7172 by default; `TTUFX_SERVED_PORT` moves it.
 */
const SERVED_PORT = process.env.TTUFX_SERVED_PORT ?? '7172'
/** The blob reporter of the CI shards writes under temp/ with the other outputs. */
process.env.PLAYWRIGHT_BLOB_OUTPUT_DIR ??= resolve('temp/blob-report')
/**
 * The cross-browser smoke (change `cross-browser-smoke`, design D1): Firefox and WebKit run the
 * smoke suite, WebKit with the iPhone and iPad profiles runs the tap-only touch tests. The three
 * projects exist only under `TTUFX_CROSS_BROWSER=1`, so that every other run stays on Chromium.
 */
const CROSS_BROWSER = process.env.TTUFX_CROSS_BROWSER === '1'
const crossBrowserProjects = [
	{
		name: 'firefox',
		testMatch: '**/cross-browser.spec.ts',
		use: { ...devices['Desktop Firefox'] },
	},
	{
		name: 'webkit',
		testMatch: '**/cross-browser.spec.ts',
		use: { ...devices['Desktop Safari'] },
	},
	{
		// The contexts set their own device (`PHONE`, `TABLET` of `tests/e2e/helpers/touch.ts`).
		name: 'webkit-touch',
		testMatch: ['**/touch.spec.ts', '**/phone-follow.spec.ts'],
		grep: /@tap-only/,
		use: { ...devices['Desktop Safari'] },
	},
]

export default defineConfig({
	outputDir: resolve('temp/test-results'),
	testDir: resolve('tests/e2e'),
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
		...(CROSS_BROWSER ? crossBrowserProjects : []),
	],
	webServer: [
		{
			cwd: process.cwd(),
			command:
				process.env.TTUFX_PREBUILT_WEB === '1'
					? `npx vite --port ${PORT}`
					: `npm run dev -- --port ${PORT}`,
			url: BASE_URL,
			timeout: 300_000,
			reuseExistingServer: !process.env.CI,
		},
		{
			// The relay of the online boards, built and started from the sources (no Docker in tests).
			cwd: process.cwd(),
			command: 'bash tests/e2e/live-sync/start-server.sh',
			url: `http://127.0.0.1:${SERVER_PORT}/health`,
			env: { TTUFX_SERVER_PORT: SERVER_PORT },
			reuseExistingServer: !process.env.CI,
			// The first run compiles the server.
			timeout: 300_000,
		},
		{
			// The built page served by the board-server under its policy (online-client, design D9),
			// after the dev server, whose `predev` built the core package the page bundles.
			cwd: process.cwd(),
			command: 'bash tests/e2e/online-client/start-served.sh',
			url: `http://127.0.0.1:${SERVED_PORT}/healthz`,
			env: { TTUFX_SERVED_PORT: SERVED_PORT },
			reuseExistingServer: !process.env.CI,
			timeout: 300_000,
		},
	],
})
