import { expect, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	bar,
	buildTtufxV2,
	cardsButton,
	cardsDialog,
	chooseFrameRatio,
	click,
	copyShortcut,
	currentPage,
	drag,
	duplicateShortcut,
	editingId,
	frame,
	frameNameCenter,
	make,
	moveTo,
	openCards,
	openEditor,
	openFile,
	openPanel,
	pasteShortcut,
	presentationButton,
	presentationClose,
	presentationEmpty,
	presentationLive,
	presentationPanel,
	presentButton,
	press,
	pressedTools,
	readCamera,
	readDocument,
	readFrames,
	readHistory,
	readPresentation,
	readSequence,
	readShape,
	readShapes,
	readSlides,
	redo,
	release,
	saveFile,
	seed,
	selectAllShortcut,
	selectedIds,
	sequenceNames,
	setCamera,
	slideButton,
	slideList,
	slideNameField,
	slideNames,
	slideRow,
	slideRows,
	undo,
} from './helpers'

/**
 * Spec `presentation` (change `presentation-sequence`): the sequence of the slides of the document
 * and the Presentation panel. Each `test.describe` is a requirement, each test one of its
 * scenarios.
 */

/** Guides off: a drag lands where the pointer says. */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The Presentation button opens the Presentation panel', () => {
	test('The button opens the panel', async ({ page }) => {
		await presentationButton(page).click()
		await expect(page.getByRole('region', { name: 'Presentation', exact: true })).toBeVisible()
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'true')
		await expect(presentationButton(page)).not.toHaveAttribute('aria-pressed', /.*/)
		expect(await pressedTools(page)).toEqual([])
	})

	test('A second press closes the panel', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openPanel(page)
		await presentationButton(page).click()
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'false')
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('The Presentation button works with the keyboard', async ({ page }) => {
		await presentationButton(page).focus()
		await page.keyboard.press('Enter')
		await expect(presentationPanel(page)).toBeVisible()
		const inside = await page.evaluate(
			() => document.activeElement?.closest('[data-testid="presentation-panel"]') != null,
		)
		expect(inside).toBe(true)
		await page.keyboard.press('Escape')
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toBeFocused()
	})

	test('Opening the panel leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await armTool(page, 'postIt')
		const before = {
			shapes: await readShapes(page),
			camera: await readCamera(page),
			history: await readHistory(page),
		}
		await openPanel(page)
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await pressedTools(page)).toEqual(['postIt'])
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('The panel and the cards dialog replace each other', async ({ page }) => {
		await openCards(page)
		await presentationButton(page).click()
		await expect(presentationPanel(page)).toBeVisible()
		await expect(cardsDialog(page)).toBeHidden()
		await cardsButton(page).click()
		await expect(cardsDialog(page)).toBeVisible()
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'false')
	})

	test('The button ends a text edit', async ({ page }) => {
		const id = await make(page, 'postIt', { x: 500, y: 300 })
		expect(await editingId(page)).toBe(id)
		await page.keyboard.type('Plan')
		await presentationButton(page).click()
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, id)).text).toContain('Plan')
		await expect(presentationPanel(page)).toBeVisible()
	})
})

/** A frame of 320 by 180 at (x, y), named `name`. */
function slide(id: string, x: number, y: number, name: string) {
	return frame({ id, x, y, w: 320, h: 180, name })
}

/**
 * The first page "Today" holds the frames "Intro" and "Detail", the second page "Target" holds the
 * frame "Plan" (spec `presentation`, "The panel lists the slides across the pages").
 */
function todayAndTarget(): Document {
	return {
		nextId: 100,
		shapes: [slide('A', 100, 100, 'Intro'), slide('B', 600, 100, 'Detail')],
		pages: [
			{ id: 'page-0', name: 'Today', shapes: [] },
			{ id: 'page-5', name: 'Target', shapes: [slide('C', 100, 100, 'Plan')] },
		],
	}
}

