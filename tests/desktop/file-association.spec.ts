import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { base, readHistory, readShapes } from '../e2e/helpers'
import { handOver, secondInstance, windowOpenedBy } from './helpers/app'
import {
	applicationEnded,
	awaitReady,
	expect,
	modifyWindow,
	openThrough,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

const PLAN = { shapes: [base('A', 100, 100)] }
const OTHER = { shapes: [base('B', 500, 100)] }
const INVALID = 'This file is not a valid document.'

/** The ids of the shapes a page shows. */
async function idsOf(page: Page): Promise<string[]> {
	return (await readShapes(page)).map((shape) => shape.id)
}

/** A folder of its own for the file a launch argument names, removed by the test. */
async function folder(): Promise<string> {
	return mkdtemp(join(tmpdir(), 'ttufx-handed-'))
}

test.describe('The application receives the files of the system', () => {
	test('A launch argument opens the file', async ({ start }) => {
		const dir = await folder()
		try {
			const plan = await writeDoc(dir, 'plan.ttufx', { document: PLAN })
			const s = await start({ args: [plan] })

			await expect.poll(() => titleOf(s.app, s.page)).toBe('plan.ttufx - TimeToUnfix')
			expect(await idsOf(s.page)).toEqual(['A'])
			expect(s.app.windows()).toHaveLength(1)
			// The shell read the file itself: no native dialog is shown.
			expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
		} finally {
			await rm(dir, { recursive: true, force: true })
		}
	})

	test('An open-file event opens the file', async ({ start }) => {
		const s = await start()
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		// A window that holds a document: the file the system hands opens its own window.
		const held = await openThrough(s, s.page, other)
		const histories = [await readHistory(held), await readHistory(s.page)]

		const opened = await windowOpenedBy(s.app, () => handOver(s.app, plan))

		expect(await idsOf(opened)).toEqual(['A'])
		expect(await titleOf(s.app, opened)).toBe('plan.ttufx - TimeToUnfix')
		// No other window changed its document or its history.
		expect(await idsOf(held)).toEqual(['B'])
		expect(await idsOf(s.page)).toEqual([])
		expect([await readHistory(held), await readHistory(s.page)]).toEqual(histories)
		// A file handed by the system adds no step to the window it opened in.
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
	})

	test('A file handed before the start is opened once', async ({ start }) => {
		const dir = await folder()
		try {
			const plan = await writeDoc(dir, 'plan.ttufx', { document: PLAN })
			// The path is in the command line before the application is ready: it waits, and is
			// opened once the application is (design D6).
			const s = await start({ args: [plan] })
			expect(await idsOf(s.page)).toEqual(['A'])

			// Some systems hand the same file twice — the event and the command line: the second
			// one opens no second window.
			await handOver(s.app, plan)
			await settle(s.page)
			expect(s.app.windows()).toHaveLength(1)
			expect(await idsOf(s.page)).toEqual(['A'])
		} finally {
			await rm(dir, { recursive: true, force: true })
		}
	})

	test('A second launch opens its file in the running instance', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })

		// The second launch ends by itself, and its file reaches the instance that runs.
		await secondInstance(plan, s.userData)

		await expect.poll(() => titleOf(s.app, s.page)).toBe('plan.ttufx - TimeToUnfix')
		await awaitReady(s.page)
		expect(await idsOf(s.page)).toEqual(['A'])
		expect(s.app.windows()).toHaveLength(1)
		expect(await applicationEnded(s.app)).toBe(false)
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
	})

	test('A launch with no file opens one window', async ({ start }) => {
		const s = await start()
		expect(s.app.windows()).toHaveLength(1)
		await settle(s.page)
		expect(s.app.windows()).toHaveLength(1)
		expect(await titleOf(s.app, s.page)).toBe('TimeToUnfix')
	})
})

