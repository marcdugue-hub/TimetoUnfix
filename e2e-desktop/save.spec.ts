import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
	base,
	createShape,
	dragShapeBy,
	readHistory,
	readShapes,
	seed,
	selectedIds,
	undo,
} from '../e2e/helpers'
import {
	expect,
	openThrough,
	press,
	readDoc,
	savedShapes,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

const A_OUTLINE = { x: 100, y: 200 }

test.describe('Saving a document', () => {
	test('Desktop: the first Save asks where', async ({ start }) => {
		const s = await start()
		const path = join(s.dialogs.dir, 'first.ttufx')
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		await s.dialogs.answerSave(path)
		await press(s.page, 'save')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 0, save: 1 })
		const [call] = await s.dialogs.saveCalls()
		expect(basename(call?.defaultPath ?? '')).toBe('untitled.ttufx')
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(1)
	})

	test('Desktop: Save writes in place', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await press(opened, 'save')
		await expect.poll(async () => (await savedShapes(plan))?.[0]?.x).toBe(180)
		// No dialog was shown for the Save: the one Open is the only one.
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
	})

	test('Desktop: Save twice asks once', async ({ start }) => {
		const s = await start()
		const path = join(s.dialogs.dir, 'twice.ttufx')
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		await s.dialogs.answerSave(path)
		await press(s.page, 'save')
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(1)
		await createShape(s.page, 'crewBar', { x: 500, y: 600 })
		await press(s.page, 'save')
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(2)
		expect((await s.dialogs.counts()).save).toBe(1)
	})

	test('Desktop: Saving in place keeps the session', async ({ start }) => {
		const s = await start()
		const path = join(s.dialogs.dir, 'session.ttufx')
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		await s.dialogs.answerSave(path)
		await press(s.page, 'save')
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(1)
		// Draw a shape, select it, save in place, undo.
		await createShape(s.page, 'crewBar', { x: 500, y: 600 })
		const selection = await selectedIds(s.page)
		expect(selection).toHaveLength(1)
		const history = await readHistory(s.page)
		await press(s.page, 'save')
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(2)
		expect(await selectedIds(s.page)).toEqual(selection)
		expect(await readHistory(s.page)).toEqual(history)
		await undo(s.page)
		expect(await readShapes(s.page)).toHaveLength(1)
		expect((await s.dialogs.counts()).save).toBe(1)
	})

	test('Desktop: Canceling the save dialog writes nothing', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [base('A', 100, 100)] })
		await s.dialogs.answerSave(null)
		await press(s.page, 'save')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 0, save: 1 })
		// The document is unchanged and the next Save shows the dialog again.
		expect(await readShapes(s.page)).toHaveLength(1)
		const path = join(s.dialogs.dir, 'after-cancel.ttufx')
		await s.dialogs.answerSave(path)
		await press(s.page, 'save')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 0, save: 2 })
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(1)
	})
})

test.describe('Saving under another name', () => {
	test('Desktop: Save As asks even when the window has a file', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx')
		const opened = await openThrough(s, s.page, plan)
		await s.dialogs.answerSave(null)
		await press(opened, 'saveAs')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 1 })
		const [call] = await s.dialogs.saveCalls()
		expect(basename(call?.defaultPath ?? '')).toBe('plan.ttufx')
	})

	test('Desktop: Save As moves the window to the new file', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const before = new Uint8Array(await readFile(plan))
		const other = join(s.dialogs.dir, 'other.ttufx')
		const opened = await openThrough(s, s.page, plan)
		await s.dialogs.answerSave(other)
		await press(opened, 'saveAs')
		await expect.poll(async () => (await savedShapes(other))?.[0]?.x).toBe(100)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await press(opened, 'save')
		await expect.poll(async () => (await savedShapes(other))?.[0]?.x).toBe(180)
		// The first file is as it was, and the last Save asked nothing.
		expect(new Uint8Array(await readFile(plan))).toEqual(before)
		expect((await s.dialogs.counts()).save).toBe(1)
	})

	test('Desktop: Save As refuses the file of another window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', {
			document: { shapes: [base('B', 500, 100)] },
		})
		const first = await openThrough(s, s.page, plan)
		await openThrough(s, first, other)
		const before = await readDoc(plan)

		await s.dialogs.answerSave(other)
		await press(first, 'saveAs')

		// The shell shows one message and writes nothing: neither file has moved.
		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call?.message).toBe('This file is open in another window.')
		expect((await readDoc(other)).document.shapes[0]).toMatchObject({ id: 'B', x: 500 })
		expect((await readDoc(plan)).document).toEqual(before.document)
		// The window still goes by plan.ttufx, and the page raised no alert of its own.
		await expect.poll(() => titleOf(s.app, first)).toBe('plan.ttufx - unFIX board')
		await expect(first.getByRole('alert')).toHaveCount(0)
	})

	test('Desktop: Canceling Save As keeps the file of the window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, plan)
		await s.dialogs.answerSave(null)
		await press(opened, 'saveAs')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 1 })
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await press(opened, 'save')
		await expect.poll(async () => (await savedShapes(plan))?.[0]?.x).toBe(180)
		expect((await s.dialogs.counts()).save).toBe(1)
	})
})