test.describe('The panel lists the slides', () => {
	test('The panel lists the slides across the pages', async ({ page }) => {
		await seed(page, todayAndTarget())
		await openPanel(page)
		expect(await readSlides(page)).toEqual([
			{ number: '1', name: 'Intro', page: 'Today' },
			{ number: '2', name: 'Detail', page: 'Today' },
			{ number: '3', name: 'Plan', page: 'Target' },
		])
	})

	test('The panel follows the document', async ({ page }) => {
		await seed(page, {
			shapes: [slide('A', 100, 100, 'Intro'), slide('B', 500, 100, 'Detail')],
			settings: FREE,
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await openPanel(page)
		expect(await slideNames(page)).toEqual(['Intro', 'Detail'])
		const at = await frameNameCenter(page, 'B')
		await page.mouse.dblclick(at.x, at.y)
		await page.keyboard.type('Plan')
		await page.keyboard.press('Enter')
		await expect.poll(() => slideNames(page)).toEqual(['Intro', 'Plan'])
		await armTool(page, 'frame')
		await click(page, { x: 300, y: 500 })
		await expect.poll(() => slideNames(page)).toEqual(['Intro', 'Plan', 'Frame 1'])
		expect((await readSlides(page)).map((s) => s.number)).toEqual(['1', '2', '3'])
		await undo(page)
		await expect.poll(() => slideNames(page)).toEqual(['Intro', 'Plan'])
	})

	test('An empty presentation says how to add a slide', async ({ page }) => {
		await openPanel(page)
		await expect(slideRows(page)).toHaveCount(0)
		await expect(presentationEmpty(page)).toHaveText(
			'No slide yet. Add a frame with the Frame tile of the palette.',
		)
	})

	test('A long list scrolls inside the panel', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		const shapes = Array.from({ length: 30 }, (_, i) =>
			slide(`F${i + 1}`, (i % 6) * 400, Math.floor(i / 6) * 300, `Slide ${i + 1}`),
		)
		await seed(page, { shapes })
		await openPanel(page)
		await expect(slideRows(page)).toHaveCount(30)
		await slideList(page).evaluate((list) => {
			list.scrollTop = list.scrollHeight
		})
		const last = slideRows(page).nth(29)
		await expect(last).toBeInViewport({ ratio: 1 })
		const panel = await presentationPanel(page).boundingBox()
		const row = await last.boundingBox()
		if (!panel || !row) throw new Error('not shown')
		expect(row.y + row.height).toBeLessThanOrEqual(panel.y + panel.height)
		expect(panel.y + panel.height).toBeLessThanOrEqual(800)
		await expect(presentationClose(page)).toBeInViewport({ ratio: 1 })
		await expect(page.getByRole('heading', { name: 'Presentation' })).toBeInViewport({ ratio: 1 })
		await expect(page.getByRole('radiogroup', { name: 'Transition' })).toBeInViewport({ ratio: 1 })
		await expect(presentButton(page)).toBeInViewport({ ratio: 1 })
	})
})

/** The first page holds the frame "Intro", the second page the frame "Plan" of 1280 by 720 at (3000, 2000), and the first page a Crew bar. */
function introAndPlan(): Document {
	return {
		nextId: 100,
		settings: FREE,
		shapes: [
			frame({ id: 'A', x: 100, y: 100, name: 'Intro' }),
			bar('K', undefined, 200, 600, 300, 44),
		],
		pages: [
			{ id: 'page-0', name: 'Page 1', shapes: [] },
			{
				id: 'page-5',
				name: 'Page 2',
				shapes: [frame({ id: 'C', x: 3000, y: 2000, name: 'Plan' })],
			},
		],
	}
}

/**
 * The part of the board that stays visible beside the palette, the top bar, the panel and the zoom
 * controls, in client pixels (design D7).
 */
async function visiblePart(page: import('@playwright/test').Page) {
	const box = async (id: string) => {
		const b = await page.getByTestId(id).boundingBox()
		if (!b) throw new Error(`${id} is not shown`)
		return b
	}
	const palette = await box('palette')
	const bar = await box('toolbar')
	const panel = await box('presentation-panel')
	const zoom = await box('zoom-controls')
	const left = palette.x + palette.width + 12
	const top = bar.y + bar.height + 12
	const right = panel.x - 12
	const bottom = zoom.y - 12
	return { x: left, y: top, w: right - left, h: bottom - top }
}

/** The drawn rectangle of a frame, in client pixels. */
async function drawnFrame(page: import('@playwright/test').Page, id: string) {
	const b = await page.locator(`[data-part="frame"][data-shape="${id}"] rect`).first().boundingBox()
	if (!b) throw new Error(`the frame ${id} is not drawn`)
	return b
}

test.describe('A click on a slide goes to it', () => {
	test('Clicking a slide switches page and frames it', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await seed(page, introAndPlan())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await openPanel(page)
		await slideRow(page, 'Plan').click()
		await expect.poll(() => currentPage(page)).toBe('page-5')
		await expect(presentationPanel(page)).toBeVisible()
		const visible = await visiblePart(page)
		const drawn = await drawnFrame(page, 'C')
		expect(drawn.x).toBeGreaterThanOrEqual(visible.x - 1)
		expect(drawn.y).toBeGreaterThanOrEqual(visible.y - 1)
		expect(drawn.x + drawn.width).toBeLessThanOrEqual(visible.x + visible.w + 1)
		expect(drawn.y + drawn.height).toBeLessThanOrEqual(visible.y + visible.h + 1)
		expect(Math.abs(drawn.x + drawn.width / 2 - (visible.x + visible.w / 2))).toBeLessThanOrEqual(1)
		expect(Math.abs(drawn.y + drawn.height / 2 - (visible.y + visible.h / 2))).toBeLessThanOrEqual(
			1,
		)
		const fillsWidth = Math.abs(drawn.width - (visible.w - 48)) <= 1
		const fillsHeight = Math.abs(drawn.height - (visible.h - 48)) <= 1
		expect(fillsWidth || fillsHeight).toBe(true)
	})

	test('Going to a slide is not an undo step', async ({ page }) => {
		await seed(page, introAndPlan())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await drag(page, { x: 250, y: 620 }, { x: 350, y: 620 })
		expect((await readShape(page, 'K')).x).toBe(300)
		await saveFile(page)
		expect(await page.title()).toBe('TimeToUnfix')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await openPanel(page)
		await slideRow(page, 'Plan').click()
		await expect.poll(() => currentPage(page)).toBe('page-5')
		expect(await page.title()).toBe('TimeToUnfix')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		await expect.poll(() => currentPage(page)).toBe('page-0')
		expect((await readShape(page, 'K')).x).toBe(200)
	})

	test('A slide is reached with the keyboard', async ({ page }) => {
		await seed(page, introAndPlan())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await openPanel(page)
		await expect(slideRow(page, 'Intro')).toBeFocused()
		const second = slideRow(page, 'Plan')
		for (let i = 0; i < 10; i++) {
			if (await second.evaluate((node) => node === document.activeElement)) break
			await page.keyboard.press('Tab')
		}
		await expect(second).toBeFocused()
		await page.keyboard.press('Enter')
		await expect.poll(() => currentPage(page)).toBe('page-5')
		const visible = await visiblePart(page)
		const drawn = await drawnFrame(page, 'C')
		expect(Math.abs(drawn.x + drawn.width / 2 - (visible.x + visible.w / 2))).toBeLessThanOrEqual(1)
		expect(Math.abs(drawn.y + drawn.height / 2 - (visible.y + visible.h / 2))).toBeLessThanOrEqual(
			1,
		)
		await expect(second).toBeFocused()
	})
})

