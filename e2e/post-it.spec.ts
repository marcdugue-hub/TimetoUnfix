import { expect, type Page, test } from '@playwright/test'
import {
	centerOf,
	click,
	doubleClick,
	exitEdit,
	isEditing,
	isMac,
	modifier,
	openEditor,
	POSTIT,
	readShape,
	readShapes,
	resizeByHandle,
	selectedIds,
	typeText,
	waitForTextEditor,
} from './helpers'

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** Creates a post-it with the post-it tool and a click, and waits for the text field. */
async function createPostit(page: Page, at = { x: 400, y: 280 }): Promise<string> {
	await page.getByTestId('tools.spike-postit').click()
	await click(page, at)
	await expect.poll(() => isEditing(page)).toBe(true)
	await waitForTextEditor(page)
	const [id] = await selectedIds(page)
	if (!id) throw new Error('post-it not selected after creation')
	return id
}

interface Run {
	text: string
	marks: string[]
}

/** Flattens the rich text of a post-it to text runs with their mark names. */
async function runsOf(page: Page, id: string): Promise<Run[]> {
	const shape = await readShape(page, id)
	const out: Run[] = []
	const walk = (node: unknown): void => {
		const n = node as {
			type?: string
			text?: string
			marks?: { type: string }[]
			content?: unknown[]
		}
		if (n.type === 'text')
			out.push({ text: n.text ?? '', marks: (n.marks ?? []).map((m) => m.type) })
		for (const child of n.content ?? []) walk(child)
	}
	walk(shape.props.richText)
	return out
}

async function plainText(page: Page, id: string): Promise<string> {
	return (await runsOf(page, id)).map((r) => r.text).join('')
}

interface Metrics {
	fontSize: number
	/** The rendered text lies inside the post-it box. */
	fits: boolean
	text: string
}

/** Independent DOM measure: rendered text rectangle against the post-it box rectangle. */
async function metrics(page: Page, id: string): Promise<Metrics> {
	return page.evaluate((shapeId) => {
		const box = document.querySelector<HTMLElement>(`[data-postit="${shapeId}"]`)
		const text = box?.querySelector<HTMLElement>('.tl-rich-text')
		if (!box || !text) throw new Error('post-it not rendered')
		const b = box.getBoundingClientRect()
		const t = text.getBoundingClientRect()
		const tolerance = 0.5
		return {
			fontSize: Number(box.dataset.fontsize),
			fits:
				t.width <= b.width + tolerance &&
				t.height <= b.height + tolerance &&
				t.top >= b.top - tolerance &&
				t.left >= b.left - tolerance,
			text: text.textContent ?? '',
		}
	}, id)
}

/**
 * Presses a key `n` times at human speed: one animation frame between presses. Fired back
 * to back, the rich text editor of the engine drops some presses (measured on the built-in
 * note shape too), which would make selections by keyboard flaky.
 */
async function pressTimes(page: Page, key: string, n: number) {
	for (let i = 0; i < n; i++) {
		await page.keyboard.press(key)
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))))
	}
}

const moveCaretLeft = (page: Page, n: number) => pressTimes(page, 'ArrowLeft', n)
const moveCaretRight = (page: Page, n: number) => pressTimes(page, 'ArrowRight', n)
const selectRight = (page: Page, n: number) => pressTimes(page, 'Shift+ArrowRight', n)

/** Home and End scroll instead of moving the caret on macOS, so use the platform's own keys. */
async function moveCaretToEnd(page: Page) {
	await page.keyboard.press((await isMac(page)) ? 'Meta+ArrowDown' : 'Control+End')
}

const SENTENCE = 'A sentence long enough to fill the post-it note nicely today'

