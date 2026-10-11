import { expect, type Page, test } from '@playwright/test'
import {
	BASE,
	CREW,
	centerOf,
	click,
	doubleClick,
	drag,
	dragShapeBy,
	exitEdit,
	FORUM,
	footprintsOnPage,
	isBehind,
	isEditing,
	modifier,
	openEditor,
	POSTIT,
	readShape,
	readShapes,
	redo,
	redoCtrlY,
	resizeByHandle,
	seedBase,
	seedShape,
	typeText,
	undo,
	waitForTextEditor,
} from './helpers'

const A = 'shape:baseA'
const B = 'shape:baseB'
const A_AT = { x: 100, y: 140 }
const B_AT = { x: 620, y: 140 }

async function pos(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.bounds.x, y: s.bounds.y }
}

async function expectAt(page: Page, id: string, at: { x: number; y: number }) {
	const p = await pos(page, id)
	expect(p.x).toBeCloseTo(at.x, 0)
	expect(p.y).toBeCloseTo(at.y, 0)
}

/** Grab point on the upper-left diagonal of a Base outline, away from handles and members. */
async function grabOf(page: Page, id: string) {
	const s = await readShape(page, id)
	return {
		x: s.bounds.x + s.bounds.w / 2 - (s.bounds.w / 2) * Math.SQRT1_2,
		y: s.bounds.y + s.bounds.h / 2 - (s.bounds.h / 2) * Math.SQRT1_2,
	}
}

async function selectAll(page: Page) {
	await page.keyboard.press(`${await modifier(page)}+a`)
}

async function countOf(page: Page, type: string) {
	return (await readShapes(page)).filter((s) => s.type === type).length
}

const SQUARES = [
	{ id: 'shape:c1', at: { x: 300, y: 200 } },
	{ id: 'shape:c2', at: { x: 500, y: 200 } },
	{ id: 'shape:c3', at: { x: 700, y: 200 } },
]

async function seedCrews(page: Page) {
	for (const c of SQUARES) await seedShape(page, CREW, c.id, c.at, { w: 120, h: 40 })
}