/** The frames "A", "B" and "C" on one page, in that order. */
function abc(): Document {
	return {
		nextId: 100,
		settings: FREE,
		shapes: [slide('A', 100, 100, 'A'), slide('B', 500, 100, 'B'), slide('C', 900, 100, 'C')],
	}
}

const tooltip = (page: import('@playwright/test').Page) => page.getByRole('tooltip')

test.describe('Move up and Move down reorder the sequence', () => {
	test('Move up and Move down', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		await slideButton(page, 'C', 'up').click()
		expect(await sequenceNames(page)).toEqual(['A', 'C', 'B'])
		await expect.poll(() => slideNames(page)).toEqual(['A', 'C', 'B'])
		await slideButton(page, 'A', 'down').click()
		expect(await sequenceNames(page)).toEqual(['C', 'A', 'B'])
		await expect.poll(() => slideNames(page)).toEqual(['C', 'A', 'B'])
	})

	test('Move up and Move down are disabled at the ends of the sequence', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		const before = await readHistory(page)
		const up = slideButton(page, 'A', 'up')
		const down = slideButton(page, 'C', 'down')
		await expect(up).toHaveAttribute('aria-disabled', 'true')
		await expect(down).toHaveAttribute('aria-disabled', 'true')
		await up.hover()
		await expect(tooltip(page)).toHaveText('Already the first slide')
		// A disabled button is still pressed: Playwright waits for an enabled one unless forced.
		await up.click({ force: true })
		await down.hover()
		await expect(tooltip(page)).toHaveText('Already the last slide')
		await down.click({ force: true })
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'C'])
		expect(await readHistory(page)).toEqual(before)
		await expect(slideButton(page, 'B', 'up')).not.toHaveAttribute('aria-disabled', 'true')
	})

	test('A reorder by the buttons is one undo step', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		await slideButton(page, 'C', 'up').click()
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'C'])
		await expect.poll(() => slideNames(page)).toEqual(['A', 'B', 'C'])
		await redo(page)
		expect(await sequenceNames(page)).toEqual(['A', 'C', 'B'])
		await expect.poll(() => slideNames(page)).toEqual(['A', 'C', 'B'])
	})

	test('The focus follows the moved slide', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		await slideButton(page, 'C', 'up').focus()
		await page.keyboard.press('Enter')
		await page.keyboard.press('Enter')
		expect(await sequenceNames(page)).toEqual(['C', 'A', 'B'])
		await expect(slideButton(page, 'C', 'up')).toBeFocused()
		await expect(slideButton(page, 'C', 'up')).toHaveAttribute('aria-disabled', 'true')
	})
})

test.describe('A reorder is announced', () => {
	test('A reorder is announced', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		await expect(presentationLive(page)).toHaveAttribute('aria-live', 'polite')
		await slideButton(page, 'C', 'up').click()
		await expect(presentationLive(page)).toHaveText('\u201cC\u201d is now at position 2 of 3')
	})
})

/**
 * Drags the row of `name` with the mouse, from its number (away from its buttons), to the client
 * height `toY`, in steps; with `escape`, Escape is pressed before the release.
 */
async function dragRow(
	page: import('@playwright/test').Page,
	name: string,
	toY: number,
	cancel = false,
): Promise<void> {
	const box = await slideRow(page, name).boundingBox()
	if (!box) throw new Error(`no row ${name}`)
	const x = box.x + 16
	const y = box.y + box.height / 2
	await page.mouse.move(x, y)
	await page.mouse.down()
	for (let i = 1; i <= 8; i++) await page.mouse.move(x, y + ((toY - y) * i) / 8)
	if (cancel) await page.keyboard.press('Escape')
	await page.mouse.up()
}

/** The top and the bottom of the row of `name`, in client pixels. */
async function rowEdges(page: import('@playwright/test').Page, name: string) {
	const box = await slideRow(page, name).boundingBox()
	if (!box) throw new Error(`no row ${name}`)
	return { top: box.y, bottom: box.y + box.height }
}