test.describe('Post-it text editing', () => {
	test('Type text in a new post-it', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, 'Hello unFIX world')
		await exitEdit(page)

		expect(await plainText(page, id)).toBe('Hello unFIX world')
		await expect(page.locator(`[data-postit="${id}"]`)).toContainText('Hello unFIX world')
	})

	test('Bold part of the text', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, 'alpha beta gamma')
		await moveCaretLeft(page, 'alpha beta gamma'.length)
		await moveCaretRight(page, 6)
		await selectRight(page, 4)
		await page.keyboard.press(`${await modifier(page)}+b`)
		await exitEdit(page)

		const runs = await runsOf(page, id)
		expect(runs).toEqual([
			{ text: 'alpha ', marks: [] },
			{ text: 'beta', marks: ['bold'] },
			{ text: ' gamma', marks: [] },
		])
		await expect(page.locator(`[data-postit="${id}"] strong`)).toHaveText('beta')
	})

	test('Text is editable again after leaving edit mode', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, 'alpha beta')
		await moveCaretLeft(page, 'alpha beta'.length)
		await selectRight(page, 5)
		await page.keyboard.press(`${await modifier(page)}+i`)
		await exitEdit(page)
		expect(await isEditing(page)).toBe(false)
		const before = await runsOf(page, id)

		await doubleClick(page, await centerOf(page, id))

		await expect.poll(() => isEditing(page)).toBe(true)
		await waitForTextEditor(page)
		expect(await runsOf(page, id)).toEqual(before)
		expect(before[0]).toEqual({ text: 'alpha', marks: ['italic'] })
	})
})

test.describe('Post-it resize', () => {
	test('Enlarge a post-it', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, 'alpha beta')
		await exitEdit(page)
		const runs = await runsOf(page, id)
		const before = await readShape(page, id)

		await resizeByHandle(page, id, 'bottom_right', { x: 120, y: 90 })

		const after = await readShape(page, id)
		expect(after.bounds.w).toBeCloseTo(before.bounds.w + 120, 0)
		expect(after.bounds.h).toBeCloseTo(before.bounds.h + 90, 0)
		expect(await runsOf(page, id)).toEqual(runs)
	})

	test('Change the proportions', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, 'alpha beta')
		await exitEdit(page)
		const before = await readShape(page, id)

		await resizeByHandle(page, id, 'right', { x: 100, y: 0 })

		const after = await readShape(page, id)
		expect(after.bounds.w).toBeCloseTo(before.bounds.w + 100, 0)
		expect(after.bounds.h).toBeCloseTo(before.bounds.h, 0)
	})
})

test.describe('Text fits the post-it', () => {
	test('Shrinking the post-it shrinks the text', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, SENTENCE)
		await exitEdit(page)
		const before = await metrics(page, id)
		expect(before.fits).toBe(true)

		await resizeByHandle(page, id, 'bottom_right', { x: -70, y: -70 })

		await expect.poll(async () => (await metrics(page, id)).fontSize).toBeLessThan(before.fontSize)
		const after = await metrics(page, id)
		expect(after.fits).toBe(true)
		expect(after.text).toBe(SENTENCE)
	})

	test('Enlarging the post-it enlarges the text', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, 'Hello there friend, how are you today')
		await exitEdit(page)
		const before = await metrics(page, id)

		await resizeByHandle(page, id, 'bottom_right', { x: 160, y: 160 })

		await expect
			.poll(async () => (await metrics(page, id)).fontSize)
			.toBeGreaterThan(before.fontSize)
		expect((await metrics(page, id)).fits).toBe(true)
	})

	test('Adding text reduces the font size', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, SENTENCE)
		await exitEdit(page)
		const before = await metrics(page, id)

		await doubleClick(page, await centerOf(page, id))
		await expect.poll(() => isEditing(page)).toBe(true)
		await waitForTextEditor(page)
		await moveCaretToEnd(page)
		for (const line of ['second line of text', 'third line of text', 'fourth line of text']) {
			await page.keyboard.press('Enter')
			await typeText(page, line)
		}

		await expect.poll(async () => (await metrics(page, id)).fontSize).toBeLessThan(before.fontSize)
		await exitEdit(page)
		const after = await metrics(page, id)
		expect(after.fits).toBe(true)
		expect(after.text).toContain('fourth line of text')
	})

	test('Deleting text enlarges the font', async ({ page }) => {
		const id = await createPostit(page)
		await typeText(page, SENTENCE)
		await exitEdit(page)
		const before = await metrics(page, id)

		await doubleClick(page, await centerOf(page, id))
		await expect.poll(() => isEditing(page)).toBe(true)
		await waitForTextEditor(page)
		await page.keyboard.press(`${await modifier(page)}+a`)
		await typeText(page, 'ok')

		await expect
			.poll(async () => (await metrics(page, id)).fontSize)
			.toBeGreaterThan(before.fontSize)
		await exitEdit(page)
		const after = await metrics(page, id)
		expect(after.fits).toBe(true)
		expect(after.text).toBe('ok')
		expect((await readShapes(page)).filter((s) => s.type === POSTIT)).toHaveLength(1)
	})
})
