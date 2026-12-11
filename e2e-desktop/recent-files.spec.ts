import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ElectronApplication, Page } from '@playwright/test'
import { base, readDocument, readHistory, readShapes } from '../e2e/helpers'
import { chooseMenuItem, recentMenu } from './helpers/menu'
import { recentFiles } from './helpers/recent'
import {
	applicationEnded,
	awaitReady,
	closeWindow,
	expect,
	openThrough,
	press,
	quitApp,
	readDoc,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

const PLAN = { shapes: [base('A', 100, 100)] }
const OTHER = { shapes: [base('B', 500, 100)] }
const SAVE_FAILED = 'This file could not be saved.'
const INVALID = 'This file is not a valid document.'

/** The ids of the shapes a page shows. */
async function idsOf(page: Page): Promise<string[]> {
	return (await readShapes(page)).map((shape) => shape.id)
}

/** The names of the recent files, as the File menu shows them. */
async function entryNames(app: ElectronApplication): Promise<string[]> {
	return (await recentMenu(app)).files
}

/** The id and the focus state of the window server for a page. */
async function windowId(s: { app: ElectronApplication }, page: Page): Promise<number> {
	return (await s.app.browserWindow(page)).evaluate((w) => w.id)
}

async function minimize(s: { app: ElectronApplication }, page: Page): Promise<boolean> {
	const win = await s.app.browserWindow(page)
	await win.evaluate((w) => w.minimize())
	return win.evaluate((w) => w.isMinimized())
}

test.describe('The File menu opens the recent files', () => {
	test('Open Recent lists the file of an Open', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })

		await openThrough(s, s.page, plan)

		await expect.poll(() => entryNames(s.app)).toEqual(['plan.ttufx'])
		const menu = await recentMenu(s.app)
		expect(menu.label).toBe('Open Recent')
		// The submenu comes after Open and before Save.
		expect(menu.rank).toEqual({ afterOpen: true, beforeSave: true })
	})

	test('Open Recent lists the file of a Save', async ({ start }) => {
		const s = await start()
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		const other = join(s.dialogs.dir, 'other.ttufx')
		await s.dialogs.answerSave(plan)
		await press(s.page, 'save')
		await expect.poll(() => recentFiles(s.userData)).toEqual([plan])
		await s.dialogs.answerSave(other)
		await press(s.page, 'saveAs')

		await expect.poll(() => entryNames(s.app)).toEqual(['other.ttufx', 'plan.ttufx'])
	})

	test('Choosing a recent file opens it', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		// The window that held it closes: the file is in the recent files, and open in no window.
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)

		await chooseMenuItem(s.app, 'recent-0')

		await expect.poll(() => titleOf(s.app, s.page)).toBe('plan.ttufx - TimeToUnfix')
		// The only window was blank: the document replaced it, and its page started again, with the
		// empty history of an opened file.
		await awaitReady(s.page)
		expect(await idsOf(s.page)).toEqual(['A'])
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 0 })
		expect(s.app.windows()).toHaveLength(1)
		// No native dialog is shown, and the entry stays first in the submenu.
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		expect(await entryNames(s.app)).toEqual(['plan.ttufx'])
	})

	test('A recent file that is already open focuses its window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		const id = await windowId(s, opened)
		const minimized = await minimize(s, opened)

		await chooseMenuItem(s.app, 'recent-0')
		await settle(s.page)

		// No second window on that file, and the window where the entry was chosen is unchanged.
		expect(s.app.windows()).toHaveLength(2)
		expect(await idsOf(s.page)).toEqual([])
		expect(await idsOf(opened)).toEqual(['A'])
		const histories = [await readHistory(s.page), await readHistory(opened)]
		// Choosing an entry adds no step to either window.
		expect([await readHistory(s.page), await readHistory(opened)]).toEqual(histories)
		// A session with a window server restores the window and reports its focus; a headless or
		// locked one does neither, and `bringToFront` itself is pinned by its unit test.
		if (minimized) {
			expect(await (await s.app.browserWindow(opened)).evaluate((w) => w.isMinimized())).toBe(false)
			await expect
				.poll(() =>
					s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.id ?? null),
				)
				.toBe(id)
		}
	})

	test('A recent file that no longer exists is removed with a message', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		// The window that held the file closes, so that the entry, not the window, is what answers.
		// An entry chosen before that window is gone would bring the closing window to the front
		// (change `flaky-tests-batch7`, design D3): wait until it is gone, as "Choosing a recent file
		// opens it" does.
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		await rm(plan)
		await expect.poll(() => entryNames(s.app)).toEqual(['plan.ttufx'])

		await chooseMenuItem(s.app, 'recent-0')

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call).toMatchObject({
			type: 'warning',
			message: 'This file no longer exists.',
			detail: 'plan.ttufx',
			buttons: ['OK'],
		})
		// No window was opened, and the entry is gone.
		expect(s.app.windows()).toHaveLength(1)
		await expect.poll(() => entryNames(s.app)).toEqual([])
		expect(s.app.windows()).toHaveLength(1)
		expect((await recentMenu(s.app)).clear.enabled).toBe(false)
	})

	test('Clear menu empties the recent files', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		const document = await readDocument(opened)
		const history = await readHistory(opened)
		const blankHistory = await readHistory(s.page)
		await expect.poll(() => entryNames(s.app)).toEqual(['plan.ttufx'])

		await chooseMenuItem(s.app, 'clearRecent')

		await expect.poll(() => entryNames(s.app)).toEqual([])
		const menu = await recentMenu(s.app)
		expect(menu.clear.enabled).toBe(false)
		// Nothing else changed: no window, no document, no history, no write.
		expect(s.app.windows()).toHaveLength(2)
		expect(await readDocument(opened)).toEqual(document)
		expect(await readHistory(opened)).toEqual(history)
		expect(await readHistory(s.page)).toEqual(blankHistory)
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		await expect.poll(() => recentFiles(s.userData)).toEqual([])
	})
})

