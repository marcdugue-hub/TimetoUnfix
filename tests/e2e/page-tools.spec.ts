import { expect, type Page, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import {
	ALL_GROUPS,
	armTool,
	bar,
	base,
	cardsButton,
	cardsDialog,
	click,
	closeToolsAndList,
	closeToolsDialog,
	connector,
	currentPage,
	drag,
	editingId,
	expectShown,
	frame,
	groupButtons,
	modifier,
	openCards,
	openEditor,
	openPageList,
	openToolsDialog,
	PALETTE_COMMANDS,
	pageAction,
	pageActionItem,
	pageActions,
	pageActionsMenu,
	pageControl,
	pageCreateRow,
	pageListMenu,
	pageNames,
	pageRow,
	pagesNamed,
	paletteGroupIds,
	paletteTiles,
	postIt,
	presentationButton,
	presentationPanel,
	presentShortcut,
	pressedTools,
	readHistory,
	readShape,
	readShapes,
	rect,
	redo,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	setTools,
	statesWithOff,
	switchStates,
	TOOL_FAMILIES,
	type ToolFamilyName,
	toolSwitch,
	toolsDialog,
	toScreen,
	undo,
	withHiddenTools,
} from './helpers'

/**
 * Change `page-tool-sets`: the tool set of a page, set from the Tools dialog of its menu of actions
 * (spec `pages`), and the palette, the armed tool, the connection handles and the Display group
 * that follow it (specs `icon-toolbar`, `presentation`, `undo-redo`). Every switch is a real
 * press; documents of several pages and their tool sets are seeded as fixtures.
 */

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Setting the tool set of a page from its menu', () => {
	test('The Tools dialog opens from the menu of actions', async ({ page }) => {
		const dialog = await openToolsDialog(page, 'Page 1')
		await expect(page.getByRole('dialog', { name: 'Tools of the page “Page 1”' })).toBeVisible()
		expect(await dialog.getByRole('rowheader').allTextContents()).toEqual([
			'unFIX',
			'Common',
			'Diagram',
			'Presentation',
		])
		expect(await dialog.getByRole('columnheader').allTextContents()).toEqual([
			'Owner',
			'Participants',
		])
		await expect(dialog.getByRole('switch')).toHaveCount(8)
		expect(await switchStates(page)).toEqual(statesWithOff())
		await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
		await expect(toolSwitch(page, 'unfix', 'owner')).toBeFocused()
		await expect(pageActionsMenu(page)).toBeHidden()
	})

	test('A switch applies at once and leaves the dialog open', async ({ page }) => {
		const before = await readHistory(page)
		await openToolsDialog(page, 'Page 1')
		const diagram = toolSwitch(page, 'diagram', 'owner')
		await diagram.click()
		await expect(diagram).toHaveAttribute('aria-checked', 'false')
		await expect(toolsDialog(page)).toBeVisible()
		await expect(diagram).toBeFocused()
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
	})

	test('A switch turned on again shows the family again', async ({ page }) => {
		await seed(page, withHiddenTools(pagesNamed(['Page 1']), 0, { owner: ['diagram'] }))
		await openToolsDialog(page, 'Page 1')
		const diagram = toolSwitch(page, 'diagram', 'owner')
		await expect(diagram).toHaveAttribute('aria-checked', 'false')
		await diagram.click()
		await expect(diagram).toHaveAttribute('aria-checked', 'true')
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
	})

	test('The tool set of another page is set without switching', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await openToolsDialog(page, 'Page 2')
		await toolSwitch(page, 'unfix', 'owner').click()
		await expect(toolSwitch(page, 'unfix', 'owner')).toHaveAttribute('aria-checked', 'false')
		await closeToolsDialog(page)
		expect(await currentPage(page)).toBe('p1')
		await expect(page.getByTestId('palette-group-crew')).toBeVisible()
		await pageRow(page, 'Page 2').click()
		await expect.poll(() => currentPage(page)).toBe('p2')
		await expect(page.getByTestId('palette-group-crew')).toHaveCount(0)
	})

	test('Escape and Close close the Tools dialog without a change', async ({ page }) => {
		const before = await readHistory(page)
		await openToolsDialog(page, 'Page 1')
		await page.keyboard.press('Escape')
		await expect(toolsDialog(page)).toBeHidden()
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		await openToolsDialog(page, 'Page 1')
		await toolsDialog(page).getByRole('button', { name: 'Close' }).click()
		await expect(toolsDialog(page)).toBeHidden()
		await expect(pageListMenu(page)).toBeVisible()
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		expect(await readHistory(page)).toEqual(before)
	})

	test('The Tools dialog works with the keyboard', async ({ page }) => {
		await pageControl(page).focus()
		await page.keyboard.press('Enter')
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		await page.keyboard.press('ArrowRight')
		await expect(pageActions(page, 'Page 1')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(pageActionItem(page, 'rename')).toBeFocused()
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
		await expect(pageActionItem(page, 'tools')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(toolSwitch(page, 'unfix', 'owner')).toBeFocused()
		// Row by row: unFIX for Owner, unFIX for Participants, then Common for Owner.
		await page.keyboard.press('Tab')
		await expect(toolSwitch(page, 'unfix', 'participants')).toBeFocused()
		await page.keyboard.press('Tab')
		const common = toolSwitch(page, 'common', 'owner')
		await expect(common).toBeFocused()
		await page.keyboard.press('Space')
		await expect(common).toHaveAttribute('aria-checked', 'false')
		await expect(page.getByTestId('palette-postIt')).toHaveCount(0)
		await expect(page.getByTestId('palette-text')).toHaveCount(0)
		await expect(page.getByTestId('palette-import-image')).toHaveCount(0)
		await page.keyboard.press('Escape')
		await expect(toolsDialog(page)).toBeHidden()
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		// Tab and Shift+Tab stay in the dialog: from Close, Tab comes back to the first switch.
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('Enter')
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
		await page.keyboard.press('Enter')
		await expect(toolSwitch(page, 'unfix', 'owner')).toBeFocused()
		await page.keyboard.press('Shift+Tab')
		await expect(toolsDialog(page).getByRole('button', { name: 'Close' })).toBeFocused()
		await page.keyboard.press('Tab')
		await expect(toolSwitch(page, 'unfix', 'owner')).toBeFocused()
	})

	test('The Tools dialog is modal', async ({ page }) => {
		await seed(page, { shapes: [postIt('N', 400, 300)] })
		await openPageList(page)
		await openToolsDialog(page, 'Page 1')
		const at = await toScreen(page, { x: 500, y: 400 })
		await page.mouse.click(at.x, at.y)
		expect(await selectedIds(page)).toEqual([])
		await expect(toolsDialog(page)).toBeVisible()
		expect(await paletteGroupIds(page)).toEqual(ALL_GROUPS)
	})
})

