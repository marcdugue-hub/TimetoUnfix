import { base, dragShapeBy } from '../e2e/helpers'
import {
	editedStateOf,
	expect,
	openThrough,
	press,
	replaceByFolder,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

/** A press on the left edge of the Base `A`, away from its members and from its handles. */
const A_OUTLINE = { x: 100, y: 200 }
const PLAN = { shapes: [base('A', 100, 100)] }
const SAVE_FAILED = 'This file could not be saved.'

test.describe('A modified window shows it in its title', () => {
	test('Editing marks the title of the window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		expect(await titleOf(s.app, opened)).toBe('plan.ttufx - unFIX board')
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - unFIX board')
		// The window where the user asked still shows no dot.
		expect(await titleOf(s.app, s.page)).toBe('unFIX board')
	})

	test('Saving clears the dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - unFIX board')
		await press(opened, 'save')
		await expect.poll(() => titleOf(s.app, opened)).toBe('plan.ttufx - unFIX board')
		// The window has a file: the save wrote in place, with no dialog.
		expect((await s.dialogs.counts()).save).toBe(0)
	})

	test('Opening a file shows no dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await expect.poll(() => titleOf(s.app, opened)).toBe('plan.ttufx - unFIX board')
		// The window where the user asked shows no dot either.
		expect(await titleOf(s.app, s.page)).toBe('unFIX board')
	})

	test('A failed save keeps the dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - unFIX board')
		// The file is replaced by a folder of the same name: nothing can be written over it.
		await replaceByFolder(plan)
		await press(opened, 'save')
		await expect(opened.getByRole('alert')).toHaveText(SAVE_FAILED)
		await settle(opened)
		expect(await titleOf(s.app, opened)).toBe('• plan.ttufx - unFIX board')
	})

	test('The edited state of the window follows the dot', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - unFIX board')
		// The document-edited state exists on macOS only: elsewhere the title's dot is the only sign.
		if ((await editedStateOf(s.app, opened)) !== null) {
			await expect.poll(() => editedStateOf(s.app, opened)).toBe(true)
		}
		await press(opened, 'save')
		await expect.poll(() => titleOf(s.app, opened)).toBe('plan.ttufx - unFIX board')
		if ((await editedStateOf(s.app, opened)) !== null) {
			await expect.poll(() => editedStateOf(s.app, opened)).toBe(false)
		}
	})
})
