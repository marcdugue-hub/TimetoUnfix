import { readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { createShape, readDocument, readHistory } from '../e2e/helpers'
import { expect, press, readDoc, settle, test, titleOf } from './helpers/session'

const TTUFX_FILTER = [{ name: 'unFIX board', extensions: ['ttufx'] }]

test.describe('Save and Open use the native dialogs of the shell', () => {
	test('The dialogs offer .ttufx files', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerOpen(null)
		await s.dialogs.answerSave(null)
		await press(s.page, 'open')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		await press(s.page, 'saveAs')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 1 })
		const [open] = await s.dialogs.openCalls()
		const [save] = await s.dialogs.saveCalls()
		expect(open?.filters).toEqual(TTUFX_FILTER)
		expect(save?.filters).toEqual(TTUFX_FILTER)
		// Both are attached to the window that asked, and Save As suggests the name of the document.
		expect(open?.attached).toBe(true)
		expect(save?.attached).toBe(true)
		expect(basename(save?.defaultPath ?? '')).toBe('untitled.ttufx')
	})

	test('A name without the extension gets it', async ({ start }) => {
		const s = await start()
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		await s.dialogs.answerSave(join(s.dialogs.dir, 'plan'))
		await press(s.page, 'save')
		await expect.poll(() => readdir(s.dialogs.dir)).toEqual(['plan.ttufx'])
		const file = await readDoc(join(s.dialogs.dir, 'plan.ttufx'))
		expect(file.document.shapes).toHaveLength(1)
		await expect.poll(() => titleOf(s.app, s.page)).toBe('plan.ttufx - unFIX board')
	})

	test('A canceled dialog changes nothing', async ({ start }) => {
		const s = await start()
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
		await s.dialogs.answerSave(null, null)
		await s.dialogs.answerOpen(null)
		await press(s.page, 'saveAs')
		await press(s.page, 'open')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 1 })
		await settle(s.page)
		expect(await readdir(s.dialogs.dir)).toEqual([])
		expect(s.app.windows()).toHaveLength(1)
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
		// The shape created before the canceled dialogs still modifies the document, so the title
		// carries the dot of `undo-redo`.
		expect(await titleOf(s.app, s.page)).toBe('• unFIX board')
		// The window still has no file: a Save asks where again.
		await press(s.page, 'save')
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 2 })
	})
})