test.describe('Each page has a tool set of four families in two columns', () => {
	test('A new document offers every family', async ({ page }) => {
		await openToolsDialog(page, 'Page 1')
		expect(await switchStates(page)).toEqual(statesWithOff())
		await closeToolsAndList(page)
		expect(await paletteGroupIds(page)).toEqual(ALL_GROUPS)
	})

	test('Hiding a family in the Owner column changes the palette of a local document', async ({
		page,
	}) => {
		await setTools(page, 'Page 1', [['unfix', 'owner']], false)
		expect(await paletteGroupIds(page)).toEqual([
			'palette-group-facilitation',
			'palette-group-shapes',
		])
		await expect(page.getByTestId('palette-legend')).toHaveCount(0)
		await expect(page.getByTestId('palette-cards')).toHaveCount(0)
		for (const id of ['palette-postIt', 'palette-text', 'palette-frame', 'palette-import-image'])
			await expect(page.getByTestId(id), id).toBeVisible()
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
	})

	test('The Participants column does not change a local document', async ({ page }) => {
		await setTools(
			page,
			'Page 1',
			TOOL_FAMILIES.map((family) => [family, 'participants']),
			false,
		)
		expect(await paletteGroupIds(page)).toEqual(ALL_GROUPS)
		for (const id of PALETTE_COMMANDS) await expect(page.getByTestId(id), id).toBeVisible()
	})

	test('All four families can be hidden', async ({ page }) => {
		await setTools(
			page,
			'Page 1',
			TOOL_FAMILIES.map((family) => [family, 'owner']),
			false,
		)
		await expect(page.getByTestId('palette')).toHaveCount(0)
		await expect(page.getByTestId('presentation-button')).toHaveCount(0)
		await expect(page.getByTestId('laser-tile')).toBeVisible()
		await expect(page.getByTestId('hand-tool')).toBeVisible()
	})

	test('The tool set belongs to its page', async ({ page }) => {
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await openPageList(page)
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		await setTools(page, 'Page 2', [['diagram', 'owner']], true)
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
		await openPageList(page)
		await pageRow(page, 'Page 1').click()
		await expect(pageControl(page)).toHaveText('Page 1')
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		await pageRow(page, 'Page 2').click()
		await expect(pageControl(page)).toHaveText('Page 2')
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
	})

	test('A created page takes the tool set of the current page', async ({ page }) => {
		await seed(
			page,
			withHiddenTools(pagesNamed(['Page 1']), 0, {
				owner: ['diagram'],
				participants: ['common'],
			}),
		)
		await openPageList(page)
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		await expect(pageControl(page)).toHaveText('Page 2')
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		await openToolsDialog(page, 'Page 2')
		expect(await switchStates(page)).toEqual(
			statesWithOff(['diagram', 'owner'], ['common', 'participants']),
		)
	})

	test('A duplicated page keeps the tool set of its original', async ({ page }) => {
		await seed(
			page,
			withHiddenTools(pagesNamed(['Today', 'Target']), 1, {
				owner: ['presentation'],
				participants: ['unfix'],
			}),
		)
		await pageAction(page, 'Target', 'duplicate')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Target', 'Target copy'])
		await expect(pageControl(page)).toHaveText('Target copy')
		await expect(page.getByTestId('palette-frame')).toHaveCount(0)
		await openToolsDialog(page, 'Target copy')
		expect(await switchStates(page)).toEqual(
			statesWithOff(['presentation', 'owner'], ['unfix', 'participants']),
		)
		await closeToolsDialog(page)
		await openToolsDialog(page, 'Today')
		expect(await switchStates(page)).toEqual(statesWithOff())
	})

	test('Hiding a family changes no element', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 100, 100, 400, 300),
				postIt('N', 600, 100),
				rect('R', 600, 400),
				frame({ id: 'F', x: 100, y: 800, name: 'A' }),
			],
		})
		const before = await readShapes(page)
		await setTools(
			page,
			'Page 1',
			TOOL_FAMILIES.map((family) => [family, 'owner']),
			false,
		)
		await expect(page.getByTestId('palette')).toHaveCount(0)
		expect(await readShapes(page)).toEqual(before)
	})
})