test.describe('One gesture is one undo step', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Move is one step', async ({ page }) => {
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		const start = await pos(page, 'shape:c1')

		await dragShapeBy(page, 'shape:c1', { x: 160, y: 90 })
		await undo(page)

		await expectAt(page, 'shape:c1', start)
	})

	test('Resize is one step', async ({ page }) => {
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		const before = await readShape(page, 'shape:c1')

		await resizeByHandle(page, 'shape:c1', 'bottom_right', { x: 110, y: 70 })
		const resized = await readShape(page, 'shape:c1')
		expect(resized.bounds.w).toBeGreaterThan(before.bounds.w + 50)
		await undo(page)

		const after = await readShape(page, 'shape:c1')
		expect(after.bounds.w).toBeCloseTo(before.bounds.w, 0)
		expect(after.bounds.h).toBeCloseTo(before.bounds.h, 0)
	})

	test('Create is one step', async ({ page }) => {
		await page.keyboard.press('r')
		await drag(page, { x: 300, y: 300 }, { x: 460, y: 390 })
		await expect.poll(() => countOf(page, 'geo')).toBe(1)

		await undo(page)

		expect(await countOf(page, 'geo')).toBe(0)
	})

	test('Delete is one step', async ({ page }) => {
		await seedCrews(page)
		const before = await Promise.all(SQUARES.map((c) => pos(page, c.id)))

		await selectAll(page)
		await page.keyboard.press('Delete')
		expect(await countOf(page, CREW)).toBe(0)
		await undo(page)

		expect(await countOf(page, CREW)).toBe(3)
		for (const [i, c] of SQUARES.entries()) await expectAt(page, c.id, before[i] as never)
	})

	test('Multi-selection move is one step', async ({ page }) => {
		await seedCrews(page)
		const before = await Promise.all(SQUARES.map((c) => pos(page, c.id)))

		await selectAll(page)
		await dragShapeBy(page, 'shape:c2', { x: 40, y: 120 })
		await expectAt(page, 'shape:c1', { x: (before[0]?.x ?? 0) + 40, y: (before[0]?.y ?? 0) + 120 })
		await undo(page)

		for (const [i, c] of SQUARES.entries()) await expectAt(page, c.id, before[i] as never)
	})

	test('Paste is one step', async ({ page }) => {
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		await seedShape(page, CREW, 'shape:c2', { x: 500, y: 200 }, { w: 120, h: 40 })
		const before = await Promise.all([pos(page, 'shape:c1'), pos(page, 'shape:c2')])

		await selectAll(page)
		const mod = await modifier(page)
		await page.keyboard.press(`${mod}+c`)
		// The engine writes the clipboard asynchronously.
		await page.waitForTimeout(150)
		await page.keyboard.press(`${mod}+v`)
		await expect.poll(() => countOf(page, CREW)).toBe(4)
		await undo(page)

		expect(await countOf(page, CREW)).toBe(2)
		await expectAt(page, 'shape:c1', before[0] as never)
		await expectAt(page, 'shape:c2', before[1] as never)
	})

	test('Layer command is one step', async ({ page }) => {
		await seedShape(page, FORUM, 'shape:forum', { x: 300, y: 200 }, { w: 160, h: 100 })
		await seedShape(page, CREW, 'shape:crew', { x: 340, y: 230 }, { w: 160, h: 40 })
		expect(await isBehind(page, 'shape:forum', 'shape:crew')).toBe(true)

		const crew = await readShape(page, 'shape:crew')
		await click(page, { x: crew.bounds.x + 130, y: crew.bounds.y + 20 })
		await page.keyboard.press('[')
		expect(await isBehind(page, 'shape:crew', 'shape:forum')).toBe(true)
		await undo(page)

		expect(await isBehind(page, 'shape:forum', 'shape:crew')).toBe(true)
	})

	test('Drop onto another Base is one step', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 60, y: 100 }, { w: 120, h: 30 }, A)
		const start = await pos(page, 'shape:crew')

		await drag(page, await centerOf(page, 'shape:crew'), await centerOf(page, B))
		expect((await readShape(page, 'shape:crew')).parentId).toBe(B)
		await undo(page)

		const back = await readShape(page, 'shape:crew')
		expect(back.parentId).toBe(A)
		await expectAt(page, 'shape:crew', start)
		await page.keyboard.press('Escape')
		await dragShapeBy(page, A, { x: 0, y: 50 }, await grabOf(page, A))
		await expectAt(page, 'shape:crew', { x: start.x, y: start.y + 50 })
	})

	test('Stopped move is one step', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		const start = await pos(page, A)

		await dragShapeBy(page, A, { x: 600, y: 0 }, await grabOf(page, A))
		const stopped = await pos(page, A)
		expect(stopped.x).toBeGreaterThan(start.x + 50)
		const fps = await footprintsOnPage(page)
		expect(fps.size).toBe(2)
		await undo(page)

		await expectAt(page, A, start)
	})
})

test.describe('Redo', () => {
	test('Redo with the primary shortcut', async ({ page }) => {
		await openEditor(page)
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		const start = await pos(page, 'shape:c1')

		await dragShapeBy(page, 'shape:c1', { x: 160, y: 90 })
		const moved = await pos(page, 'shape:c1')
		await undo(page)
		await expectAt(page, 'shape:c1', start)
		await redo(page)

		await expectAt(page, 'shape:c1', moved)
	})

	test('Redo with Ctrl+Y', async ({ browser }) => {
		// A non-macOS platform, emulated: user agent and navigator.platform.
		const context = await browser.newContext({
			userAgent:
				'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
			viewport: { width: 1280, height: 720 },
		})
		const page = await context.newPage()
		await page.addInitScript(() => {
			Object.defineProperty(navigator, 'platform', { get: () => 'Linux x86_64' })
		})
		await openEditor(page)
		expect(await page.evaluate(() => navigator.platform)).toBe('Linux x86_64')
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		const start = await pos(page, 'shape:c1')

		await dragShapeBy(page, 'shape:c1', { x: 160, y: 90 })
		const moved = await pos(page, 'shape:c1')
		await page.keyboard.press('Control+z')
		await expectAt(page, 'shape:c1', start)
		await redoCtrlY(page)

		await expectAt(page, 'shape:c1', moved)
		await context.close()
	})

	test('A new gesture clears redo', async ({ page }) => {
		await openEditor(page)
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		await seedShape(page, CREW, 'shape:c2', { x: 600, y: 200 }, { w: 120, h: 40 })
		const c1Start = await pos(page, 'shape:c1')
		const c2Start = await pos(page, 'shape:c2')

		await dragShapeBy(page, 'shape:c1', { x: 100, y: 100 })
		await undo(page)
		await dragShapeBy(page, 'shape:c2', { x: 0, y: 120 })
		const c2Moved = await pos(page, 'shape:c2')
		expect(c2Moved.y).toBeCloseTo(c2Start.y + 120, 0)
		await redo(page)

		await expectAt(page, 'shape:c1', c1Start)
		await expectAt(page, 'shape:c2', c2Moved)
	})
})

