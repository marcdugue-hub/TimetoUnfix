import type { Page } from '@playwright/test'
import { base, dragShapeBy, readHistory, readShapes, undo } from '../e2e/helpers'
import type { Session } from './helpers/session'
import {
	applicationEnded,
	askOpen,
	closeWindow,
	editedStateOf,
	expect,
	modifyWindow,
	openThrough,
	press,
	quitApp,
	readDoc,
	replaceByFolder,
	savedShapes,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

/** A press on the left edge of the Base `A`, away from its members and from its handles. */
const A_OUTLINE = { x: 100, y: 200 }
const PLAN = { shapes: [base('A', 100, 100)] }
const OTHER = { shapes: [base('B', 500, 100)] }
const SAVE_FAILED = 'This file could not be saved.'

/** The id of the window that shows a page, as the shell knows it. */
async function windowId(s: Session, page: Page): Promise<number> {
	return (await s.app.browserWindow(page)).evaluate((w) => w.id)
}

/** The id of the window the window server has the focus on, or nothing. */
function focusedId(s: Session): Promise<number | null> {
	return s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.id ?? null)
}

async function minimize(s: Session, page: Page): Promise<void> {
	const id = await windowId(s, page)
	await s.app.evaluate(({ BrowserWindow }, target) => {
		BrowserWindow.fromId(target)?.minimize()
	}, id)
}

async function isMinimized(s: Session, page: Page): Promise<boolean> {
	return (await s.app.browserWindow(page)).evaluate((w) => w.isMinimized())
}

test.describe('A modified window shows it in its title', () => {
	test('Editing marks the title of the window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		expect(await titleOf(s.app, opened)).toBe('plan.ttufx - TimeToUnfix')
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
		// The window where the user asked still shows no dot.
		expect(await titleOf(s.app, s.page)).toBe('TimeToUnfix')
	})

	test('Saving clears the dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
		const history = await readHistory(opened)
		await press(opened, 'save')
		await expect.poll(() => titleOf(s.app, opened)).toBe('plan.ttufx - TimeToUnfix')
		// The window has a file: the save wrote in place, with no dialog.
		expect((await s.dialogs.counts()).save).toBe(0)
		// A save is not a step, and the change it saved is still undoable.
		expect(await readHistory(opened)).toEqual(history)
		await undo(opened)
		await expect.poll(async () => (await readShapes(opened))[0]?.x).toBe(100)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
	})

	test('Opening a file shows no dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await expect.poll(() => titleOf(s.app, opened)).toBe('plan.ttufx - TimeToUnfix')
		// The window where the user asked shows no dot either.
		expect(await titleOf(s.app, s.page)).toBe('TimeToUnfix')
	})

	test('A failed save keeps the dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
		// The file is replaced by a folder of the same name: nothing can be written over it.
		await replaceByFolder(plan)
		await press(opened, 'save')
		await expect(opened.getByRole('alert')).toHaveText(SAVE_FAILED)
		await settle(opened)
		expect(await titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
	})

	test('The edited state of the window follows the dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
		// The document-edited state exists on macOS only: elsewhere the title's dot is the only sign.
		if ((await editedStateOf(s.app, opened)) !== null) {
			await expect.poll(() => editedStateOf(s.app, opened)).toBe(true)
		}
		await press(opened, 'save')
		await expect.poll(() => titleOf(s.app, opened)).toBe('plan.ttufx - TimeToUnfix')
		if ((await editedStateOf(s.app, opened)) !== null) {
			await expect.poll(() => editedStateOf(s.app, opened)).toBe(false)
		}
	})
})