test.describe('The palette offers the families of the tool set of the current page', () => {
	/** A local document of one page hiding `owner` in its Owner column. */
	const hiding = (...owner: ToolFamilyName[]) =>
		withHiddenTools(pagesNamed(['Page 1']), 0, { owner })

	test('Hiding unFIX leaves the Common, Diagram and Presentation tools', async ({ page }) => {
		await seed(page, hiding('unfix'))
		await expect
			.poll(() => paletteGroupIds(page))
			.toEqual(['palette-group-facilitation', 'palette-group-shapes'])
		expect(await groupButtons(page, 'palette-group-facilitation')).toEqual([
			'palette-postIt',
			'palette-text',
			'palette-frame',
			'palette-import-image',
		])
		await expect(paletteTiles(page)).toHaveCount(9)
	})

	test('Hiding Common leaves the Legend and Cards buttons after the Frame tile', async ({
		page,
	}) => {
		await seed(page, hiding('common'))
		await expect(paletteTiles(page)).toHaveCount(33)
		expect(await groupButtons(page, 'palette-group-facilitation')).toEqual([
			'palette-frame',
			'palette-legend',
			'palette-cards',
		])
		await expect(page.getByTestId('palette-import-image')).toHaveCount(0)
	})

	test('Hiding Diagram removes the Shapes group', async ({ page }) => {
		await seed(page, hiding('diagram'))
		await expect.poll(() => paletteGroupIds(page)).toEqual(ALL_GROUPS.slice(0, 6))
		await expect(paletteTiles(page)).toHaveCount(29)
	})

	test('Hiding Presentation removes the Frame tile', async ({ page }) => {
		await seed(page, hiding('presentation'))
		await expect(paletteTiles(page)).toHaveCount(34)
		expect(await groupButtons(page, 'palette-group-facilitation')).toEqual([
			'palette-postIt',
			'palette-text',
			'palette-legend',
			'palette-cards',
			'palette-import-image',
		])
	})

	test('Hiding unFIX closes the cards dialog', async ({ page }) => {
		await openCards(page)
		await openToolsDialog(page, 'Page 1')
		await toolSwitch(page, 'unfix', 'owner').click()
		await expect(toolSwitch(page, 'unfix', 'owner')).toHaveAttribute('aria-checked', 'false')
		await closeToolsDialog(page)
		await expect(cardsDialog(page)).toBeHidden()
		await expect(cardsButton(page)).toHaveCount(0)
	})

	test('The palette follows an undo of the tool set', async ({ page }) => {
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		await undo(page)
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
	})
})

