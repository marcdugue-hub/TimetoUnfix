import { join } from 'node:path'
import { click, drag, modifier, postIt, readShape, seed, selectedIds } from '../e2e/helpers'
import { expect, openThrough, press, savedShapes, test } from './helpers/session'

/** Change `shape-lock`: the lock in the desktop app, through its shortcut and its native dialogs. */
test.describe('The lock works in the desktop app', () => {
	test('A shape locked in the desktop app stays locked after a save and an open', async ({
		start,
	}) => {
		const s = await start()
		await seed(s.page, { shapes: [postIt('P', 100, 100)] })
		await click(s.page, { x: 200, y: 200 })
		expect(await selectedIds(s.page)).toEqual(['P'])
		await s.page.keyboard.press(`${await modifier(s.page)}+Shift+l`)
		await expect.poll(async () => (await readShape(s.page, 'P')).locked).toBe(true)
		const path = join(s.dialogs.dir, 'locked.ttufx')
		await s.dialogs.answerSave(path)
		await press(s.page, 'save')
		await expect.poll(async () => (await savedShapes(path))?.[0]?.locked).toBe(true)
		const opened = await openThrough(s, s.page, path)
		expect((await readShape(opened, 'P')).locked).toBe(true)
		await expect(opened.getByTestId('lock-P')).toBeVisible()
		await drag(opened, { x: 200, y: 200 }, { x: 300, y: 200 })
		const moved = await readShape(opened, 'P')
		expect([moved.x, moved.y]).toEqual([100, 100])
	})
})