test.describe('Dragging a slide reorders the sequence', () => {
	test('A drag moves a slide to the front', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		const camera = await readCamera(page)
		const before = await readHistory(page)
		await dragRow(page, 'C', (await rowEdges(page, 'A')).top + 2)
		expect(await sequenceNames(page)).toEqual(['C', 'A', 'B'])
		await expect.poll(() => slideNames(page)).toEqual(['C', 'A', 'B'])
		expect(await currentPage(page)).toBe('page-0')
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual({ undo: before.undo + 1, redo: 0 })
		await expect(slideRow(page, 'C')).toBeFocused()
	})

	test('A slide drag released at its place changes nothing', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		const camera = await readCamera(page)
		const before = await readHistory(page)
		const box = await slideRow(page, 'B').boundingBox()
		if (!box) throw new Error('no row B')
		// More than the 4 pixels that make a drag, still over its own middle.
		await dragRow(page, 'B', box.y + box.height / 2 + 8)
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'C'])
		expect(await readHistory(page)).toEqual(before)
		// A drag does not go to the slide.
		expect(await readCamera(page)).toEqual(camera)
	})

	test('Escape cancels a slide drag', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		const before = await readHistory(page)
		await dragRow(page, 'C', (await rowEdges(page, 'A')).top + 2, true)
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'C'])
		await expect(page.getByTestId('slide-drop-line')).toHaveCount(0)
		expect(await readHistory(page)).toEqual(before)
		await expect(presentationPanel(page)).toBeVisible()
	})

	test('A reorder by drag is one undo step', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		await dragRow(page, 'C', (await rowEdges(page, 'A')).top + 2)
		expect(await sequenceNames(page)).toEqual(['C', 'A', 'B'])
		await undo(page)
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'C'])
		await redo(page)
		expect(await sequenceNames(page)).toEqual(['C', 'A', 'B'])
	})
})

test.describe('A reorder is announced', () => {
	test('A drag is announced', async ({ page }) => {
		await seed(page, abc())
		await openPanel(page)
		await dragRow(page, 'A', (await rowEdges(page, 'C')).bottom - 2)
		expect(await sequenceNames(page)).toEqual(['B', 'C', 'A'])
		await expect(presentationLive(page)).toHaveText('\u201cA\u201d is now at position 3 of 3')
	})
})

/** The frame "Frame 1" on the current page, at the zoom 100 %. */
async function oneFrame(page: import('@playwright/test').Page): Promise<void> {
	await seed(page, { nextId: 100, settings: FREE, shapes: [slide('F', 100, 100, 'Frame 1')] })
	await setCamera(page, { x: 0, y: 0, zoom: 1 })
}

/** The name of the frame `id`, read from the document of every page. */
async function frameName(page: import('@playwright/test').Page, id: string) {
	const doc = await readDocument(page)
	const shapes = [...doc.shapes, ...(doc.pages ?? []).flatMap((p) => p.shapes ?? [])]
	return shapes.find((s) => s.id === id)?.name
}

/** Opens the rename field of the slide `name` with its Rename button. */
async function openRename(page: import('@playwright/test').Page, name: string): Promise<void> {
	await slideButton(page, name, 'rename').click()
	await expect(slideNameField(page)).toBeFocused()
}

test.describe('Renaming a slide in the panel', () => {
	test('Rename a slide by a double click', async ({ page }) => {
		await oneFrame(page)
		await openPanel(page)
		const before = await readHistory(page)
		await slideRow(page, 'Frame 1').locator('[data-part="slide-name"]').dblclick()
		await expect(slideNameField(page)).toBeFocused()
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await expect(slideNameField(page)).toHaveCount(0)
		expect(await frameName(page, 'F')).toBe('Intro')
		await expect.poll(() => slideNames(page)).toEqual(['Intro'])
		expect((await readFrames(page))[0]?.name).toBe('Intro')
		expect(await readHistory(page)).toEqual({ undo: before.undo + 1, redo: 0 })
		await expect(slideRow(page, 'Intro')).toBeFocused()
	})

	test('Rename a slide with the Rename button', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [],
			pages: [
				{ id: 'page-0', name: 'Page 1', shapes: [] },
				{ id: 'page-5', name: 'Page 2', shapes: [slide('F', 100, 100, 'Frame 1')] },
			],
		})
		await openPanel(page)
		await openRename(page, 'Frame 1')
		await expect.poll(() => currentPage(page)).toBe('page-5')
		await expect(slideNameField(page)).toHaveValue('Frame 1')
		await expect(slideNameField(page)).toHaveAccessibleName('Slide name')
		const selected = await slideNameField(page).evaluate((n) => {
			const input = n as HTMLInputElement
			return (input.selectionEnd ?? 0) - (input.selectionStart ?? 0)
		})
		expect(selected).toBe('Frame 1'.length)
		await page.keyboard.type('Plan')
		await page.keyboard.press('Enter')
		expect(await frameName(page, 'F')).toBe('Plan')
	})

	test('Escape cancels a rename in the panel', async ({ page }) => {
		await oneFrame(page)
		await openPanel(page)
		const before = await readHistory(page)
		await openRename(page, 'Frame 1')
		await page.keyboard.type('Other')
		await page.keyboard.press('Escape')
		await expect(slideNameField(page)).toHaveCount(0)
		expect(await frameName(page, 'F')).toBe('Frame 1')
		expect(await readHistory(page)).toEqual(before)
		await expect(presentationPanel(page)).toBeVisible()
		await expect(slideRow(page, 'Frame 1')).toBeFocused()
	})

	test('A rename in the panel is trimmed and an empty name is refused', async ({ page }) => {
		await oneFrame(page)
		await openPanel(page)
		await openRename(page, 'Frame 1')
		await page.keyboard.type('  Intro  ')
		await page.keyboard.press('Enter')
		expect(await frameName(page, 'F')).toBe('Intro')
		const before = await readHistory(page)
		await openRename(page, 'Intro')
		await page.keyboard.type('   ')
		await page.keyboard.press('Enter')
		expect(await frameName(page, 'F')).toBe('Intro')
		expect(await readHistory(page)).toEqual(before)
		await expect.poll(() => slideNames(page)).toEqual(['Intro'])
	})

	test('The keys of the slide field stay in the field', async ({ page }) => {
		await oneFrame(page)
		await click(page, { x: 100, y: 190 })
		expect(await selectedIds(page)).toEqual(['F'])
		await openPanel(page)
		await openRename(page, 'Frame 1')
		await page.keyboard.press('Backspace')
		await page.keyboard.press('Delete')
		await selectAllShortcut(page)
		await page.keyboard.press('ArrowLeft')
		await page.keyboard.type('X')
		await expect(slideNameField(page)).toHaveValue('X')
		const f = await readShape(page, 'F')
		expect({ x: f.x, y: f.y }).toEqual({ x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual(['F'])
	})

	test('A rename in the panel is one undo step', async ({ page }) => {
		await oneFrame(page)
		await openPanel(page)
		await openRename(page, 'Frame 1')
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await expect.poll(() => slideNames(page)).toEqual(['Intro'])
		await undo(page)
		expect(await frameName(page, 'F')).toBe('Frame 1')
		await expect.poll(() => slideNames(page)).toEqual(['Frame 1'])
		await redo(page)
		expect(await frameName(page, 'F')).toBe('Intro')
		await expect.poll(() => slideNames(page)).toEqual(['Intro'])
	})
})