test.describe('A file is open in at most one window', () => {
	test('Opening a file that is already open focuses its window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		const id = await windowId(s, opened)
		await minimize(s, opened)
		// A session with a window server minimizes the window and reports its focus; a headless or
		// locked one does neither, and the rule itself is pinned by the `bringToFront` unit test.
		const minimized = await isMinimized(s, opened)

		await askOpen(s, s.page, plan)

		// No second window was opened, and the window where the user asked is untouched.
		expect(s.app.windows()).toHaveLength(2)
		expect(await readShapes(s.page)).toEqual([])
		if (minimized) {
			expect(await isMinimized(s, opened)).toBe(false)
			await expect.poll(() => focusedId(s)).toBe(id)
		}
	})

	test('A closed window releases its file', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)

		const again = await openThrough(s, s.page, plan)
		expect(s.app.windows()).toHaveLength(2)
		expect((await readShapes(again)).map((x) => x.id)).toEqual(['A'])
		expect(await titleOf(s.app, again)).toBe('plan.ttufx - TimeToUnfix')
		// The window has its file: Save writes in place, with no dialog.
		await press(again, 'save')
		await expect.poll(async () => (await savedShapes(plan))?.length).toBe(1)
		expect((await s.dialogs.counts()).save).toBe(0)
	})

	test('Save As onto a file another window holds is refused', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		const first = await openThrough(s, s.page, plan)
		const second = await openThrough(s, first, other)
		await dragShapeBy(first, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, first)).toBe('• plan.ttufx - TimeToUnfix')

		await s.dialogs.answerSave(other)
		await press(first, 'saveAs')

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call).toMatchObject({
			attached: true,
			type: 'warning',
			message: 'This file is open in another window.',
			detail: 'other.ttufx',
			buttons: ['OK'],
			defaultId: 0,
			cancelId: 0,
		})
		// Neither file was written, and no page alert was raised: the message is the shell's.
		expect((await readDoc(other)).document.shapes[0]).toMatchObject({ id: 'B', x: 500 })
		expect((await readDoc(plan)).document.shapes[0]).toMatchObject({ id: 'A', x: 100 })
		await expect(first.getByRole('alert')).toHaveCount(0)
		// The first window keeps its file and a document that is still modified.
		expect(await titleOf(s.app, first)).toBe('• plan.ttufx - TimeToUnfix')
		// The second window still shows its own document.
		expect((await readShapes(second)).map((x) => x.id)).toEqual(['B'])
	})

	test('Save As works again once a free path is chosen', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		const first = await openThrough(s, s.page, plan)
		await openThrough(s, first, other)
		await dragShapeBy(first, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await s.dialogs.answerSave(other)
		await press(first, 'saveAs')
		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)

		const free = `${s.dialogs.dir}/free.ttufx`
		await s.dialogs.answerSave(free)
		await press(first, 'saveAs')

		await expect.poll(async () => (await savedShapes(free))?.length).toBe(1)
		// No second message was shown, and the window goes by its new file.
		expect(await s.dialogs.messageCalls()).toHaveLength(1)
		await expect.poll(() => titleOf(s.app, first)).toBe('free.ttufx - TimeToUnfix')
	})
})