test.describe('Hiding a family disarms its armed tool', () => {
	test('Hiding the family of the armed tool disarms it', async ({ page }) => {
		const before = await readHistory(page)
		await armTool(page, 'shapeRect')
		expect(await pressedTools(page)).toEqual(['shapeRect'])
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await click(page, { x: 600, y: 400 })
		expect(await pressedTools(page)).toEqual([])
		expect(await readShapes(page)).toEqual([])
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
	})

	test('Hiding another family keeps the tool armed', async ({ page }) => {
		await armTool(page, 'postIt')
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		expect(await pressedTools(page)).toEqual(['postIt'])
		await click(page, { x: 600, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['postIt'])
	})

	test('An undo that hides the family of the armed tool disarms it', async ({ page }) => {
		await openToolsDialog(page, 'Page 1')
		const diagram = toolSwitch(page, 'diagram', 'owner')
		await diagram.click()
		await expect(diagram).toHaveAttribute('aria-checked', 'false')
		await diagram.click()
		await expect(diagram).toHaveAttribute('aria-checked', 'true')
		await closeToolsAndList(page)
		await armTool(page, 'shapeRect')
		await undo(page)
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		expect(await pressedTools(page)).toEqual([])
		await click(page, { x: 600, y: 400 })
		expect(await readShapes(page)).toEqual([])
	})
})

test.describe('Hiding the Diagram family hides the connection handles', () => {
	/** Rectangles with the guides and the non-overlap rule off. */
	const free = (shapes: Document['shapes']): Document =>
		({ shapes, settings: { nonOverlap: false, guides: false } }) as Document
	const connectionHandles = (page: Page) => page.locator('[data-part="connection-handle"]')

	test('No connection handle without the Diagram family', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		// The eight resize handles (their hit areas, `handle-hit-*`, are not counted).
		await expect(
			page.locator('[data-testid^="handle-"]:not([data-testid^="handle-hit-"])'),
		).toHaveCount(8)
		await expect(connectionHandles(page)).toHaveCount(0)
	})

	test('A drag from the place of a handle draws no connector', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 274, y: 150 }, { x: 500, y: 400 })
		expect((await readShapes(page)).filter((s) => s.kind === 'connector')).toEqual([])
	})

	test('An existing connector stays editable without the Diagram family', async ({ page }) => {
		// A connector from the right anchor of A to a free end at (400, 150); B is far from the end.
		await seed(
			page,
			free([
				rect('A', 100, 100),
				rect('B', 700, 500),
				connector('K', { shape: 'A', anchor: 'right' }, { x: 400, y: 150 }, 'straight'),
			]),
		)
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await click(page, { x: 330, y: 150 })
		expect(await selectedIds(page)).toEqual(['K'])
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
		await drag(page, { x: 400, y: 150 }, { x: 500, y: 150 })
		const moved = (await readShape(page, 'K')) as { connector?: { to: { x: number; y: number } } }
		expect(moved.connector?.to.x).toBeCloseTo(500, 6)
		expect(moved.connector?.to.y).toBeCloseTo(150, 6)
	})
})