const radio = (page: import('@playwright/test').Page, name: 'Animated' | 'Cut') =>
	page.getByRole('radio', { name, exact: true })

test.describe('The transition is a setting of the document', () => {
	test('A new document is animated', async ({ page }) => {
		await openPanel(page)
		await expect(page.getByRole('radiogroup', { name: 'Transition' })).toBeVisible()
		await expect(radio(page, 'Animated')).toBeChecked()
		await expect(radio(page, 'Cut')).not.toBeChecked()
	})

	test('Choosing Cut sets the transition', async ({ page }) => {
		await openPanel(page)
		expect(await page.title()).toBe('TimeToUnfix')
		await radio(page, 'Cut').click()
		await expect(radio(page, 'Cut')).toBeChecked()
		expect((await readDocument(page)).settings?.transition).toBe('cut')
		expect(await page.title()).toBe('\u2022 TimeToUnfix')
	})

	test('The transition is not an undo step', async ({ page }) => {
		await seed(page, { shapes: [bar('K', undefined, 200, 300, 300, 44)], settings: FREE })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await drag(page, { x: 250, y: 320 }, { x: 350, y: 320 })
		expect((await readShape(page, 'K')).x).toBe(300)
		await openPanel(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await radio(page, 'Cut').click()
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShape(page, 'K')).x).toBe(200)
		await expect(radio(page, 'Cut')).toBeChecked()
		expect((await readDocument(page)).settings?.transition).toBe('cut')
	})

	test('The transition is chosen with the keyboard', async ({ page }) => {
		await openPanel(page)
		await radio(page, 'Animated').focus()
		await page.keyboard.press('ArrowDown')
		await expect(radio(page, 'Cut')).toBeChecked()
		await expect(radio(page, 'Cut')).toBeFocused()
		expect((await readDocument(page)).settings?.transition).toBe('cut')
	})
})

test.describe('The Present button starts the presentation', () => {
	test('The Present button is disabled without frames', async ({ page }) => {
		await openPanel(page)
		await expect(presentButton(page)).toHaveText('Present')
		await expect(presentButton(page)).toHaveAttribute('aria-disabled', 'true')
		await presentButton(page).hover()
		await expect(tooltip(page)).toHaveText('Add a frame to present')
		const before = { doc: await readDocument(page), history: await readHistory(page) }
		await presentButton(page).click({ force: true })
		expect(await readDocument(page)).toEqual(before.doc)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('The Present button is enabled with a frame', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: FREE,
			shapes: [],
			pages: [
				{ id: 'page-0', name: 'Page 1', shapes: [] },
				{ id: 'page-5', name: 'Page 2', shapes: [slide('C', 100, 100, 'Plan')] },
			],
		})
		await openPanel(page)
		await expect(presentButton(page)).not.toHaveAttribute('aria-disabled', 'true')
		await slideRow(page, 'Plan').click()
		await expect.poll(() => currentPage(page)).toBe('page-5')
		const drawn = await drawnFrame(page, 'C')
		await page.mouse.click(drawn.x + 1, drawn.y + drawn.height / 2)
		expect(await selectedIds(page)).toEqual(['C'])
		await page.keyboard.press('Delete')
		expect(await readSequence(page)).toEqual([])
		await expect(presentButton(page)).toHaveAttribute('aria-disabled', 'true')
	})

	test('Present changes nothing in the document yet', async ({ page }) => {
		await seed(page, { nextId: 100, settings: FREE, shapes: [slide('F', 100, 100, 'Intro')] })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await click(page, { x: 100, y: 190 })
		await openPanel(page)
		const before = {
			doc: await readDocument(page),
			selection: await selectedIds(page),
			camera: await readCamera(page),
			page: await currentPage(page),
			history: await readHistory(page),
		}
		await presentButton(page).click()
		// The press now starts the presentation (change `presentation-mode`): Escape ends it.
		await page.keyboard.press('Escape')
		expect(await readDocument(page)).toEqual(before.doc)
		expect(await selectedIds(page)).toEqual(before.selection)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await currentPage(page)).toBe(before.page)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('Present starts the presentation at the first slide', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: FREE,
			shapes: [slide('A', 100, 100, 'A'), slide('B', 500, 100, 'B'), slide('C', 900, 100, 'C')],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const name = await frameNameCenter(page, 'B')
		await page.mouse.click(name.x, name.y)
		expect(await selectedIds(page)).toEqual(['B'])
		await openPanel(page)
		const before = { doc: await readDocument(page), history: await readHistory(page) }
		await presentButton(page).click()
		await expect.poll(async () => (await readPresentation(page)).slideId).toBe('A')
		expect((await readPresentation(page)).running).toBe(true)
		expect(await readDocument(page)).toEqual(before.doc)
		expect(await readHistory(page)).toEqual(before.history)
	})
})

