import { expect, test } from '@playwright/test'
import { click, editingId, make, openEditor, part } from '../helpers'
import { capture } from './capture'

test('flowchart-symbols [default]', async ({ page }) => {
	await openEditor(page)
	const start = await make(page, 'shapeStart', { x: 485, y: 335 })
	await page.keyboard.press('Enter')
	await expect.poll(() => editingId(page)).toBe(start)
	await page.keyboard.type('Start')
	await page.keyboard.press('Escape')

	const subprocess = await make(page, 'shapeSubprocess', { x: 715, y: 335 })
	await page.keyboard.press('Enter')
	await expect.poll(() => editingId(page)).toBe(subprocess)
	await page.keyboard.type('Review order')
	await page.keyboard.press('Escape')
	await click(page, { x: 920, y: 500 })

	const tools = page.getByTestId('palette-group-shapes')
	await tools.scrollIntoViewIfNeeded()
	await expect(tools).toBeInViewport()
	for (const kind of ['shapeStart', 'shapeSubprocess']) {
		await expect(tools.getByTestId(`palette-${kind}`)).toBeInViewport()
	}
	await expect(part(page, start, 'body')).toHaveAttribute('fill', 'none')
	await expect(part(page, start, 'flowchart-disc')).toHaveAttribute('fill', '#000000')
	await expect(part(page, subprocess, 'subprocess-inset')).toHaveCount(2)
	for (const [id, label] of [
		[start, 'Start'],
		[subprocess, 'Review order'],
	] as const) {
		const text = page.getByTestId(`text-${id}`)
		await expect(text).toBeInViewport()
		await expect(text).toHaveText(label)
	}
	await capture(page, 'flowchart-symbols', 'default')
})
