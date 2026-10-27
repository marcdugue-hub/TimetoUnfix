import { fileURLToPath } from 'node:url'
import { type ElectronApplication, _electron as electron, type Page } from '@playwright/test'

export const MAIN = fileURLToPath(new URL('../../electron/dist/main.js', import.meta.url))

export interface Desktop {
	app: ElectronApplication
	page: Page
	/** Console errors, uncaught errors and failed requests seen since the window opened. */
	problems: string[]
	/** Every request address of the page, in order. */
	requests: string[]
}

/**
 * Starts the unpackaged app. `hook` is the test launch setting (TTUFX_E2E=1), which gives the page
 * its test hook; without it the app starts as a user would start it. `lang` is Chromium's `--lang`
 * switch, which sets the locale the host reports (`en-US` by default).
 */
export async function launch(opts: { hook?: boolean; lang?: string } = {}): Promise<Desktop> {
	const env: Record<string, string> = {}
	for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v
	if (opts.hook === false) delete env.TTUFX_E2E
	else env.TTUFX_E2E = '1'
	// English unless a test asks otherwise, so that the tests do not depend on the machine's language.
	const args = [MAIN, `--lang=${opts.lang ?? 'en-US'}`]
	const app = await electron.launch({ args, env })
	// Closing or quitting a modified window asks Save, Don't Save or Cancel (spec `desktop-shell`).
	// A test that does not look at that question must not leave a real native dialog open until
	// the timeout: by default the question is answered "Don't Save" (button 1). `stubDialogs`
	// replaces this answer for a test that checks the question.
	await app.evaluate(({ dialog }) => {
		;(dialog as unknown as Record<string, unknown>).showMessageBox = async () => ({
			response: 1,
			checkboxChecked: false,
		})
	})
	const page = await app.firstWindow()
	const problems: string[] = []
	const requests: string[] = []
	page.on('console', (m) => {
		if (m.type() === 'error') problems.push(`console: ${m.text()}`)
	})
	page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
	page.on('request', (r) => requests.push(r.url()))
	page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`))
	return { app, page, problems, requests }
}

/**
 * Runs an action that makes the app open a window, and returns the page of that window once its
 * board is ready. The listener is set before the action, so that no event is missed.
 */
export async function windowOpenedBy(
	app: ElectronApplication,
	action: () => Promise<unknown>,
): Promise<Page> {
	const opened = app.waitForEvent('window')
	await action()
	const page = await opened
	await page.waitForFunction(() => window.__e2e?.ready === true)
	return page
}
