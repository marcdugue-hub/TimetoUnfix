import { spawn } from 'node:child_process'
import { mkdtemp } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type ElectronApplication, _electron as electron, type Page } from '@playwright/test'
import { devExecutable } from '../../../tooling/scripts/name-electron'

export const MAIN = fileURLToPath(new URL('../../../apps/desktop/dist/main.js', import.meta.url))

/**
 * The Electron binary the smoke starts, the first launch and a second one alike: on macOS the one
 * inside `node_modules/electron/dist/TimeToUnfix.app` when the naming step made it, so that the
 * system registers the app from a bundle named TimeToUnfix (design D2 of the change dock-name).
 */
export const ELECTRON = devExecutable({
	root: fileURLToPath(new URL('../../..', import.meta.url)),
	platform: process.platform,
	electronPath: createRequire(import.meta.url)('electron') as unknown as string,
})

export interface Desktop {
	app: ElectronApplication
	page: Page
	/** Console errors, uncaught errors and failed requests seen since the window opened. */
	problems: string[]
	/** Every request address of the page, in order. */
	requests: string[]
	/**
	 * The user data folder of the application: the recent files and the single-instance lock live
	 * there. A test that restarts the application hands the same folder to `launch` again.
	 */
	userData: string
}

export interface LaunchOptions {
	hook?: boolean
	lang?: string
	/** A folder to reuse, so that a restart sees the recent files of the previous session. */
	userData?: string
	/**
	 * Arguments of the application, after the switches: the path of a `.ttufx` file is what the
	 * system hands a desktop application on the command line (spec `desktop-shell`).
	 */
	args?: string[]
	/**
	 * Extra environment variables of the application (change `agent-skill`): the install for
	 * Claude Code writes into the home folder, which a test points at a temporary folder through
	 * `HOME` and `USERPROFILE`.
	 */
	env?: Record<string, string>
}

/**
 * Starts the unpackaged app. `hook` is the test launch setting (TTUFX_E2E=1), which gives the page
 * its test hook; without it the app starts as a user would start it. `lang` is Chromium's `--lang`
 * switch, which sets the locale the host reports (`en-US` by default). Every launch gets its own
 * user data folder unless the test hands one: the single-instance lock of the application makes
 * that necessary, and it isolates the recent files.
 */
export async function launch(opts: LaunchOptions = {}): Promise<Desktop> {
	const env: Record<string, string> = {}
	for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v
	if (opts.hook === false) delete env.TTUFX_E2E
	else env.TTUFX_E2E = '1'
	Object.assign(env, opts.env ?? {})
	// A folder of its own per app. The caller removes it with its own teardown, which is what the
	// desktop fixture does; a test that restarts the app passes the same one back.
	const userData = opts.userData ?? (await mkdtemp(join(tmpdir(), 'ttufx-user-')))
	// English unless a test asks otherwise, so that the tests do not depend on the machine's language.
	const args = [
		MAIN,
		`--lang=${opts.lang ?? 'en-US'}`,
		`--user-data-dir=${userData}`,
		...(opts.args ?? []),
	]
	const app = await electron.launch({ executablePath: ELECTRON, args, env })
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
	return { app, page, problems, requests, userData }
}

/**
 * Starts a second copy of the application on the same user data folder, with a file, and waits
 * until it has ended (spec `desktop-shell`, "A second launch opens its file in the running
 * instance"). A second instance quits at once — Playwright's `_electron.launch` waits for a
 * debugger a quitting process cannot serve, so the binary is started directly (design D9).
 */
export async function secondInstance(file: string, userData: string): Promise<void> {
	const child = spawn(ELECTRON, [MAIN, '--lang=en-US', `--user-data-dir=${userData}`, file], {
		env: { ...process.env, TTUFX_E2E: '1' },
		stdio: 'ignore',
	})
	try {
		await new Promise<void>((ended, failed) => {
			child.on('error', failed)
			child.on('exit', () => ended())
		})
	} finally {
		if (child.exitCode === null) child.kill()
	}
}

/**
 * Hands the running application a path the way macOS does after a double click on a document:
 * the `open-file` event of the main process, which the shell honours with or without a window
 * (spec `desktop-shell`, "The application receives the files of the system").
 */
export async function handOver(app: ElectronApplication, path: string): Promise<void> {
	await app.evaluate(({ app: instance }, file) => {
		instance.emit('open-file', { preventDefault: () => {} }, file)
	}, path)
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