/** The frames "A" and "B" and the Crew bar "K" on the first page, a frame "C" on the second. */
function barAndSlides(): Document {
	return {
		nextId: 100,
		settings: FREE,
		shapes: [
			slide('A', 100, 100, 'A'),
			slide('B', 500, 100, 'B'),
			bar('K', undefined, 200, 400, 300, 44),
		],
		pages: [
			{ id: 'page-0', name: 'Page 1', shapes: [] },
			{ id: 'page-5', name: 'Page 2', shapes: [slide('C', 3000, 2000, 'C')] },
		],
	}
}

/** The board with the Crew bar "K" selected, at the zoom 100 %. */
async function withBarSelected(page: import('@playwright/test').Page): Promise<void> {
	await seed(page, barAndSlides())
	await setCamera(page, { x: 0, y: 0, zoom: 1 })
	await click(page, { x: 250, y: 420 })
	expect(await selectedIds(page)).toEqual(['K'])
}

test.describe('The panel leaves the board usable', () => {
	test('A shape can be moved while the panel is open', async ({ page }) => {
		await seed(page, barAndSlides())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await openPanel(page)
		await drag(page, { x: 250, y: 420 }, { x: 350, y: 420 })
		expect((await readShape(page, 'K')).x).toBe(300)
		await undo(page)
		expect((await readShape(page, 'K')).x).toBe(200)
		await expect(presentationPanel(page)).toBeVisible()
	})

	test('The keys of the board work with the focus in the panel', async ({ page }) => {
		await withBarSelected(page)
		await openPanel(page)
		await slideButton(page, 'A', 'down').focus()
		// The arrows nudge the selection, as on the board (design D8).
		await page.keyboard.press('ArrowRight')
		expect((await readShape(page, 'K')).x).toBe(201)
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).map((s) => s.id)).not.toContain('K')
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toContain('K')
		await expect(presentationPanel(page)).toBeVisible()
	})

	test('Escape in the panel closes it', async ({ page }) => {
		await withBarSelected(page)
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openPanel(page)
		await slideRow(page, 'B').focus()
		await page.keyboard.press('Escape')
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toBeFocused()
		expect(await selectedIds(page)).toEqual(['K'])
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('Escape on the board leaves the panel open', async ({ page }) => {
		await seed(page, barAndSlides())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await openPanel(page)
		await press(page, { x: 250, y: 420 })
		await moveTo(page, { x: 350, y: 420 })
		await page.keyboard.press('Escape')
		await release(page)
		expect((await readShape(page, 'K')).x).toBe(200)
		await expect(presentationPanel(page)).toBeVisible()
	})

	test('The close button closes the panel', async ({ page }) => {
		await openPanel(page)
		await presentationClose(page).click()
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toBeFocused()
	})

	test('Tab is not trapped in the panel', async ({ page }) => {
		await seed(page, barAndSlides())
		await openPanel(page)
		const last = slideButton(page, 'C', 'down')
		for (let i = 0; i < 40; i++) {
			if (await last.evaluate((node) => node === document.activeElement)) break
			await page.keyboard.press('Tab')
		}
		await expect(last).toBeFocused()
		await page.keyboard.press('Tab')
		const inside = await page.evaluate(
			() => document.activeElement?.closest('[data-testid="presentation-panel"]') != null,
		)
		expect(inside).toBe(false)
		await expect(presentationPanel(page)).toBeVisible()
	})

	test('A modal dialog leaves the panel open', async ({ page }) => {
		await seed(page, barAndSlides())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await openPanel(page)
		const camera = await readCamera(page)
		await page.getByTestId('help-button').click()
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		const row = await slideRow(page, 'C').boundingBox()
		if (!row) throw new Error('no row C')
		await page.mouse.click(row.x + 16, row.y + row.height / 2)
		expect(await currentPage(page)).toBe('page-0')
		expect(await readCamera(page)).toEqual(camera)
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('help-dialog')).toBeHidden()
		await expect(presentationPanel(page)).toBeVisible()
		await slideRow(page, 'C').click()
		await expect.poll(() => currentPage(page)).toBe('page-5')
	})

	test('The panel sits on the right of the board', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await seed(page, barAndSlides())
		await openPanel(page)
		const box = async (id: string) => {
			const b = await page.getByTestId(id).boundingBox()
			if (!b) throw new Error(`${id} is not shown`)
			return b
		}
		const panel = await box('presentation-panel')
		const bar = await box('toolbar')
		const zoom = await box('zoom-controls')
		const palette = await box('palette')
		expect(panel.width).toBeCloseTo(280, 0)
		expect(panel.x + panel.width).toBeCloseTo(1280 - 12, 0)
		expect(panel.y).toBeGreaterThanOrEqual(bar.y + bar.height)
		expect(panel.y + panel.height).toBeLessThanOrEqual(zoom.y)
		expect(panel.x).toBeGreaterThanOrEqual(palette.x + palette.width)
	})

	test('The panel fits a narrow window', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 640 })
		await seed(page, { nextId: 100, shapes: [slide('A', 100, 100, 'A')] })
		await openPanel(page)
		const panel = await presentationPanel(page).boundingBox()
		const palette = await page.getByTestId('palette').boundingBox()
		if (!panel || !palette) throw new Error('not shown')
		expect(panel.x).toBeGreaterThanOrEqual(0)
		expect(panel.y).toBeGreaterThanOrEqual(0)
		expect(panel.x + panel.width).toBeLessThanOrEqual(360)
		expect(panel.y + panel.height).toBeLessThanOrEqual(640)
		expect(panel.x).toBeGreaterThanOrEqual(palette.x + palette.width + 12 - 0.5)
		for (const control of [presentationClose(page), presentButton(page), slideRow(page, 'A')]) {
			await expect(control).toBeInViewport({ ratio: 1 })
		}
		for (const action of ['rename', 'up', 'down'] as const) {
			await expect(slideButton(page, 'A', action)).toBeInViewport({ ratio: 1 })
		}
	})

	test('Opening and closing the panel add no undo step', async ({ page }) => {
		await seed(page, barAndSlides())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await drag(page, { x: 250, y: 420 }, { x: 350, y: 420 })
		await openPanel(page)
		await presentationClose(page).click()
		await undo(page)
		expect((await readShape(page, 'K')).x).toBe(200)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})
})