test.describe('The host remembers the recent files', () => {
	test('An opened file enters the recent files', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })

		const opened = await openThrough(s, s.page, plan)

		await expect.poll(() => recentFiles(s.userData)).toEqual([plan])
		expect(await idsOf(opened)).toEqual(['A'])
		// The `.ttufx` file holds no path and no list: the recent files are the shell's.
		const saved = await readDoc(plan)
		expect(Object.keys(saved.document)).not.toContain('recent')
		expect(JSON.stringify(saved)).not.toContain(s.dialogs.dir)
		expect(saved.names).not.toContain('recent-files.json')
	})

	test('A saved file enters the recent files', async ({ start }) => {
		const s = await start()
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		const other = join(s.dialogs.dir, 'other.ttufx')
		await s.dialogs.answerSave(plan)
		await press(s.page, 'save')
		await expect.poll(() => recentFiles(s.userData)).toEqual([plan])
		await s.dialogs.answerSave(other)
		await press(s.page, 'saveAs')

		await expect.poll(() => recentFiles(s.userData)).toEqual([other, plan])
	})

	test('The list keeps the ten latest files', async ({ start }) => {
		const s = await start()
		const files = await Promise.all(
			Array.from({ length: 11 }, (_, i) =>
				writeDoc(s.dialogs.dir, `plan-${i}.ttufx`, { document: PLAN }),
			),
		)
		for (const file of files) await openThrough(s, s.page, file)

		await expect.poll(() => recentFiles(s.userData)).toEqual([...files].reverse().slice(0, 10))
		// The names of the menu are the ten latest, and the first file opened is gone.
		expect(await entryNames(s.app)).toHaveLength(10)
		expect(await entryNames(s.app)).not.toContain('plan-0.ttufx')
	})

	test('A canceled save changes no recent file', async ({ start }) => {
		const s = await start()
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		await s.dialogs.answerSave(plan)
		await press(s.page, 'save')
		await expect.poll(() => recentFiles(s.userData)).toEqual([plan])

		await s.dialogs.answerSave(null)
		await press(s.page, 'saveAs')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 0, save: 2 })
		await settle(s.page)

		expect(await recentFiles(s.userData)).toEqual([plan])
	})

	test('A failed save changes no recent file', async ({ start }) => {
		const s = await start()
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		await s.dialogs.answerSave(plan)
		await press(s.page, 'save')
		await expect.poll(() => recentFiles(s.userData)).toEqual([plan])

		await s.dialogs.answerSave(join(s.dialogs.dir, 'no-such-folder', 'other.ttufx'))
		await press(s.page, 'saveAs')
		await expect(s.page.getByRole('alert')).toHaveText(SAVE_FAILED)
		await settle(s.page)

		expect(await recentFiles(s.userData)).toEqual([plan])
	})

	test('A refused file enters no recent file', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		await openThrough(s, s.page, plan)
		await expect.poll(() => recentFiles(s.userData)).toEqual([plan])
		const windows = s.app.windows().length
		const broken = join(s.dialogs.dir, 'broken.ttufx')
		await writeFile(broken, 'not a document')

		await s.dialogs.answerOpen(broken)
		await press(s.page, 'open')
		await expect(s.page.getByRole('alert')).toHaveText(INVALID)
		await settle(s.page)

		// The refused file opened no window and entered no list.
		expect(s.app.windows()).toHaveLength(windows)
		expect(await recentFiles(s.userData)).toEqual([plan])
	})

	test('The recent files survive a restart', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		const first = await openThrough(s, s.page, plan)
		await openThrough(s, first, other)
		await expect.poll(() => recentFiles(s.userData)).toEqual([other, plan])

		await quitApp(s.app)
		await expect.poll(() => applicationEnded(s.app)).toBe(true)

		// A new session on the same user data folder: the list of the previous one is there.
		const again = await start({ userData: s.userData })
		await expect.poll(() => entryNames(again.app)).toEqual(['other.ttufx', 'plan.ttufx'])
		expect(await idsOf(again.page)).toEqual([])
	})
})