test.describe('Text editing and canvas undo do not interfere', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	async function seedPostit(page: Page, text: string) {
		await page.evaluate((content) => {
			const editor = window.__e2e?.editor
			if (!editor) throw new Error('no editor')
			editor.run(
				() => {
					editor.createShape({
						id: 'shape:note' as never,
						type: 'spike-postit' as never,
						x: 500,
						y: 300,
						props: {
							w: 240,
							h: 160,
							richText: {
								type: 'doc',
								content: [{ type: 'paragraph', content: [{ type: 'text', text: content }] }],
							},
						} as never,
					})
				},
				{ history: 'ignore' },
			)
		}, text)
	}

	async function noteText(page: Page): Promise<string> {
		return page.evaluate(() => {
			const shape = window.__e2e?.editor.getShape('shape:note' as never) as
				| { props: { richText: unknown } }
				| undefined
			const out: string[] = []
			const walk = (n: { text?: string; content?: unknown[] }) => {
				if (n.text) out.push(n.text)
				for (const c of n.content ?? []) walk(c as never)
			}
			if (shape) walk(shape.props.richText as never)
			return out.join('')
		})
	}

	async function editNote(page: Page) {
		await doubleClick(page, await centerOf(page, 'shape:note'))
		await expect.poll(() => isEditing(page)).toBe(true)
		await waitForTextEditor(page)
		// Entering by double-click selects all the text: collapse the selection to its end.
		await page.keyboard.press('ArrowRight')
		await expect
			.poll(() =>
				page.evaluate(() => window.__e2e?.editor.getRichTextEditor()?.state.selection.empty),
			)
			.toBe(true)
	}

	test('Undo inside text edit reverts typing only', async ({ page }) => {
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		await seedPostit(page, 'base')
		const start = await pos(page, 'shape:c1')
		await dragShapeBy(page, 'shape:c1', { x: 100, y: 50 })
		const moved = await pos(page, 'shape:c1')

		await editNote(page)
		await typeText(page, ' alpha beta')
		await expect.poll(() => noteText(page)).toContain('alpha beta')
		await undo(page)

		await expect.poll(() => noteText(page)).toBe('base')
		expect(await isEditing(page)).toBe(true)
		await expectAt(page, 'shape:c1', moved)
		expect(moved.x).not.toBeCloseTo(start.x, 0)
	})

	test('Undo after leaving edit mode reverts the edit session', async ({ page }) => {
		await seedPostit(page, 'base')
		await editNote(page)
		await typeText(page, ' alpha beta gamma')
		await exitEdit(page)
		await expect.poll(() => noteText(page)).toBe('base alpha beta gamma')

		await undo(page)

		await expect.poll(() => noteText(page)).toBe('base')
	})

	test('Undo after the edit session reaches the previous gesture', async ({ page }) => {
		await seedShape(page, CREW, 'shape:c1', { x: 300, y: 200 }, { w: 120, h: 40 })
		await seedPostit(page, 'base')
		const start = await pos(page, 'shape:c1')
		await dragShapeBy(page, 'shape:c1', { x: 100, y: 50 })
		await editNote(page)
		await typeText(page, ' alpha beta')
		await exitEdit(page)
		await expect.poll(() => noteText(page)).toBe('base alpha beta')

		await undo(page)
		await expect.poll(() => noteText(page)).toBe('base')
		await undo(page)

		await expectAt(page, 'shape:c1', start)
		expect(await noteText(page)).toBe('base')
	})
})

void BASE
void POSTIT
