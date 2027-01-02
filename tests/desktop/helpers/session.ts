import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test as base, type ElectronApplication, type Page } from '@playwright/test'
import { buildTtufx, createShape, modifier, readTtufx, type TtufxParts } from '../../e2e/helpers'
import { type Desktop, type LaunchOptions, launch, windowOpenedBy } from './app'
import { type Dialogs, stubDialogs } from './dialogs'

export interface Session extends Desktop {
	dialogs: Dialogs
}

/** The answer "Don't Save" of the close and quit questions (design D7), for the fixture's teardown. */
const DONT_SAVE = 1

export type StartOptions = LaunchOptions

/**
 * `test` with a `start` fixture: it launches the unpackaged app with the native dialogs stubbed,
 * waits for the first board, and closes the app and removes its temporary folder after the test,
 * whatever happens.
 */
export const test = base.extend<{ start: (opts?: StartOptions) => Promise<Session> }>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixtures a function needs from this pattern
	start: async ({}, use) => {
		const sessions: Session[] = []
		await use(async (opts = {}) => {
			const desktop = await launch(opts)
			const dialogs = await stubDialogs(desktop.app)
			const session = { ...desktop, dialogs }
			sessions.push(session)
			await desktop.page.waitForFunction(() => window.__e2e?.ready === true)
			return session
		})
		for (const s of sessions) {
			// The test is over. Closing the application closes its windows, and a modified document
			// asks before it goes: the answers discard it, so that the fixture always removes the
			// app, whatever the test left open (spec `desktop-shell`, "Closing a modified window
			// asks"). The stub of `launch` is replaced whenever a test reads the dialogs, so the
			// answers are queued here, on the stub the session actually holds.
			await s.dialogs.answerMessageBox(...Array<number>(32).fill(DONT_SAVE)).catch(() => undefined)
			await s.app.close().catch(() => undefined)
			await s.dialogs.dispose()
			await rm(s.userData, { recursive: true, force: true }).catch(() => undefined)
		}
	},
})

export { expect } from '@playwright/test'

export type Command = 'save' | 'saveAs' | 'open'

/** Presses the shortcut of a command in a window, as the user does. */
export async function press(page: Page, command: Command): Promise<void> {
	const mod = await modifier(page)
	const keys = { save: 's', saveAs: 'Shift+s', open: 'o' } as const
	await page.keyboard.press(`${mod}+${keys[command]}`)
}

/** Writes a `.ttufx` file in a folder and returns its path. */
export async function writeDoc(dir: string, name: string, parts?: TtufxParts): Promise<string> {
	const path = join(dir, name)
	await writeFile(path, buildTtufx(parts))
	return path
}

/** Reads a `.ttufx` file as any other tool would. */
export async function readDoc(path: string) {
	return readTtufx(new Uint8Array(await readFile(path)))
}

/** The shapes a file holds, or `null` while it does not exist (for `expect.poll`, which stops on a throw). */
export async function savedShapes(path: string) {
	try {
		return (await readDoc(path)).document.shapes
	} catch {
		return null
	}
}

/** Replaces a file by a folder of the same name, so that a write over it fails. */
export async function replaceByFolder(path: string): Promise<void> {
	await rm(path, { force: true })
	await mkdir(path)
}

/** The title of the window that shows a page. */
export async function titleOf(app: ElectronApplication, page: Page): Promise<string> {
	const win = await app.browserWindow(page)
	return win.evaluate((w) => w.getTitle())
}

/** Press Open in a window and answer the dialog with a file: returns the page of the new window. */
export async function openThrough(
	s: Session,
	from: Page,
	path: string,
	via: 'keyboard' | 'button' = 'keyboard',
): Promise<Page> {
	await s.dialogs.answerOpen(path)
	return windowOpenedBy(s.app, async () => {
		if (via === 'button') await from.getByTestId('open-button').click()
		else await press(from, 'open')
	})
}

/**
 * Asks the window of a page to close, as its close button does (spec `desktop-shell`, "Closing a
 * modified window asks"): the shell's question, if any, follows this call.
 */
export async function closeWindow(app: ElectronApplication, page: Page): Promise<void> {
	await (await app.browserWindow(page)).evaluate((w) => w.close())
}

/**
 * Quits the application from its main process, as the Quit entry of the menu, the File menu of
 * Linux and Windows, or the system asks: the questions, if any, follow this call.
 */
export async function quitApp(app: ElectronApplication): Promise<void> {
	await app
		.evaluate(({ app: instance }) => {
			instance.quit()
		})
		.catch(() => undefined)
}

/** True once the application has ended: an evaluate on a closed application rejects. */
export async function applicationEnded(app: ElectronApplication): Promise<boolean> {
	try {
		await app.evaluate(() => true)
		return false
	} catch {
		return true
	}
}

/**
 * Changes the document of a window with one real gesture: draws a Crew bar on a free point of the
 * board, which records one history step and so marks the document modified.
 */
export async function modifyWindow(page: Page): Promise<void> {
	await createShape(page, 'crewBar', { x: 900, y: 600 })
}

/**
 * The document-edited state of the window of a page, or `null` on a platform that has no such
 * state (spec `desktop-shell`, "A modified window shows it in its title"). macOS is the only one:
 * elsewhere Electron's `isDocumentEdited` exists but always answers false (change ci-online,
 * design D4).
 */
export async function editedStateOf(app: ElectronApplication, page: Page): Promise<boolean | null> {
	if ((await app.evaluate(() => process.platform)) !== 'darwin') return null
	const win = await app.browserWindow(page)
	return win.evaluate((w) => w.isDocumentEdited())
}

/**
 * Presses Open in a window and answers the dialog without waiting for a window to open: the
 * counterpart of `openThrough` for a file the application must not open again (spec
 * `desktop-shell`, "A file is open in at most one window").
 */
export async function askOpen(s: Session, from: Page, path: string): Promise<void> {
	const answered = await from.evaluate(() => window.__e2e?.openCount() ?? 0)
	await s.dialogs.answerOpen(path)
	await press(from, 'open')
	await from.waitForFunction((n) => (window.__e2e?.openCount() ?? 0) > n, answered)
}

/** Gives the page a moment to finish a command that must change nothing, before a negative check. */
export async function settle(page: Page): Promise<void> {
	await page.waitForTimeout(300)
}

/**
 * Waits until the page of a window has finished loading and its board is ready. A window that is
 * handed a document reloads its page (design D3): the test hook of the new page is not ready yet
 * when the reload starts.
 */
export async function awaitReady(page: Page): Promise<void> {
	await page.waitForFunction(() => window.__e2e?.ready === true)
}
