import { existsSync } from 'node:fs'
import { type ElectronApplication, _electron as electron, type Page } from '@playwright/test'

export interface Packaged {
	app: ElectronApplication
	page: Page
	/** Console errors, uncaught errors and failed requests seen since the window opened. */
	problems: string[]
	/** Every request address of the page, in order. */
	requests: string[]
}

/** The executable of the package under test (`TTUFX_APP`), or a clear error saying what to set. */
export function packagedExecutable(): string {
	const path = process.env.TTUFX_APP
	if (!path) {
		throw new Error(
			'TTUFX_APP is not set. Point it at the executable of a package: the AppImage on Linux, ' +
				'release/mac-arm64/unFIX board.app/Contents/MacOS/unFIX board on macOS, ' +
				'release/win-unpacked/timetounfix.exe on Windows (see AGENTS.md, test:packaged).',
		)
	}
	if (!existsSync(path)) throw new Error(`TTUFX_APP does not exist: ${path}`)
	return path
}

/**
 * Starts the packaged app as a user would. `testSetting` puts the test launch setting
 * (TTUFX_E2E=1) in its environment, which a release must ignore. `--lang=en-US` sets the locale
 * the host reports, so that the tests do not depend on the language of the machine.
 */
export async function launchPackaged(opts: { testSetting?: boolean } = {}): Promise<Packaged> {
	const executablePath = packagedExecutable()
	const env: Record<string, string> = {}
	for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v
	delete env.TTUFX_E2E
	if (opts.testSetting) env.TTUFX_E2E = '1'
	// An AppImage mounts itself with FUSE, which a CI runner does not have: it extracts and runs.
	if (executablePath.endsWith('.AppImage')) env.APPIMAGE_EXTRACT_AND_RUN = '1'
	const app = await electron.launch({ executablePath, args: ['--lang=en-US'], env })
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

/** Waits until the editor is drawn and its core has answered: the palette is built from the core. */
export async function editorReady(page: Page): Promise<void> {
	await page.getByTestId('palette-crewBar').waitFor({ state: 'visible' })
}
