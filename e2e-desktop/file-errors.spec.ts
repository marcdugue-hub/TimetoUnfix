import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { base, createShape, readDocument, readHistory } from '../e2e/helpers'
import {
	expect,
	openThrough,
	press,
	replaceByFolder,
	savedShapes,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

const SAVE_FAILED = 'This file could not be saved.'
const READ_FAILED = 'This file could not be read.'

test.describe('A file that cannot be written or read is reported', () => {
	test('Desktop: A file that cannot be written is reported', async ({ start }) => {
		const s = await start()
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
		await s.dialogs.answerSave(join(s.dialogs.dir, 'no-such-folder', 'plan.ttufx'))
		await press(s.page, 'saveAs')
		await expect(s.page.getByRole('alert')).toHaveText(SAVE_FAILED)
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
		// The window has no file: the title is the application's, with the dot of the shape the test
		// drew, and a Save asks where.
		expect(await titleOf(s.app, s.page)).toBe('• unFIX board')
		await s.dialogs.answerSave(null)
		await press(s.page, 'save')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 0, save: 2 })
	})

	test('Desktop: A failed Save keeps the file of the window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, plan)
		// The file is replaced by a folder of the same name: nothing can be written over it.
		await replaceByFolder(plan)
		await press(opened, 'save')
		await expect(opened.getByRole('alert')).toHaveText(SAVE_FAILED)
		// The window keeps its file: with the folder gone, a Save writes in place, with no dialog.
		await rm(plan, { recursive: true })
		await press(opened, 'save')
		await expect.poll(async () => (await savedShapes(plan))?.length).toBe(1)
		await expect(opened.getByRole('alert')).toHaveCount(0)
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		expect(await titleOf(s.app, opened)).toBe('plan.ttufx - unFIX board')
	})

	test('Desktop: A file that cannot be read is reported', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerOpen(join(s.dialogs.dir, 'missing.ttufx'))
		await press(s.page, 'open')
		await expect(s.page.getByRole('alert')).toHaveText(READ_FAILED)
		await settle(s.page)
		expect(s.app.windows()).toHaveLength(1)
	})

	test('Desktop: The alert goes away', async ({ start }) => {
		const s = await start()
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		await s.dialogs.answerSave(join(s.dialogs.dir, 'no-such-folder', 'plan.ttufx'))
		await press(s.page, 'saveAs')
		await expect(s.page.getByRole('alert')).toHaveText(SAVE_FAILED)
		const path = join(s.dialogs.dir, 'plan.ttufx')
		await s.dialogs.answerSave(path)
		await press(s.page, 'save')
		await expect.poll(async () => (await savedShapes(path))?.length).toBe(1)
		await expect(s.page.getByRole('alert')).toHaveCount(0)
	})

	test('Desktop: A failed Open alert goes away with the next Open', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerOpen(join(s.dialogs.dir, 'missing.ttufx'))
		await press(s.page, 'open')
		await expect(s.page.getByRole('alert')).toHaveText(READ_FAILED)
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx')
		await openThrough(s, s.page, plan)
		await expect(s.page.getByRole('alert')).toHaveCount(0)
	})
})