/** The focus indicator of an element as its computed style draws it. */
const ring = (locator: import('@playwright/test').Locator) =>
	locator.evaluate((el) => {
		const s = getComputedStyle(el)
		return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} | ${s.boxShadow}`
	})

test.describe('The Presentation panel is accessible', () => {
	test('The roles and the names of the panel are exposed', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [slide('A', 100, 100, 'Intro')],
			pages: [{ id: 'page-0', name: 'Today', shapes: [] }],
		})
		await openPanel(page)
		const region = page.getByRole('region', { name: 'Presentation', exact: true })
		await expect(region).toBeVisible()
		await expect(region.getByRole('heading', { name: 'Presentation' })).toBeVisible()
		const list = region.getByRole('list', { name: 'Slides' })
		await expect(list).toBeVisible()
		await expect(list.getByRole('listitem')).toHaveCount(1)
		await expect(
			list.getByRole('listitem', { name: 'Slide 1: Intro, Today', exact: true }),
		).toBeVisible()
		for (const name of ['Rename Intro', 'Move up Intro', 'Move down Intro']) {
			await expect(region.getByRole('button', { name, exact: true })).toBeVisible()
		}
		await expect(region.getByRole('radiogroup', { name: 'Transition' })).toBeVisible()
		await expect(region.locator('[aria-live="polite"]')).toHaveCount(1)
	})

	test('The focus is visible in the panel', async ({ page }) => {
		await seed(page, abc())
		await presentationButton(page).focus()
		await page.keyboard.press('Enter')
		const row = slideRow(page, 'A')
		await expect(row).toBeFocused()
		const radio = page.getByRole('radio', { name: 'Animated', exact: true })
		const targets = {
			row,
			radio,
			present: presentButton(page),
			close: presentationClose(page),
		}
		const hidden: Record<string, string> = {}
		for (const [name, locator] of Object.entries(targets)) hidden[name] = await ring(locator)
		const shown: Record<string, string> = {}
		shown.row = await ring(row)
		await page.keyboard.press('Shift+Tab')
		await expect(radio).toBeFocused()
		shown.radio = await ring(radio)
		hidden.row = await ring(row)
		await page.keyboard.press('Shift+Tab')
		await expect(presentButton(page)).toBeFocused()
		shown.present = await ring(presentButton(page))
		await page.keyboard.press('Shift+Tab')
		await expect(presentationClose(page)).toBeFocused()
		shown.close = await ring(presentationClose(page))
		for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
		await expect(row).toBeFocused()
		const rename = slideButton(page, 'A', 'rename')
		const down = slideButton(page, 'A', 'down')
		hidden.rename = await ring(rename)
		hidden.down = await ring(down)
		await page.keyboard.press('Tab')
		await expect(rename).toBeFocused()
		shown.rename = await ring(rename)
		await page.keyboard.press('Tab')
		await page.keyboard.press('Tab')
		await expect(down).toBeFocused()
		shown.down = await ring(down)
		for (const name of ['row', 'radio', 'present', 'close', 'rename', 'down']) {
			expect(shown[name], name).not.toBe(hidden[name])
			expect(shown[name], name).not.toMatch(/^none /)
		}
	})

	test('The colors of the panel meet WCAG AA', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [slide('A', 100, 100, 'Intro'), slide('B', 500, 100, 'Detail')],
		})
		await presentationButton(page).focus()
		await page.keyboard.press('Enter')
		await slideRow(page, 'Intro').focus()
		await page.keyboard.press('Tab')
		await page.keyboard.press('Tab')
		await page.keyboard.press('Tab')
		await page.keyboard.press('Tab')
		await expect(slideRow(page, 'Detail')).toBeFocused()
		const ratios = await page.evaluate(() => {
			const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
			const lum = (c: string) => {
				const [r = 0, g = 0, b = 0] = rgb(c).map((v) => {
					const s = v / 255
					return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
				})
				return 0.2126 * r + 0.7152 * g + 0.0722 * b
			}
			const ratio = (a: string, b: string) => {
				const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
				return (hi + 0.05) / (lo + 0.05)
			}
			/** The first opaque background of an element or of its ancestors. */
			const background = (el: Element | null): string => {
				for (let e = el; e; e = e.parentElement) {
					const c = getComputedStyle(e).backgroundColor
					if (!/rgba\([^)]*,\s*0\)$/.test(c) && c !== 'transparent') return c
				}
				return 'rgb(255, 255, 255)'
			}
			const text = (el: Element) => ratio(getComputedStyle(el).color, background(el))
			const panel = document.querySelector('[data-testid="presentation-panel"]') as Element
			const q = (s: string) => [...panel.querySelectorAll(s)]
			const focused = document.activeElement as Element
			return {
				texts: q(
					'h2, [data-part="slide-number"], [data-part="slide-name"], [data-part="slide-page"], .presentation-label, .presentation-radio',
				).map(text),
				buttons: q('button:not([aria-disabled="true"])').map(text),
				ring: ratio(getComputedStyle(focused).outlineColor, background(panel)),
				ringStyle: getComputedStyle(focused).outlineStyle,
			}
		})
		expect(ratios.texts.length).toBeGreaterThanOrEqual(9)
		for (const r of ratios.texts) expect(r).toBeGreaterThanOrEqual(4.5)
		expect(ratios.buttons.length).toBeGreaterThanOrEqual(5)
		for (const r of ratios.buttons) expect(r).toBeGreaterThanOrEqual(4.5)
		expect(ratios.ringStyle).not.toBe('none')
		expect(ratios.ring).toBeGreaterThanOrEqual(3)
	})
})

/** Selects a frame of the current page by a click on its left line, at the zoom of the camera. */
async function selectFrame(page: import('@playwright/test').Page, id: string): Promise<void> {
	const f = await readShape(page, id)
	await click(page, { x: f.x + 1, y: f.y + f.h / 2 })
	expect(await selectedIds(page)).toEqual([id])
}

test.describe('The document holds one ordered sequence of slides', () => {
	test('The default order runs across two pages', async ({ page }) => {
		const file = buildTtufxV2(
			[
				{
					id: 'page-0',
					name: 'Page 1',
					shapes: [slide('A', 100, 100, 'A'), slide('B', 500, 100, 'B')],
				},
				{ id: 'page-5', name: 'Page 2', shapes: [slide('C', 100, 100, 'C')] },
			],
			{ nextId: 100 },
		)
		const opened = await openFile(page, file)
		expect(await readSequence(opened)).toEqual(['A', 'B', 'C'])
		await openPanel(opened)
		expect(await slideNames(opened)).toEqual(['A', 'B', 'C'])
	})

	test('A new frame joins the end', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: FREE,
			shapes: [slide('A', 100, 100, 'A')],
			pages: [
				{ id: 'page-0', name: 'Page 1', shapes: [] },
				{ id: 'page-5', name: 'Page 2', shapes: [slide('B', 100, 100, 'B')] },
			],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await armTool(page, 'frame')
		await click(page, { x: 300, y: 500 })
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'Frame 1'])
	})

	test('Deleting a frame removes its slide', async ({ page }) => {
		await seed(page, abc())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await selectFrame(page, 'B')
		await page.keyboard.press('Delete')
		expect(await readSequence(page)).toEqual(['A', 'C'])
	})

	test('A pasted frame joins the end', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: FREE,
			shapes: [slide('A', 100, 100, 'A'), slide('B', 500, 100, 'B')],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await selectFrame(page, 'A')
		await copyShortcut(page)
		await pasteShortcut(page)
		const sequence = await readSequence(page)
		expect(sequence.slice(0, 2)).toEqual(['A', 'B'])
		expect(sequence).toHaveLength(3)
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'A'])
	})

	test('A duplicated frame joins the end', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: FREE,
			shapes: [slide('A', 100, 100, 'A'), slide('B', 500, 100, 'B')],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await selectFrame(page, 'A')
		await duplicateShortcut(page)
		const sequence = await readSequence(page)
		expect(sequence.slice(0, 2)).toEqual(['A', 'B'])
		expect(sequence).toHaveLength(3)
		expect(await sequenceNames(page)).toEqual(['A', 'B', 'A'])
	})

	test('Moving and renaming keep the order', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: FREE,
			shapes: [slide('A', 100, 100, 'A'), slide('B', 500, 100, 'B')],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await drag(page, { x: 101, y: 190 }, { x: 101, y: 390 })
		expect((await readShape(page, 'A')).y).toBe(300)
		const at = await frameNameCenter(page, 'A')
		await page.mouse.dblclick(at.x, at.y)
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await chooseFrameRatio(page, '4:3')
		expect(await readSequence(page)).toEqual(['A', 'B'])
		expect(await sequenceNames(page)).toEqual(['Intro', 'B'])
	})
})
