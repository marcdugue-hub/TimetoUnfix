import { expect, type Page, test } from '@playwright/test'
import type { Document, Shape } from '../src/core-pkg/board'
import {
	currentPage,
	editingId,
	frame,
	frameNameCenter,
	installHostCommands,
	openEditor,
	paged,
	postIt,
	presentShortcut,
	readHistory,
	readPresentation,
	readShape,
	seed,
	selectedIds,
	setCamera,
	shownSlide,
	startPresentation,
	switchPage,
	toScreen,
} from './helpers'

/**
 * Spec `presentation` (change `presentation-mode`): the presentation of the sequence, full screen.
 * Each `test.describe` is a requirement, each test one of its scenarios. The stub host of
 * `installHostCommands` delivers the commands of the View menu and records the full screen calls.
 */

test.use({ locale: 'en-US' })

/** Guides off: a drag lands where the pointer says. */
const FREE = { nonOverlap: true, guides: false }

/** A frame of 1280 by 720 named after its id. */
function slide(id: string, x: number, y = 0, w = 1280, h = 720): Shape {
	return frame({ id, x, y, w, h, name: id })
}

/** One page of frames, with the transition cut unless said. */
function oneDeck(
	ids: string[],
	transition: 'cut' | 'animated' = 'cut',
	extra: Shape[] = [],
): Document {
	return {
		nextId: 100,
		settings: { ...FREE, transition },
		shapes: [...ids.map((id, i) => slide(id, i * 2000)), ...extra],
	}
}

/** Opens the editor with the stub host of the shell. */
async function openWithHost(page: Page): Promise<void> {
	await installHostCommands(page)
	await openEditor(page)
}

/** Focuses the board with a press on an empty place of it. */
async function focusBoard(page: Page): Promise<void> {
	await page.getByTestId('board').focus()
}

test.describe('The presentation starts from the panel, the keyboard and the menu', () => {
	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('The shortcut starts at the first slide', async ({ page }) => {
		await seed(
			page,
			paged(
				[slide('A', 0), slide('B', 2000)],
				[{ id: 'page-5', name: 'Page 2', shapes: [slide('C', 0)] }],
				{
					settings: FREE,
				},
			),
		)
		await switchPage(page, 'page-5')
		await focusBoard(page)
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		expect(await currentPage(page)).toBe('page-0')
	})

	test('Present from here starts at the selected frame', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C']))
		await setCamera(page, { x: 1900, y: -400, zoom: 0.5 })
		const name = await frameNameCenter(page, 'B')
		await page.mouse.click(name.x, name.y)
		expect(await selectedIds(page)).toEqual(['B'])
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('B')
	})

	test('Present from here starts at the frame in view', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		// The board shows the document from x 1100 to x 3404: the whole of "B", a corner of "A".
		await setCamera(page, { x: 1100, y: -100, zoom: 0.5 })
		expect(await selectedIds(page)).toEqual([])
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('B')
	})

	test('Present from here on a page without a visible frame', async ({ page }) => {
		await seed(
			page,
			paged(
				[slide('A', 0)],
				[{ id: 'page-5', name: 'Page 2', shapes: [slide('B', 0), slide('C', 2000)] }],
				{
					settings: FREE,
				},
			),
		)
		await switchPage(page, 'page-5')
		await setCamera(page, { x: 50000, y: 50000, zoom: 1 })
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('B')
	})

	test('Present from here on a page without frames starts at the first slide', async ({ page }) => {
		await seed(
			page,
			paged([slide('A', 0)], [{ id: 'page-5', name: 'Page 2', shapes: [] }], { settings: FREE }),
		)
		await switchPage(page, 'page-5')
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('A')
	})

	test('Nothing starts without a frame', async ({ page }) => {
		await seed(page, { nextId: 100, settings: FREE, shapes: [postIt('P', 100, 100)] })
		await focusBoard(page)
		await presentShortcut(page)
		await startPresentation(page, 'first')
		await startPresentation(page, 'here')
		expect((await readPresentation(page)).running).toBe(false)
		await expect(page.getByTestId('palette')).toBeVisible()
		await expect(page.getByTestId('toolbar')).toBeVisible()
		await expect(page.getByTestId('board-page')).not.toHaveAttribute('data-presenting', /.*/)
	})

	test('The shortcut belongs to an open text', async ({ page }) => {
		await seed(page, oneDeck(['A'], 'cut', [postIt('P', 300, 200)]))
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const center = await toScreen(page, { x: 400, y: 300 })
		await page.mouse.dblclick(center.x, center.y)
		expect(await editingId(page)).toBe('P')
		await presentShortcut(page)
		expect((await readPresentation(page)).running).toBe(false)
		expect(await editingId(page)).toBe('P')
	})

	test('Starting ends an open text', async ({ page }) => {
		await seed(page, oneDeck(['A'], 'cut', [postIt('P', 300, 200)]))
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const center = await toScreen(page, { x: 400, y: 300 })
		await page.mouse.dblclick(center.x, center.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		await startPresentation(page, 'first')
		await expect.poll(() => shownSlide(page)).toBe('A')
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plan')
	})

	test('The shortcut does nothing under a modal dialog', async ({ page }) => {
		await seed(page, oneDeck(['A']))
		await focusBoard(page)
		await page.keyboard.press('?')
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		await presentShortcut(page)
		await startPresentation(page, 'first')
		expect((await readPresentation(page)).running).toBe(false)
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})
})
