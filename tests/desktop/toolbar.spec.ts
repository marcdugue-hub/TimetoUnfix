import { join } from 'node:path'
import { base, createShape, readShapes } from '../e2e/helpers'
import { expect, openThrough, savedShapes, test, writeDoc } from './helpers/session'

test.describe('The remaining toolbar commands keep their behavior', () => {
	test('Desktop: The buttons use the native dialogs', async ({ start }) => {
		const s = await start()
		await createShape(s.page, 'crewBar', { x: 500, y: 400 })
		const saved = join(s.dialogs.dir, 'saved.ttufx')
		await s.dialogs.answerSave(saved)
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await savedShapes(saved))?.length).toBe(1)
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, plan, 'button')
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 1 })
		expect((await readShapes(opened)).map((x) => x.id)).toEqual(['A'])
	})

	test('Desktop: The Save As button uses the native dialog', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, plan, 'button')
		const saved = join(s.dialogs.dir, 'saved-as.ttufx')
		await s.dialogs.answerSave(saved)
		await opened.getByTestId('save-as-button').click()
		await expect.poll(async () => (await savedShapes(saved))?.length).toBe(1)
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 1 })
	})
})