test.describe('Closing a modified window asks', () => {
	test('Closing a modified window asks for its changes', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')

		await closeWindow(s.app, opened)

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call).toMatchObject({
			attached: true,
			message: 'Do you want to save the changes?',
			detail: '• plan.ttufx - TimeToUnfix',
			buttons: ['Save', "Don't Save", 'Cancel'],
			defaultId: 0,
			cancelId: 2,
		})
		// The question waits: the window is still open and no other window was opened.
		expect(s.app.windows()).toHaveLength(2)
		await s.dialogs.answerMessageBox(2)
		await settle(opened)
		expect(s.app.windows()).toHaveLength(2)
	})

	test('Save in the question writes and closes', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await s.dialogs.answerMessageBox(0)

		await closeWindow(s.app, opened)

		await expect.poll(() => s.app.windows()).toHaveLength(1)
		// The file holds the changed document, no save dialog was shown, and the other window is
		// still there with its own document.
		await expect.poll(async () => (await savedShapes(plan))?.[0]?.x).toBe(180)
		expect((await s.dialogs.counts()).save).toBe(0)
		expect(await readShapes(s.page)).toEqual([])
	})

	test("Don't Save in the question closes without writing", async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await s.dialogs.answerMessageBox(1)

		await closeWindow(s.app, opened)

		await expect.poll(() => s.app.windows()).toHaveLength(1)
		// The file still holds the document it had before the changes.
		expect((await savedShapes(plan))?.[0]?.x).toBe(100)
	})

	test('Cancel in the question keeps the window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		const changed = await readShapes(opened)
		const history = await readHistory(opened)
		await s.dialogs.answerMessageBox(2)

		await closeWindow(s.app, opened)

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		await settle(opened)
		expect(s.app.windows()).toHaveLength(2)
		// The document, its history, its file and its dot are exactly as they were.
		expect(await readShapes(opened)).toEqual(changed)
		expect(await readHistory(opened)).toEqual(history)
		expect((await savedShapes(plan))?.[0]?.x).toBe(100)
		expect(await titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
	})

	test('Save in the question of a window without a file asks where', async ({ start }) => {
		const s = await start()
		await modifyWindow(s.page)
		const path = `${s.dialogs.dir}/first.ttufx`
		await s.dialogs.answerSave(path)
		await s.dialogs.answerMessageBox(0)

		await closeWindow(s.app, s.page)

		await expect.poll(() => s.app.windows()).toHaveLength(0)
		expect((await s.dialogs.counts()).save).toBe(1)
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(1)
	})

	test('Canceling the save dialog of the question keeps the window', async ({ start }) => {
		const s = await start()
		await modifyWindow(s.page)
		await s.dialogs.answerSave(null)
		await s.dialogs.answerMessageBox(0)

		await closeWindow(s.app, s.page)

		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 0, save: 1 })
		await settle(s.page)
		expect(s.app.windows()).toHaveLength(1)
		// No file was written, and the document is still modified.
		expect(await titleOf(s.app, s.page)).toBe('• TimeToUnfix')
	})

	test('An unmodified window closes without asking', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)

		await closeWindow(s.app, opened)

		await expect.poll(() => s.app.windows()).toHaveLength(1)
		expect(await s.dialogs.messageCalls()).toHaveLength(0)
	})
})

test.describe('Quitting with modified windows asks for each', () => {
	/** Opens two files, modifies both, and returns their pages in creation order. */
	async function twoModifiedWindows(s: Session) {
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		const first = await openThrough(s, s.page, plan)
		const second = await openThrough(s, first, other)
		await dragShapeBy(first, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await dragShapeBy(second, 'B', { x: 80, y: 0 }, { x: 500, y: 200 })
		await expect.poll(() => titleOf(s.app, second)).toBe('• other.ttufx - TimeToUnfix')
		return { plan, other, first, second }
	}

	test('Quitting with two modified windows asks for each', async ({ start }) => {
		const s = await start()
		const { plan, other } = await twoModifiedWindows(s)
		await s.dialogs.answerMessageBox(0, 1)

		await quitApp(s.app)

		await expect.poll(() => applicationEnded(s.app)).toBe(true)
		const calls = await s.dialogs.messageCalls()
		expect(calls.map((c) => c.detail)).toEqual([
			'• plan.ttufx - TimeToUnfix',
			'• other.ttufx - TimeToUnfix',
		])
		// The first file holds its changed document; the second still holds its own from before.
		expect((await savedShapes(plan))?.[0]?.x).toBe(180)
		// Reading the other file needs the app gone; it is read by the same helper.
		expect((await savedShapes(other))?.[0]?.x).toBe(500)
	})

	test('Cancel on a window stops the quit', async ({ start }) => {
		const s = await start()
		const { plan, second } = await twoModifiedWindows(s)
		await s.dialogs.answerMessageBox(0, 2)

		await quitApp(s.app)

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(2)
		await settle(second)
		// The first window was saved and closed; the second is still open with its changes.
		expect((await savedShapes(plan))?.[0]?.x).toBe(180)
		expect(await applicationEnded(s.app)).toBe(false)
		expect(s.app.windows()).toHaveLength(2)
		expect(await titleOf(s.app, second)).toBe('• other.ttufx - TimeToUnfix')
		expect((await readShapes(second))[0]?.id).toBe('B')
	})

	test('Quitting without changes asks nothing', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: OTHER })
		const first = await openThrough(s, s.page, plan)
		await openThrough(s, first, other)
		expect(s.app.windows()).toHaveLength(3)
		await quitApp(s.app)
		await expect.poll(() => applicationEnded(s.app)).toBe(true)
		expect(await s.dialogs.messageCalls()).toHaveLength(0)
	})
})