test.describe('A file handed to the application opens in a window', () => {
	test('The only blank window takes the file', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })

		await handOver(s.app, plan)

		// The same window, on the document of the file, which goes by its name.
		await expect.poll(() => titleOf(s.app, s.page)).toBe('plan.ttufx - TimeToUnfix')
		await awaitReady(s.page)
		expect(s.app.windows()).toHaveLength(1)
		expect(await idsOf(s.page)).toEqual(['A'])
		// A fresh page: the document starts with an empty history, as any opened file does.
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 0 })
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
	})

	test('A window that holds a document is not replaced', async ({ start }) => {
		const s = await start()
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const held = await openThrough(s, s.page, other)
		const histories = [await readHistory(held), await readHistory(s.page)]

		const opened = await windowOpenedBy(s.app, () => handOver(s.app, plan))

		expect(await idsOf(opened)).toEqual(['A'])
		expect(await idsOf(held)).toEqual(['B'])
		expect(await titleOf(s.app, held)).toBe('other.ttufx - TimeToUnfix')
		expect(s.app.windows()).toHaveLength(3)
		// No step was added to the windows that were open, and a file handed to the application
		// adds no step to the window it opens in.
		expect([await readHistory(held), await readHistory(s.page)]).toEqual(histories)
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
	})

	test('A modified window is not replaced', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		await modifyWindow(s.page)
		const changed = await idsOf(s.page)
		const history = await readHistory(s.page)

		const opened = await windowOpenedBy(s.app, () => handOver(s.app, plan))

		expect(await idsOf(opened)).toEqual(['A'])
		// The window the user changed keeps its document, its history and its dot.
		expect(await idsOf(s.page)).toEqual(changed)
		expect(await readHistory(s.page)).toEqual(history)
		expect(await titleOf(s.app, s.page)).toBe('• TimeToUnfix')
		expect(s.app.windows()).toHaveLength(2)
	})

	test('A file already open comes to the front', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		const id = await (await s.app.browserWindow(opened)).evaluate((w) => w.id)
		await (await s.app.browserWindow(opened)).evaluate((w) => {
			w.minimize()
		})
		// A session with a window server minimizes the window and reports its focus; a headless or
		// locked one does neither, and the rule itself is pinned by the `bringToFront` unit test.
		const minimized = await (await s.app.browserWindow(opened)).evaluate((w) => w.isMinimized())
		const histories = [await readHistory(s.page), await readHistory(opened)]

		await handOver(s.app, plan)
		await settle(opened)

		expect(s.app.windows()).toHaveLength(2)
		expect(await idsOf(s.page)).toEqual([])
		expect(await idsOf(opened)).toEqual(['A'])
		// Focusing a window changes no document and adds no step.
		expect([await readHistory(s.page), await readHistory(opened)]).toEqual(histories)
		if (minimized) {
			expect(await (await s.app.browserWindow(opened)).evaluate((w) => w.isMinimized())).toBe(false)
			await expect
				.poll(() =>
					s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.id ?? null),
				)
				.toBe(id)
		}
	})

	test('A path that cannot be read opens no window', async ({ start }) => {
		const s = await start()
		const missing = join(s.dialogs.dir, 'missing.ttufx')

		await handOver(s.app, missing)

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call).toMatchObject({
			type: 'warning',
			message: 'This file no longer exists.',
			detail: 'missing.ttufx',
			buttons: ['OK'],
		})
		// No window was opened by it, and the window that was there is unchanged.
		expect(s.app.windows()).toHaveLength(1)
		await expect.poll(() => titleOf(s.app, s.page)).toBe('TimeToUnfix')
		expect(await idsOf(s.page)).toEqual([])
	})

	test('The window of an invalid file says why', async ({ start }) => {
		const s = await start()
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		// A window that holds a document: the invalid file cannot take it.
		const held = await openThrough(s, s.page, other)
		const broken = await writeDoc(s.dialogs.dir, 'broken.ttufx', { document: 'not a document' })

		const opened = await windowOpenedBy(s.app, () => handOver(s.app, broken))

		await expect(opened.getByRole('alert')).toHaveText(INVALID)
		expect(s.app.windows()).toHaveLength(3)
		// The windows that existed keep their documents.
		expect(await idsOf(held)).toEqual(['B'])
		expect(await idsOf(s.page)).toEqual([])
	})
})
