import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
				'release/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix on macOS, ' +
				'release/win-unpacked/TimeToUnfix.exe on Windows (see AGENTS.md, test:packaged).',
		)
	}
	if (!existsSync(path)) throw new Error(`TTUFX_APP does not exist: ${path}`)
	return path
}

/**
 * Starts the packaged app as a user would. `testSetting` puts the test launch setting
 * (TTUFX_E2E=1) in its environment, which a release must ignore. `--lang=en-US` (or the `lang` asked for)
 * sets the locale the host reports, so that the tests do not depend on the language of the machine. Every launch
 * gets a user data folder of its own (the recent files and the single-instance lock live there),
 * removed when the application closes: the tests never touch the folder of the real application.
 */
/** The content size of the window of every packaged test, smaller than the screen of a CI runner. */
export const WINDOW = { width: 960, height: 640 }

export async function launchPackaged(
	opts: { testSetting?: boolean; lang?: string } = {},
): Promise<Packaged> {
	const executablePath = packagedExecutable()
	const env: Record<string, string> = {}
	for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v
	delete env.TTUFX_E2E
	if (opts.testSetting) env.TTUFX_E2E = '1'
	// An AppImage mounts itself with FUSE, which a CI runner does not have: it extracts and runs.
	if (executablePath.endsWith('.AppImage')) env.APPIMAGE_EXTRACT_AND_RUN = '1'
	const userData = await mkdtemp(join(tmpdir(), 'ttufx-packaged-'))
	const app = await electron.launch({
		executablePath,
		args: [`--lang=${opts.lang ?? 'en-US'}`, `--user-data-dir=${userData}`],
		env,
	})
	app.on('close', () => {
		void rm(userData, { recursive: true, force: true }).catch(() => undefined)
	})
	// Closing or quitting a modified document asks Save, Don't Save or Cancel (spec `desktop-shell`).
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
	// The runners of CI have a smaller screen than a developer's (about 1024 by 768): the window is
	// given one size that fits every screen, so that the points a test clicks are on the board
	// everywhere, locally as in CI.
	await app.evaluate(({ BrowserWindow }, size) => {
		BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height)
	}, WINDOW)
	await page.waitForFunction(
		(size) => window.innerWidth === size.width && window.innerHeight === size.height,
		WINDOW,
	)
	return { app, page, problems, requests }
}

/** Waits until the editor is drawn and its core has answered: the palette is built from the core. */
export async function editorReady(page: Page): Promise<void> {
	await page.getByTestId('palette-baseStronglyAligned').waitFor({ state: 'visible' })
}