test.describe('Switching the current page', () => {
	test('Switching to a page that hides the family of the armed tool disarms it', async ({
		page,
	}) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await setTools(page, 'Page 2', [['unfix', 'owner']], false)
		expect(await currentPage(page)).toBe('p1')
		await armTool(page, 'crewBar')
		expect(await pressedTools(page)).toEqual(['crewBar'])
		await openPageList(page)
		await pageRow(page, 'Page 2').click()
		await expect.poll(() => currentPage(page)).toBe('p2')
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		expect(await pressedTools(page)).toEqual([])
		await click(page, { x: 600, y: 400 })
		expect(await readShapes(page)).toEqual([])
	})
})

test.describe('Changing the tool set of a page is one undo step', () => {
	/** The title of the web build, where the modified state shows (spec `undo-redo`). */
	const PAGE_MODIFIED = '• TimeToUnfix'
	const PAGE_CLEAR = 'TimeToUnfix'

	test('Undo and redo of a switch of the Tools dialog', async ({ page }) => {
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		await undo(page)
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
		await redo(page)
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
	})

	test('Two presses are two steps', async ({ page }) => {
		await setTools(
			page,
			'Page 1',
			[
				['diagram', 'owner'],
				['unfix', 'owner'],
			],
			false,
		)
		await expect(page.getByTestId('palette-group-crew')).toHaveCount(0)
		await undo(page)
		await expect(page.getByTestId('palette-group-crew')).toBeVisible()
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
	})

	test('Undo of a tool set of another page makes that page current', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await setTools(page, 'Page 2', [['diagram', 'owner']], false)
		expect(await currentPage(page)).toBe('p1')
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
		await undo(page)
		await expect.poll(() => currentPage(page)).toBe('p2')
		await expect(pageControl(page)).toHaveText('Page 2')
		await expect(page.getByTestId('palette-group-shapes')).toBeVisible()
		await redo(page)
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		expect(await currentPage(page)).toBe('p2')
	})

	test('The Tools dialog adds no step', async ({ page }) => {
		await armTool(page, 'shapeRect')
		await click(page, { x: 600, y: 400 })
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['shapeRect'])
		await openToolsDialog(page, 'Page 1')
		await page.keyboard.press('Escape')
		await expect(toolsDialog(page)).toBeHidden()
		await openToolsDialog(page, 'Page 1')
		await closeToolsAndList(page)
		await undo(page)
		await expect.poll(() => readShapes(page)).toEqual([])
	})

	test('Changing a tool set marks the document', async ({ page }) => {
		await saveFile(page)
		expect(await page.title()).toBe(PAGE_CLEAR)
		await setTools(page, 'Page 1', [['common', 'participants']], false)
		await expect.poll(() => page.title()).toBe(PAGE_MODIFIED)
		await undo(page)
		await expect.poll(() => page.title()).toBe(PAGE_CLEAR)
	})

	test('Undo of a created page removes its inherited tool set', async ({ page }) => {
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await openPageList(page)
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		await undo(page)
		await expect.poll(() => pageNames(page)).toEqual(['Page 1'])
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
		await redo(page)
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		await expect(pageControl(page)).toHaveText('Page 2')
		await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
	})
})

