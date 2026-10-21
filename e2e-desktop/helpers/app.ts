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
 * its test hook; without it the app starts as a user would start it.
 */
export async function launch(opts: { hook?: boolean } = {}): Promise<Desktop> {
	const env: Record<string, string> = {}
	for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v
	if (opts.hook === false) delete env.TTUFX_E2E
	else env.TTUFX_E2E = '1'
	const app = await electron.launch({ args: [MAIN], env })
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

declare global {
	interface Window {
		/** The preload's API (electron/preload.ts); absent in a plain browser. */
		ttufx?: {
			readonly platform: string
			onMenuCommand(callback: (command: string) => void): () => void
		}
	}
}
