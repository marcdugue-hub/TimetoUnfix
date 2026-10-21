import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test as base, type ElectronApplication, type Page } from '@playwright/test'
import { buildTtufx, modifier, readTtufx, type TtufxParts } from '../../e2e/helpers'
import { type Desktop, launch, windowOpenedBy } from './app'
import { type Dialogs, stubDialogs } from './dialogs'

export interface Session extends Desktop {
	dialogs: Dialogs
}

export interface StartOptions {
	hook?: boolean
	lang?: string
}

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
			await s.app.close().catch(() => undefined)
			await s.dialogs.dispose()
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

/** Gives the page a moment to finish a command that must change nothing, before a negative check. */
export async function settle(page: Page): Promise<void> {
	await page.waitForTimeout(300)
}