test.describe('Existing elements stay editable whatever the tool set', () => {
	test('A Crew bar stays editable with unFIX hidden', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 200, 44)] })
		await setTools(page, 'Page 1', [['unfix', 'owner']], false)
		await expect(page.getByTestId('palette-group-crew')).toHaveCount(0)
		const at = await toScreen(page, { x: 400, y: 322 })
		await page.mouse.dblclick(at.x, at.y)
		await expect(page.getByTestId('text-editor-input')).toHaveCount(1)
		await expect.poll(() => editingId(page)).toBe('C')
		await page.keyboard.type('Payments')
		await click(page, { x: 700, y: 150 })
		await expect.poll(async () => (await readShape(page, 'C')).text ?? '').toContain('Payments')
	})

	test('A rectangle of a hidden family is duplicated', async ({ page }) => {
		await seed(page, {
			shapes: [rect('R', 300, 300)],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await click(page, { x: 380, y: 350 })
		expect(await selectedIds(page)).toEqual(['R'])
		await page.keyboard.press(`${await modifier(page)}+d`)
		await expect
			.poll(async () => (await readShapes(page)).filter((s) => s.kind === 'shapeRect').length)
			.toBe(2)
	})
})

test.describe('The laser pointer and the Hand tool do not follow the tool set', () => {
	test('The laser pointer stays with every family hidden', async ({ page }) => {
		await setTools(
			page,
			'Page 1',
			TOOL_FAMILIES.map((family) => [family, 'owner']),
			false,
		)
		await expect(page.getByTestId('palette')).toHaveCount(0)
		const laserTile = page.getByTestId('laser-tile')
		await laserTile.click()
		await expect(laserTile).toHaveAttribute('aria-pressed', 'true')
		for (const p of [
			{ x: 300, y: 300 },
			{ x: 400, y: 320 },
			{ x: 500, y: 340 },
		]) {
			const s = await toScreen(page, p)
			await page.mouse.move(s.x, s.y)
		}
		await expect
			.poll(() => page.evaluate(() => window.__e2e?.laser().trailPoints ?? 0))
			.toBeGreaterThan(0)
	})
})

test.describe('The Presentation button follows the Presentation family', () => {
	test('An existing presentation still plays with Presentation hidden', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: { nonOverlap: true, guides: false, transition: 'cut' },
			shapes: [
				frame({ id: 'A', x: 0, y: 0, name: 'A' }),
				frame({ id: 'B', x: 2000, y: 0, name: 'B' }),
			],
		} as Document)
		await setTools(page, 'Page 1', [['presentation', 'owner']], false)
		await expect(page.getByTestId('palette-frame')).toHaveCount(0)
		await page.getByTestId('board').focus()
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		await expectShown(page, 'B')
	})

	test('A frame stays selectable with Presentation hidden', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'A', x: 0, y: 0, name: 'A' })] })
		await setTools(page, 'Page 1', [['presentation', 'owner']], false)
		await expect(page.getByTestId('palette-frame')).toHaveCount(0)
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 3, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
	})
})

test.describe('The Presentation button follows the Presentation family', () => {
	test('Hiding Presentation hides the Presentation button', async ({ page }) => {
		await expect(presentationButton(page)).toBeVisible()
		await seed(page, withHiddenTools(pagesNamed(['Page 1']), 0, { owner: ['presentation'] }))
		await expect(page.getByTestId('palette-frame')).toHaveCount(0)
		await expect(presentationButton(page)).toHaveCount(0)
	})

	test('Hiding Presentation closes the open panel', async ({ page }) => {
		await presentationButton(page).click()
		await expect(presentationPanel(page)).toBeVisible()
		await openToolsDialog(page, 'Page 1')
		await toolSwitch(page, 'presentation', 'owner').click()
		await expect(toolSwitch(page, 'presentation', 'owner')).toHaveAttribute('aria-checked', 'false')
		await closeToolsDialog(page)
		await expect(presentationPanel(page)).toBeHidden()
		await expect(presentationButton(page)).toHaveCount(0)
	})
})
