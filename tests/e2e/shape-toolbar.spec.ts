import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	base,
	buildTtufx,
	click,
	drag,
	editingId,
	fontFamilyOf,
	fontSizeOf,
	make,
	makeTurf,
	moveTo,
	openEditor,
	openFile,
	outlineOf,
	part,
	press,
	pressEscape,
	pressedTurfTypes,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	redo,
	release,
	saveFile,
	screenBox,
	seed,
	selectedIds,
	textColorOf,
	textPoint,
	toScreen,
	turf,
	turfTypeButtons,
	undo,
} from './helpers'
import { docColor, setDocumentColors } from './helpers/document-colors'

const HERE = { x: 640, y: 360 }

/** The fifteen swatches, in the order of the spec `shape-toolbar`: three neutrals, then the hues. */
const SWATCHES = [
	'000000',
	'6b6b6b',
	'ffffff',
	'bf3a39',
	'a85104',
	'896301',
	'6a6d00',
	'227901',
	'057957',
	'087679',
	'0470a5',
	'334fb8',
	'6c3faf',
	'a243a1',
	'b63a79',
] as const

const toolbar = (page: Page) => page.getByTestId('shape-toolbar')
const palette = (page: Page) => page.getByTestId('color-palette')
const trigger = (page: Page) => page.getByTestId('shape-icon-color')
const button = (page: Page, hex: string) => page.getByTestId(`color-${hex}`)

const fontMenu = (page: Page) => page.getByTestId('font-palette')

/** The box of the shape toolbar in client pixels. */
async function toolbarBox(page: Page) {
	const box = await toolbar(page).boundingBox()
	if (!box) throw new Error('the shape toolbar is not shown')
	return box
}

/** True when the toolbar is above the shape, centered on it, with a 12-pixel gap. */
async function expectAbove(page: Page, id: string): Promise<void> {
	const anchor = await screenBox(page, id)
	const box = await toolbarBox(page)
	expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
	expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
}

/** Selects a free shape by a press on a point of its surface. */
async function select(page: Page, id: string, at?: { x: number; y: number }): Promise<void> {
	const s = await readShape(page, id)
	await click(page, at ?? { x: s.x + s.w / 2, y: s.y + s.h / 2 })
	expect(await selectedIds(page)).toEqual([id])
}

async function openPalette(page: Page): Promise<void> {
	await trigger(page).click()
	await expect(palette(page)).toBeVisible()
}

/** The test ids of the swatches shown as pressed. */
async function pressedSwatches(page: Page): Promise<(string | null)[]> {
	return palette(page)
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Selecting one Crew, Forum or Turf shows its toolbar', () => {
	test('The shape toolbar appears on selection', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
		})
		await select(page, 'C', { x: 400, y: 320 })
		await expect(toolbar(page)).toBeVisible()
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			'shape-icon-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'lock-button',
		])
		await expectAbove(page, 'C')
	})

	test('The toolbar is shown for a Crew, a Forum and a Turf', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'F', kind: 'forumRegional', x: 200, y: 100, w: 143, h: 226 },
				{ id: 'C', kind: 'crewCapability', x: 600, y: 100, w: 136, h: 128 },
				{ id: 'T', kind: 'turfTeamOfTeams', x: 900, y: 100, w: 280, h: 112 },
			],
		})
		for (const id of ['F', 'C', 'T']) {
			await select(page, id)
			await expect(toolbar(page), id).toBeVisible()
		}
	})

	test('The Turf toolbar starts with its four type buttons', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'T', kind: 'turfTeamOfTeams', x: 300, y: 200, w: 393, h: 112 }],
		})
		await select(page, 'T')
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			'turf-kind-turfTeamOfTeams',
			'turf-kind-turfHouse',
			'turf-kind-turfProductArea',
			'turf-kind-turfBusinessUnit',
			'shape-icon-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'lock-button',
		])
		await expectAbove(page, 'T')
	})

	test('The shape toolbar goes under the shape when there is no room', async ({ page }) => {
		// On the top edge of the board, clear of the two groups of the bar that overlay it.
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 400, y: 0, w: 300, h: 44 }],
		})
		await select(page, 'C')
		const anchor = await screenBox(page, 'C')
		const box = await toolbarBox(page)
		expect(Math.abs(box.y - (anchor.y + anchor.h + 12))).toBeLessThanOrEqual(1)
	})

	test('The toolbar stays inside the board', async ({ page }) => {
		const board = await page.getByTestId('board-area').boundingBox()
		await seed(page, { shapes: [turf('T', 1000, 300, 300, 112)] })
		await select(page, 'T', { x: 1100, y: 350 })
		const box = await toolbarBox(page)
		if (!board) throw new Error('the board is not drawn')
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
	})

	test('The toolbar leaves the top handles reachable', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewCapability', x: 300, y: 200, w: 136, h: 128 }],
		})
		await select(page, 'C')
		const anchor = await screenBox(page, 'C')
		const box = await toolbarBox(page)
		expect(anchor.y - (box.y + box.height)).toBeGreaterThanOrEqual(12 - 1)
		// Four screen pixels above the middle of the top edge: the top handle, not the toolbar.
		const at = await toScreen(page, { x: 300 + 68, y: 200 })
		await page.mouse.move(at.x, at.y - 4)
		await page.mouse.down()
		await page.mouse.move(at.x, at.y - 40, { steps: 8 })
		await page.mouse.up()
		expect((await readShape(page, 'C')).h).toBeGreaterThan(128)
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('The toolbar has no visible text', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
		})
		await select(page, 'C')
		// The three sub-menus, the three buttons of the text size control (change text-size) and the
		// lock button (change shape-lock).
		const buttons = toolbar(page).locator('button')
		await expect(buttons).toHaveCount(7)
		for (let i = 0; i < (await buttons.count()); i++) {
			const one = buttons.nth(i)
			const label = (await one.getAttribute('aria-label'))?.trim()
			expect(label).not.toBe('')
			expect(((await one.innerText()) ?? '').trim()).toBe('')
			await one.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label ?? '')
			await page.mouse.move(0, 0)
		}
	})

	test('The toolbar is not shown for a Base', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(toolbar(page)).toHaveCount(0)
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
	})

	test('The toolbar is not shown for a kind without a pictogram', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'P', kind: 'postIt', x: 200, y: 100, w: 200, h: 200 },
				{ id: 'T', kind: 'text', x: 500, y: 100, w: 200, h: 20.8 },
				{ id: 'V', kind: 'avatar', x: 900, y: 100, w: 40, h: 40 },
			],
		})
		const at = { P: { x: 300, y: 200 }, T: { x: 560, y: 110 }, V: { x: 920, y: 120 } }
		for (const id of ['P', 'T', 'V'] as const) {
			await select(page, id, at[id])
			await expect(toolbar(page), id).toHaveCount(0)
		}
	})

	test('The toolbar is not shown for two shapes', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 },
				turf('T', 300, 400, 300, 112),
			],
		})
		await select(page, 'C')
		await click(page, { x: 400, y: 450 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['C', 'T'])
		await expect(toolbar(page)).toHaveCount(0)
	})

	test('The toolbar is not shown with no selection', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await click(page, { x: 700, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		await expect(toolbar(page)).toHaveCount(0)
	})

	test('The toolbar hides while the shape is dragged and follows it after the drop', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await press(page, { x: 450, y: 220 })
		await moveTo(page, { x: 500, y: 320 })
		await expect(toolbar(page)).toHaveCount(0)
		await release(page)
		await expect(toolbar(page)).toBeVisible()
		await expectAbove(page, 'C')
	})

	test('The toolbar hides while the shape is resized and follows the new top edge', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewCapability', x: 300, y: 200, w: 136, h: 128 }],
		})
		await select(page, 'C')
		await press(page, { x: 436, y: 328 })
		await moveTo(page, { x: 486, y: 378 })
		await expect(toolbar(page)).toHaveCount(0)
		await release(page)
		await expect(toolbar(page)).toBeVisible()
		await expectAbove(page, 'C')
	})

	test('The toolbar hides while the label is open', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'F', kind: 'forumRegional', x: 300, y: 200, w: 143, h: 226 }],
		})
		await select(page, 'F')
		const at = await toScreen(page, { x: 371, y: 240 })
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('F')
		await expect(toolbar(page)).toHaveCount(0)
		await pressEscape(page)
		await expect.poll(() => editingId(page)).toBeNull()
		await expect(toolbar(page)).toBeVisible()
	})

	test('The toolbar follows the camera', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 300, 112)] })
		await select(page, 'T')
		const before = await toolbarBox(page)
		await page.mouse.move(before.x + 4, before.y + 4)
		await page.mouse.wheel(120, 60)
		await expectAbove(page, 'T')
	})

	test('A press on the toolbar keeps the selection', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await trigger(page).click()
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(toolbar(page)).toBeVisible()
	})

	test('The toolbar works with the keyboard', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await page.keyboard.press('Tab')
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'shape-icon-color') break
			await page.keyboard.press('Tab')
		}
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe('shape-icon-color')
		await page.keyboard.press('Enter')
		await expect(palette(page)).toBeVisible()
	})
})

// ------------------------------------ the four Turf types (palette-reorg)

/** Seeds a document with one shape of a kind and selects it by a press on its surface. */
async function selectSeeded(page: Page, kind: string, id = 'T'): Promise<void> {
	await seed(page, { shapes: [{ id, kind, x: 300, y: 200, w: 393, h: 112 }] })
	const s = await readShape(page, id)
	await click(page, { x: s.x + s.w - 43, y: s.y + 8 })
	expect(await selectedIds(page)).toEqual([id])
}

test.describe('The Turf toolbar holds the four Turf types', () => {
	/** Selects the shape `id` by a press on its band, away from its members and its handles. */
	async function selectBand(page: Page, id: string): Promise<void> {
		const s = await readShape(page, id)
		// The bar of the shape selected before (one button wider since lock-button-placement) may
		// cover the band: a click on the empty board below the shape clears it first.
		await click(page, { x: s.x + s.w + 100, y: s.y + s.h + 100 })
		await click(page, { x: s.x + s.w - 43, y: s.y + 8 })
		expect(await selectedIds(page)).toEqual([id])
	}

	/** Writes `text` as the label of the only selected shape. */
	async function label(page: Page, text: string): Promise<void> {
		await page.keyboard.press('Enter')
		await expect.poll(() => editingId(page)).not.toBeNull()
		await page.keyboard.type(text)
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
	}

	test('The four Turf type buttons are in order', async ({ page }) => {
		await selectSeeded(page, 'turfTeamOfTeams')
		const names = await turfTypeButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('aria-label')),
		)
		expect(names).toEqual([
			'Team of Teams Turf',
			'House Turf',
			'Product Area Turf',
			'Business Unit Turf',
		])
	})

	test('Pressing another Turf type changes the kind in place', async ({ page }) => {
		const id = await makeTurf(page, 'turfTeamOfTeams', HERE)
		await label(page, 'Sales')
		const before = await readShape(page, id)
		await page.getByTestId('turf-kind-turfHouse').click()
		const after = await readShape(page, id)
		expect(after.kind).toBe('turfHouse')
		expect(after.id).toBe(before.id)
		expect([after.x, after.y, after.w, after.h]).toEqual([before.x, before.y, before.w, before.h])
		// A centered kind stores its default alignment with the text, as every label does.
		expect(after.text).toContain('Sales')
		expect(await selectedIds(page)).toEqual([id])
	})

	test('The current Turf type is marked', async ({ page }) => {
		await selectSeeded(page, 'turfProductArea')
		expect(await pressedTurfTypes(page)).toEqual(['turfProductArea'])
	})

	test('Pressing the current Turf type adds no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		// A Business Unit Turf takes two gestures: the tile, then the type button.
		const id = await makeTurf(page, 'turfBusinessUnit', HERE)
		await page.getByTestId('turf-kind-turfBusinessUnit').click()
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		await undo(page)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		expect(id).toBeTruthy()
	})

	test('A Turf type change keeps the members and the descendants', async ({ page }) => {
		const turfId = await makeTurf(page, 'turfHouse', HERE)
		const crewId = await make(page, 'crewBar', HERE)
		const avatarId = await make(page, 'avatar', { x: HERE.x - 40, y: HERE.y })
		expect((await readShape(page, crewId)).parent).toBe(turfId)
		expect((await readShape(page, avatarId)).parent).toBe(crewId)
		await selectBand(page, turfId)
		await page.getByTestId('turf-kind-turfProductArea').click()
		expect((await readShape(page, turfId)).kind).toBe('turfProductArea')
		expect((await readShape(page, crewId)).parent).toBe(turfId)
		expect((await readShape(page, avatarId)).parent).toBe(crewId)
		const before = await readShape(page, crewId)
		const avatarBefore = await readShape(page, avatarId)
		const turf = await readShape(page, turfId)
		await drag(
			page,
			{ x: turf.x + turf.w / 2, y: turf.y + 12 },
			{ x: turf.x + turf.w / 2 + 40, y: turf.y + 42 },
		)
		expect(await readShape(page, crewId)).toMatchObject({
			x: before.x + 40,
			y: before.y + 30,
		})
		expect(await readShape(page, avatarId)).toMatchObject({
			x: avatarBefore.x + 40,
			y: avatarBefore.y + 30,
		})
	})

	test('A Turf type change keeps the label, the style and the text box', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'T',
					kind: 'turfTeamOfTeams',
					x: 300,
					y: 200,
					w: 393,
					h: 112,
					text: 'Field',
					iconFill: '#6c3faf',
					font: 'caveat',
					textBox: { x: 0.1, y: 0.1, w: 0.5, h: 0.4 },
				},
			],
		})
		await selectBand(page, 'T')
		await page.getByTestId('turf-kind-turfHouse').click()
		const after = await readShape(page, 'T')
		expect(after.kind).toBe('turfHouse')
		expect(after.text).toBe('Field')
		expect(after.iconFill).toBe('#6c3faf')
		expect(after.font).toBe('caveat')
		expect(after.textBox).toEqual({ x: 0.1, y: 0.1, w: 0.5, h: 0.4 })
		// Drawn with them: the label in Caveat, on the Violet disc, in the House texture.
		expect(firstFamily(await fontFamilyOf(page, 'T'))).toBe('Caveat')
		await expect(part(page, 'T', 'icon-disc')).toHaveAttribute('fill', '#6c3faf')
		await expect(part(page, 'T', 'icon')).toHaveAttribute('data-icon', 'turf-house')
		await expect(page.getByTestId('text-T')).toHaveText('Field')
	})

	test('A Turf type change keeps the place in the paint order', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'baseStronglyAligned', x: 100, y: 100, w: 500, h: 400 },
				{ id: 'T', kind: 'turfTeamOfTeams', parent: 'A', x: 150, y: 200, w: 393, h: 112 },
				{ id: 'C', kind: 'crewBar', parent: 'T', x: 160, y: 210, w: 200, h: 44 },
				{ id: 'P', kind: 'postIt', x: 800, y: 100, w: 120, h: 120 },
			],
		})
		await selectBand(page, 'T')
		const order = (await readShapes(page)).map((s) => s.id)
		await page.getByTestId('turf-kind-turfBusinessUnit').click()
		expect((await readShapes(page)).map((s) => s.id)).toEqual(order)
		const drawn = await page
			.locator('[data-shape-id]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-shape-id')))
		expect(drawn).toEqual(order)
	})

	test('The Turf toolbar follows the type', async ({ page }) => {
		await selectSeeded(page, 'turfTeamOfTeams')
		await page.getByTestId('turf-kind-turfBusinessUnit').click()
		expect(await pressedTurfTypes(page)).toEqual(['turfBusinessUnit'])
		await expect(part(page, 'T', 'icon')).toHaveAttribute('data-icon', 'turf-business-unit')
	})

	test('The old Turf shows no type pressed', async ({ page }) => {
		await selectSeeded(page, 'turf')
		await expect(turfTypeButtons(page)).toHaveCount(4)
		expect(await pressedTurfTypes(page)).toEqual([])
	})

	test('Choosing a type converts the old Turf', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'B', kind: 'baseStronglyAligned', x: 100, y: 100, w: 700, h: 500 },
				{ id: 'T', kind: 'turf', parent: 'B', x: 150, y: 200, w: 393, h: 112, text: 'Field' },
			],
		})
		await selectBand(page, 'T')
		const before = await readShape(page, 'T')
		await page.getByTestId('turf-kind-turfProductArea').click()
		const after = await readShape(page, 'T')
		expect(after.kind).toBe('turfProductArea')
		expect(after.id).toBe(before.id)
		expect([after.x, after.y, after.w, after.h]).toEqual([before.x, before.y, before.w, before.h])
		expect(after.text).toBe('Field')
		expect(after.parent).toBe('B')
		expect(await pressedTurfTypes(page)).toEqual(['turfProductArea'])
	})

	test('Undo gives the old Turf kind back', async ({ page }) => {
		await selectSeeded(page, 'turf')
		await page.getByTestId('turf-kind-turfHouse').click()
		expect((await readShape(page, 'T')).kind).toBe('turfHouse')
		await undo(page)
		expect((await readShape(page, 'T')).kind).toBe('turf')
		expect((await readShape(page, 'T')).id).toBe('T')
		await redo(page)
		expect((await readShape(page, 'T')).kind).toBe('turfHouse')
	})

	test('A Turf type change is one undo step', async ({ page }) => {
		const turfId = await makeTurf(page, 'turfTeamOfTeams', HERE)
		const crewId = await make(page, 'crewBar', HERE)
		await selectBand(page, turfId)
		await label(page, 'Field')
		const before = await readShape(page, turfId)
		const order = (await readShapes(page)).map((s) => s.id)
		await page.getByTestId('turf-kind-turfBusinessUnit').click()
		const changed = await readShape(page, turfId)
		expect(changed.kind).toBe('turfBusinessUnit')
		const steps = await readHistory(page)
		await undo(page)
		expect(await readHistory(page)).toEqual({ undo: steps.undo - 1, redo: steps.redo + 1 })
		const back = await readShape(page, turfId)
		expect(back).toEqual(before)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(order)
		expect((await readShape(page, crewId)).parent).toBe(turfId)
		await redo(page)
		expect(await readShape(page, turfId)).toEqual(changed)
	})

	test('A press on a type button keeps the selection', async ({ page }) => {
		await selectSeeded(page, 'turfTeamOfTeams')
		await page.getByTestId('turf-kind-turfHouse').click()
		expect(await selectedIds(page)).toEqual(['T'])
		await expect(toolbar(page)).toBeVisible()
	})

	test('The turf toolbar works with the keyboard', async ({ page }) => {
		await selectSeeded(page, 'turfTeamOfTeams')
		let focused = ''
		for (let i = 0; i < 24 && focused !== 'turf-kind-turfHouse'; i++) {
			await page.keyboard.press('Tab')
			focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')
		}
		expect(focused).toBe('turf-kind-turfHouse')
		await page.keyboard.press('Enter')
		expect((await readShape(page, 'T')).kind).toBe('turfHouse')
		expect(await pressedTurfTypes(page)).toEqual(['turfHouse'])
	})
})

/** The twelve light tones of the palette, offered only by a picker that asks for a fill. */
const LIGHT_SWATCHES = [
	'ffe2df',
	'fee3d4',
	'fbe7c4',
	'eaeec8',
	'd9f2d3',
	'ccf5e1',
	'c3f4f6',
	'd6edfe',
	'e1e9fe',
	'ece5fe',
	'fddefb',
	'fee0eb',
] as const

test.describe('The color palette holds three neutrals and twelve hues in a strong and a light tone', () => {
	test('A picker that does not ask for a fill shows no light tone', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 300, 200, 393, 112),
				{ id: 'G', kind: 'crewGovernance', x: 300, y: 450, w: 452, h: 44, text: 'Ops' },
			],
		})
		await select(page, 'T')
		await openPalette(page)
		await expect(palette(page).locator('button')).toHaveCount(15)
		for (const hex of LIGHT_SWATCHES) await expect(button(page, hex)).toHaveCount(0)
		await pressEscape(page)
		await select(page, 'G')
		await page.getByTestId('text-color').click()
		await expect(palette(page)).toBeVisible()
		await expect(palette(page).locator('button')).toHaveCount(16)
		for (const hex of LIGHT_SWATCHES) await expect(button(page, hex)).toHaveCount(0)
		// The stroke color palette of a free shape asks for no fill either (spec changed by
		// shape-style: the stroke picker shows the fifteen swatches only).
		await pressEscape(page)
		await seed(page, { shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 }] })
		await select(page, 'R')
		await page.getByTestId('shape-stroke').click()
		await expect(palette(page)).toBeVisible()
		await expect(palette(page).locator('button')).toHaveCount(15)
		for (const hex of LIGHT_SWATCHES) await expect(button(page, hex)).toHaveCount(0)
		// The line color palette of a connector asks for no fill either (spec changed by
		// connector-style).
		await pressEscape(page)
		await seed(page, {
			shapes: [
				{
					id: 'k',
					kind: 'connector',
					x: 300,
					y: 300,
					w: 200,
					h: 0,
					connector: {
						from: { x: 300, y: 300 },
						to: { x: 500, y: 300 },
						route: 'elbow',
						points: [],
					},
				},
			],
		})
		await click(page, { x: 400, y: 300 })
		await page.getByTestId('connector-stroke').click()
		await expect(palette(page)).toBeVisible()
		await expect(palette(page).locator('button')).toHaveCount(15)
		for (const hex of LIGHT_SWATCHES) await expect(button(page, hex)).toHaveCount(0)
	})

	test('The fill picker of a free shape shows the light block', async ({ page }) => {
		await seed(page, { shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 }] })
		await select(page, 'R')
		await page.getByTestId('shape-fill').click()
		await expect(palette(page)).toBeVisible()
		const ids = await palette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([...SWATCHES, ...LIGHT_SWATCHES].map((hex) => `color-${hex}`))
		// Each light swatch lies in the column of its strong tone.
		for (const [i, light] of LIGHT_SWATCHES.entries()) {
			const strong = await button(page, SWATCHES[i + 3] ?? '').boundingBox()
			const pale = await button(page, light).boundingBox()
			expect(Math.abs((pale?.x ?? 0) - (strong?.x ?? -100)), light).toBeLessThanOrEqual(1)
		}
	})
})

test.describe('The color sub-menu shows the current color and opens the fifteen swatches', () => {
	test('The button shows the current color', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
		})
		await select(page, 'C')
		await expect(trigger(page)).toHaveAttribute('data-color', '#ffffff')
		await openPalette(page)
		await button(page, '6c3faf').click()
		await expect(trigger(page)).toHaveAttribute('data-color', '#6c3faf')
		await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false')
	})

	test('The palette lists the fifteen swatches', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await expect(palette(page).locator('button')).toHaveCount(15)
	})

	test('The palette lies in five columns and three rows', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		const boxes = await palette(page)
			.locator('button')
			.evaluateAll((nodes) =>
				nodes.map((n) => {
					const r = n.getBoundingClientRect()
					return { id: n.getAttribute('data-testid'), x: Math.round(r.x), y: Math.round(r.y) }
				}),
			)
		expect(boxes.map((b) => b.id)).toEqual(SWATCHES.map((hex) => `color-${hex}`))
		const rows = [...new Set(boxes.map((b) => b.y))].sort((a, b) => a - b)
		const columns = [...new Set(boxes.map((b) => b.x))].sort((a, b) => a - b)
		expect(rows).toHaveLength(3)
		expect(columns).toHaveLength(5)
		// In the order of the table: row by row, left to right.
		boxes.forEach((b, i) => {
			expect(b.y, `${b.id} row`).toBe(rows[Math.floor(i / 5)])
			expect(b.x, `${b.id} column`).toBe(columns[i % 5])
		})
	})

	test('The current color is marked', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-ffffff'])
	})

	test('Choosing a swatch closes the palette', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await button(page, '6c3faf').click()
		await expect(palette(page)).toHaveCount(0)
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#6c3faf')
	})

	test('Escape closes the palette only', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		const steps = (await readHistory(page)).undo
		await openPalette(page)
		await pressEscape(page)
		await expect(palette(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['C'])
		expect((await readHistory(page)).undo).toBe(steps)
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
		await expect(toolbar(page)).toBeVisible()
	})

	test('A press outside closes the palette', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await click(page, { x: 900, y: 600 })
		await expect(palette(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
	})

	test('The palette stays inside the board', async ({ page }) => {
		const board = await page.getByTestId('board-area').boundingBox()
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 700, y: 650, w: 300, h: 44 }],
		})
		// Select the visible part of the Crew, left of the navigation cluster.
		await select(page, 'C', { x: 830, y: 672 })
		await openPalette(page)
		const box = await palette(page).boundingBox()
		if (!board || !box) throw new Error('the board or the palette is not drawn')
		expect(box.y).toBeGreaterThanOrEqual(board.y + 8 - 1)
		expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height - 8 + 1)
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
	})

	test('The palette scrolls in a short window', async ({ page }) => {
		// The palette opens on the side that has room for it, so a short window is not enough: it
		// must be too short for the grid on either side of the toolbar. At 240 pixels the room above
		// and below a bar in the middle is under the 112 pixels of the three rows of swatches.
		await page.setViewportSize({ width: 1280, height: 240 })
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 400, y: 140, w: 300, h: 40 }],
		})
		await select(page, 'C')
		await openPalette(page)
		const grid = palette(page)
		const size = await grid.evaluate((n) => ({
			client: n.clientHeight,
			scroll: n.scrollHeight,
			overflow: getComputedStyle(n).overflowY,
		}))
		expect(size.overflow).toBe('auto')
		expect(size.scroll).toBeGreaterThan(size.client)
		const board = await page.getByTestId('board-area').boundingBox()
		const box = await grid.boundingBox()
		if (!board || !box) throw new Error('the board or the palette is not drawn')
		expect(box.y).toBeGreaterThanOrEqual(board.y + 8 - 1)
		expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height - 8 + 1)
		// The last swatch is reached by scrolling the grid.
		await button(page, 'b63a79').scrollIntoViewIfNeeded()
		await button(page, 'b63a79').click()
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#b63a79')
	})

	test('A swatch is chosen with the keyboard', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await page.keyboard.press('Tab')
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'color-6c3faf') break
			await page.keyboard.press('Tab')
		}
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe('color-6c3faf')
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#6c3faf')
		await expect(palette(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['C'])
	})
})

test.describe('The disc color is chosen among fifteen swatches', () => {
	test('The fifteen swatches are in order', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		const ids = await palette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual(SWATCHES.map((hex) => `color-${hex}`))
	})

	test('A new shape has the white disc', async ({ page }) => {
		const id = await make(page, 'turfTeamOfTeams', HERE)
		expect((await readShape(page, id)).iconFill).toBeUndefined()
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-icon-fill', '#ffffff')
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-ffffff'])
	})

	test('Choosing a swatch colours the disc', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 393, 112)] })
		await select(page, 'T')
		await openPalette(page)
		await button(page, '6c3faf').click()
		await expect(page.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#6c3faf')
		expect((await readShape(page, 'T')).iconFill).toBe('#6c3faf')
		await expect(part(page, 'T', 'icon-disc')).toHaveAttribute('fill', '#6c3faf')
	})

	test('The chosen color is marked', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44, iconFill: '#6c3faf' }],
		})
		await select(page, 'C')
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-6c3faf'])
	})

	test('Choosing White gives the default disc', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44, iconFill: '#6c3faf' }],
		})
		await select(page, 'C')
		await openPalette(page)
		await button(page, 'ffffff').click()
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
		expect((await readShape(page, 'C')).iconFill).toBeUndefined()
	})

	test('Choosing the current color adds no step', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 393, 112)] })
		await select(page, 'T')
		await openPalette(page)
		await button(page, '6c3faf').click()
		await openPalette(page)
		await button(page, '6c3faf').click()
		await undo(page)
		await expect(page.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#ffffff')
		expect((await readShape(page, 'T')).iconFill).toBeUndefined()
	})

	test('A color outside the palette keeps no swatch pressed', async ({ page }) => {
		const doc = {
			shapes: [{ ...turf('T', 300, 200, 393, 112), iconFill: '#123456' }],
		}
		const opened = await openFile(page, buildTtufx({ document: doc }))
		await click(opened, { x: 400, y: 250 })
		expect(await selectedIds(opened)).toEqual(['T'])
		await opened.getByTestId('shape-icon-color').click()
		await expect(opened.getByTestId('color-palette')).toBeVisible()
		expect(
			await opened.getByTestId('color-palette').locator('button[aria-pressed="true"]').count(),
		).toBe(0)
		await expect(opened.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#123456')
	})

	test('A disc color of the earlier palette is kept and drawn', async ({ page }) => {
		// #7a487c is the Plum of the earlier palette: a document that holds it is never migrated.
		const doc = {
			shapes: [{ ...turf('T', 300, 200, 393, 112), iconFill: '#7a487c' }],
		}
		const opened = await openFile(page, buildTtufx({ document: doc }))
		await click(opened, { x: 400, y: 250 })
		expect(await selectedIds(opened)).toEqual(['T'])
		await opened.getByTestId('shape-icon-color').click()
		await expect(opened.getByTestId('color-palette')).toBeVisible()
		await expect(opened.getByTestId('color-palette').locator('button')).toHaveCount(15)
		expect(
			await opened.getByTestId('color-palette').locator('button[aria-pressed="true"]').count(),
		).toBe(0)
		await expect(opened.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#7a487c')
		await expect(part(opened, 'T', 'icon-disc')).toHaveAttribute('fill', '#7a487c')
		expect((await readShape(opened, 'T')).iconFill).toBe('#7a487c')
		await pressEscape(opened)
		const saved = await saveFile(opened)
		const shape = readTtufx(saved.bytes).document.shapes.find((s) => s.id === 'T')
		expect(shape?.iconFill).toBe('#7a487c')
	})

	test('The palette follows the selected shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'P', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44, iconFill: '#6c3faf' },
				{ id: 'W', kind: 'crewBar', x: 300, y: 400, w: 300, h: 44 },
			],
		})
		await select(page, 'P')
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-6c3faf'])
		await pressEscape(page)
		await select(page, 'W')
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-ffffff'])
	})
})

// ------------------------------------ the font and the text colour of the label (text-style)

function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

/** Selects a shape with a press at a client-neutral document point. */
async function selectShape(page: Page, id: string): Promise<void> {
	const s = await readShape(page, id)
	await click(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
	expect(await selectedIds(page)).toEqual([id])
}

test.describe('The shape toolbar holds the font and the text color sub-menus', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
		})
		await selectShape(page, 'C')
	})

	test('The shape toolbar holds the three sub-menus', async ({ page }) => {
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// Then the three buttons of the text size control (change text-size).
		expect(ids).toEqual([
			'shape-icon-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'lock-button',
		])
	})

	test('Choosing a font changes the label', async ({ page }) => {
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-lora').click()
		expect(firstFamily(await fontFamilyOf(page, 'C'))).toBe('Lora')
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('Choosing a text color changes the label', async ({ page }) => {
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		expect(await textColorOf(page, 'C')).toBe(rgb('6c3faf'))
	})

	test('Automatic gives the label its kind color', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'P',
					kind: 'crewPlatform',
					x: 200,
					y: 300,
					w: 452,
					h: 44,
					text: 'Ops',
					textColor: '#6c3faf',
				},
			],
		})
		await selectShape(page, 'P')
		expect(await textColorOf(page, 'P')).toBe(rgb('6c3faf'))
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-automatic').click()
		expect(await textColorOf(page, 'P')).toBe(rgb('000000'))
	})

	test('The three sub-menus are independent', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'P', kind: 'crewPlatform', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
		})
		await selectShape(page, 'P')
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		await page.getByTestId('shape-icon-color').click()
		await page.getByTestId('color-000000').click()

		await page.getByTestId('text-color').click()
		expect(await pressedSwatches(page)).toEqual(['color-6c3faf'])
		await page.keyboard.press('Escape')
		await page.getByTestId('text-font').click()
		expect(
			await fontMenu(page)
				.locator('button[aria-pressed="true"]')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid'))),
		).toEqual(['font-caveat'])
		await page.keyboard.press('Escape')
		await page.getByTestId('shape-icon-color').click()
		expect(await pressedSwatches(page)).toEqual(['color-000000'])
		expect(firstFamily(await fontFamilyOf(page, 'P'))).toBe('Caveat')
		expect(await textColorOf(page, 'P')).toBe(rgb('6c3faf'))
		expect((await readShape(page, 'P')).iconFill).toBe('#000000')
	})
})

// ------------------------------------ The reset text position button

const resetButton = (page: Page) => page.getByTestId('reset-text-box')

test.describe('The shape toolbar holds the reset text position button', () => {
	test('The reset button comes after the text color', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'P',
					kind: 'crewPlatform',
					x: 200,
					y: 300,
					w: 452,
					h: 44,
					text: 'Ops',
					textBox: { x: 0.2, y: 0.1, w: 0.5, h: 0.5 },
				},
			],
		})
		await select(page, 'P')
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The reset button follows the text color and the text size control (change text-size).
		expect(ids).toEqual([
			'shape-icon-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'reset-text-box',
			'lock-button',
		])
	})

	test('The reset button is shown only with a text box', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'T', kind: 'turf', x: 200, y: 200, w: 393, h: 112, text: 'Field' }],
		})
		await select(page, 'T')
		await expect(resetButton(page)).toHaveCount(0)
		// Move the label box: it hugs its text, so the press lands on the letters of its label.
		const at = await textPoint(page, 'T')
		await click(page, at)
		await drag(page, at, { x: at.x + 40, y: at.y })
		await expect(resetButton(page)).toBeVisible()
		expect((await readShape(page, 'T')).textBox).toBeDefined()
	})

	test('The auto box shows no reset button', async ({ page }) => {
		// A box that hugs its text is not a text box for the button: the label is not stored, so the
		// toolbar shows no reset button even while the box is selected.
		await seed(page, {
			shapes: [{ id: 'P', kind: 'crewPlatform', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
		})
		await select(page, 'P')
		await expect(resetButton(page)).toHaveCount(0)
		await click(page, await textPoint(page, 'P'))
		await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
		await expect(resetButton(page)).toHaveCount(0)
		expect((await readShape(page, 'P')).textBox).toBeUndefined()
	})

	test('The reset button changes no other field', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 200,
					y: 300,
					w: 452,
					h: 44,
					text: 'Ops',
					textBox: { x: 0.2, y: 0.1, w: 0.5, h: 0.5 },
					iconFill: '#6c3faf',
					font: 'caveat',
				},
				{ id: 'W', kind: 'crewBar', x: 200, y: 500, w: 300, h: 44 },
			],
		})
		await select(page, 'C')
		const before = await readShape(page, 'C')
		const order = await page.evaluate(
			() => window.__e2e?.readDocument().shapes.map((s) => s.id) ?? [],
		)
		await resetButton(page).click()
		const after = await readShape(page, 'C')
		expect(after.textBox).toBeUndefined()
		expect(after.kind).toBe(before.kind)
		expect(after.iconFill).toBe(before.iconFill)
		expect(after.font).toBe(before.font)
		expect(after.text).toBe(before.text)
		expect(after.x).toBe(before.x)
		expect(after.y).toBe(before.y)
		expect(after.w).toBe(before.w)
		expect(after.h).toBe(before.h)
		expect(
			await page.evaluate(() => window.__e2e?.readDocument().shapes.map((s) => s.id) ?? []),
		).toEqual(order)
		expect(await selectedIds(page)).toEqual(['C'])
	})
})

// ------------------------------------ every sub-menu opens in a secondary palette (sub-palettes)

test.describe('Every sub-menu of a toolbar opens in a secondary palette', () => {
	const fontPalette = (page: Page) => page.getByTestId('font-palette')
	const fontTrigger = (page: Page) => page.getByTestId('text-font')
	const colorTrigger = (page: Page) => page.getByTestId('text-color')

	/** The box of the palette that has the test id, in client pixels. */
	async function paletteBox(page: Page, testId: string) {
		const box = await page.getByTestId(testId).boundingBox()
		if (!box) throw new Error(`the ${testId} is not drawn`)
		return box
	}

	async function boardBox(page: Page) {
		const box = await page.getByTestId('board-area').boundingBox()
		if (!box) throw new Error('the board is not drawn')
		return box
	}

	/** The ids of the palettes drawn on the page. */
	async function openPalettes(page: Page): Promise<string[]> {
		return page
			.locator(
				'[data-testid="color-palette"], [data-testid="font-palette"], [data-testid="base-fill-palette"], [data-testid="avatar-face-palette"]',
			)
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
	}

	test('The sub-menus of the shape style bar open in a secondary palette', async ({ page }) => {
		await seed(page, { shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 }] })
		await select(page, 'R')
		const bar = page.getByTestId('shape-style-toolbar')
		await expect(bar).toBeVisible()
		const all = () =>
			page
				.locator(
					'[data-testid="color-palette"], [data-testid="thickness-palette"], [data-testid="dash-palette"]',
				)
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
		for (const [button, expected] of [
			['shape-stroke', 'color-palette'],
			['shape-fill', 'color-palette'],
			['shape-thickness', 'thickness-palette'],
			['shape-dash', 'dash-palette'],
		] as const) {
			await page.getByTestId(button).click()
			await expect(page.getByTestId(expected)).toBeVisible()
			expect(await all()).toEqual([expected])
			await expect(page.getByTestId(button)).toHaveAttribute('aria-expanded', 'true')
			const barBox = await bar.boundingBox()
			const box = await paletteBox(page, expected)
			expect(Math.abs(box.y + box.height - ((barBox?.y ?? 0) - 8))).toBeLessThanOrEqual(1)
		}
	})

	test('The sub-menus of the connector style bar open in a secondary palette', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'k',
					kind: 'connector',
					x: 300,
					y: 400,
					w: 200,
					h: 0,
					connector: {
						from: { x: 300, y: 400 },
						to: { x: 500, y: 400 },
						route: 'elbow',
						points: [],
					},
				},
			],
		})
		await click(page, { x: 400, y: 400 })
		const bar = page.getByTestId('connector-style-toolbar')
		await expect(bar).toBeVisible()
		const all = () =>
			page
				.locator(
					'[data-testid="color-palette"], [data-testid="dash-palette"], [data-testid="head-palette"], [data-testid="route-palette"]',
				)
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
		for (const [button, expected] of [
			['connector-stroke', 'color-palette'],
			['connector-dash', 'dash-palette'],
			['connector-start-head', 'head-palette'],
			['connector-end-head', 'head-palette'],
			['connector-route', 'route-palette'],
		] as const) {
			await page.getByTestId(button).click()
			await expect(page.getByTestId(expected)).toBeVisible()
			expect(await all()).toEqual([expected])
			await expect(page.getByTestId(button)).toHaveAttribute('aria-expanded', 'true')
			const barBox = await bar.boundingBox()
			const box = await paletteBox(page, expected)
			expect(Math.abs(box.y + box.height - ((barBox?.y ?? 0) - 8))).toBeLessThanOrEqual(1)
		}
	})

	test('A sub-menu palette opens above its toolbar', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
		})
		await select(page, 'C', { x: 400, y: 320 })
		await openPalette(page)
		const bar = await toolbarBox(page)
		const box = await paletteBox(page, 'color-palette')
		expect(Math.abs(box.y + box.height - (bar.y - 8))).toBeLessThanOrEqual(1)
		const board = await boardBox(page)
		expect(box.y).toBeGreaterThanOrEqual(board.y + 8 - 1)
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
	})

	test('A sub-menu palette goes below the toolbar when there is no room above', async ({
		page,
	}) => {
		// The bar lies 40 screen pixels under the top edge of the board: its toolbar goes below it,
		// and the room above the toolbar is smaller than the font palette.
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 700, y: 40, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await fontTrigger(page).click()
		await expect(fontPalette(page)).toBeVisible()
		const bar = await toolbarBox(page)
		const box = await paletteBox(page, 'font-palette')
		expect(Math.abs(box.y - (bar.y + bar.height + 8))).toBeLessThanOrEqual(1)
		const board = await boardBox(page)
		expect(box.y).toBeGreaterThanOrEqual(board.y + 8 - 1)
		expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height - 8 + 1)
	})

	test('A sub-menu palette stays inside the board', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 1000, 300, 300, 112)] })
		await select(page, 'T', { x: 1100, y: 350 })
		await openPalette(page)
		const box = await paletteBox(page, 'color-palette')
		const board = await boardBox(page)
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
		expect(box.y).toBeGreaterThanOrEqual(board.y + 8 - 1)
		expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height - 8 + 1)
		await expect(toolbar(page)).toBeVisible()
	})

	test('The toolbar keeps its size when a sub-menu palette opens', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
		})
		await select(page, 'C', { x: 400, y: 320 })
		const before = await toolbarBox(page)
		await trigger(page).click()
		await expect(palette(page)).toBeVisible()
		expect(await toolbarBox(page)).toEqual(before)
	})

	test('The button that opened a sub-menu palette stays marked', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await colorTrigger(page).click()
		await expect(palette(page)).toBeVisible()
		await expect(colorTrigger(page)).toHaveAttribute('aria-expanded', 'true')
		await pressEscape(page)
		await expect(palette(page)).toHaveCount(0)
		await expect(colorTrigger(page)).toHaveAttribute('aria-expanded', 'false')
	})

	test('A choice closes the sub-menu palette and is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await button(page, '6c3faf').click()
		await expect(palette(page)).toHaveCount(0)
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#6c3faf')
		await undo(page)
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
		await redo(page)
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#6c3faf')
	})

	test('Escape closes the sub-menu palette and returns the focus', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		const steps = (await readHistory(page)).undo
		await openPalette(page)
		await pressEscape(page)
		await expect(palette(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['C'])
		expect((await readHistory(page)).undo).toBe(steps)
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
		await expect(trigger(page)).toBeFocused()
	})

	test('A press outside the sub-menu palette closes it', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await click(page, { x: 900, y: 600 })
		await expect(palette(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
	})

	test('A press on the sub-menu palette keeps the selection', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		const before = await readShape(page, 'C')
		await openPalette(page)
		const box = await paletteBox(page, 'color-palette')
		// The padding of the palette, away from its swatches.
		await page.mouse.move(box.x + 2, box.y + 2)
		await page.mouse.down()
		await page.mouse.move(box.x + 42, box.y + 42, { steps: 8 })
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(palette(page)).toBeVisible()
		expect(await readShape(page, 'C')).toEqual(before)
	})

	test('Opening a second sub-menu palette closes the first', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await colorTrigger(page).click()
		await expect(palette(page)).toBeVisible()
		await fontTrigger(page).click()
		await expect(palette(page)).toHaveCount(0)
		await expect(fontPalette(page)).toBeVisible()
		expect(await openPalettes(page)).toEqual(['font-palette'])
	})

	test('A sub-menu entry is chosen with the keyboard', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'color-6c3faf') break
			await page.keyboard.press('Tab')
		}
		await expect(button(page, '6c3faf')).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#6c3faf')
		await expect(palette(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('A change of the selection closes the sub-menu palette', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'P', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 },
				{ id: 'W', kind: 'crewBar', x: 300, y: 400, w: 300, h: 44 },
			],
		})
		await select(page, 'P')
		await openPalette(page)
		await select(page, 'W')
		expect(await openPalettes(page)).toEqual([])
	})

	test('A gesture closes the sub-menu palette', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await press(page, { x: 450, y: 220 })
		await moveTo(page, { x: 500, y: 320 })
		await expect(palette(page)).toHaveCount(0)
		await release(page)
		await expect(palette(page)).toHaveCount(0)
	})

	test('The sub-menu palette follows the toolbar when the camera pans', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 300, 112)] })
		await select(page, 'T')
		await openPalette(page)
		const bar = await toolbarBox(page)
		await page.mouse.move(bar.x + 4, bar.y + 4)
		await page.mouse.wheel(120, 60)
		await expectAbove(page, 'T')
		const moved = await paletteBox(page, 'color-palette')
		const after = await toolbarBox(page)
		expect(Math.abs(moved.y + moved.height - (after.y - 8))).toBeLessThanOrEqual(1)
		await expect(palette(page)).toBeVisible()
	})
})

/** The test ids of the buttons of the open palette, in order. */
async function paletteIds(page: Page): Promise<string[]> {
	return palette(page)
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
}

/** Asserts that the open palette shows `doc-color-1` after the `swatches` colour swatches. */
async function expectRowAfter(page: Page, swatches: number): Promise<void> {
	await expect(palette(page)).toBeVisible()
	const ids = await paletteIds(page)
	const at = ids.indexOf('doc-color-1')
	expect(at, ids.join(',')).toBeGreaterThan(-1)
	expect(ids.slice(0, at).filter((id) => /^color-[0-9a-f]{6}$/.test(id))).toHaveLength(swatches)
}

const ONE_SLOT = [{ slot: 1, hex: '#0a7f5c', name: 'Brand' }]

test.describe('Every color picker of the shared palette shows the document colors', () => {
	test('A new document shows no Document colors row', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await select(page, 'C')
		await openPalette(page)
		await expect(palette(page).getByRole('group', { name: 'Document colors' })).toHaveCount(0)
		await expect(palette(page).locator('[data-testid^="doc-color-"]')).toHaveCount(0)
		await page.getByTestId('text-color').click()
		await expect(palette(page)).toBeVisible()
		await expect(palette(page).getByRole('group', { name: 'Document colors' })).toHaveCount(0)
		await expect(palette(page).locator('[data-testid^="doc-color-"]')).toHaveCount(0)
	})

	test('Two filled slots show two swatches in slot order', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await setDocumentColors(page, [
			{ slot: 4, hex: '#c0392b' },
			{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
		])
		await select(page, 'C')
		await openPalette(page)
		const row = palette(page).getByRole('group', { name: 'Document colors' })
		await expect(row).toBeVisible()
		expect(
			await row
				.locator('button')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid'))),
		).toEqual(['doc-color-1', 'doc-color-4'])
		await expect(docColor(page, 1)).toHaveAccessibleName('Brand')
		await expect(docColor(page, 4)).toHaveAccessibleName('#c0392b')
		await expect(docColor(page, 1).locator('[data-part="color-disc"]')).toHaveAttribute(
			'data-color',
			'#0a7f5c',
		)
		await expect(docColor(page, 4).locator('[data-part="color-disc"]')).toHaveAttribute(
			'data-color',
			'#c0392b',
		)
		await expectRowAfter(page, 15)
		await docColor(page, 4).hover()
		await expect(page.getByRole('tooltip')).toHaveText('#c0392b')
	})

	test('The row is in every picker of the shared palette', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 393, 112),
				{ id: 'P', kind: 'postIt', x: 600, y: 100, w: 160, h: 160, text: 'Plan' },
				{ id: 'R', kind: 'shapeRect', x: 100, y: 400, w: 160, h: 100 },
				{
					id: 'L',
					kind: 'connector',
					x: 500,
					y: 450,
					w: 300,
					h: 0,
					connector: {
						from: { x: 500, y: 450 },
						to: { x: 800, y: 450 },
						route: 'elbow',
						points: [],
					},
				},
			],
			documentColors: ONE_SLOT,
		})
		await select(page, 'T', { x: 300, y: 150 })
		await openPalette(page)
		await expectRowAfter(page, 15)
		await pressEscape(page)
		await select(page, 'P')
		await page.getByTestId('text-color').click()
		await expectRowAfter(page, 15)
		await pressEscape(page)
		await select(page, 'R')
		await page.getByTestId('shape-stroke').click()
		await expectRowAfter(page, 15)
		await pressEscape(page)
		await page.getByTestId('shape-fill').click()
		await expectRowAfter(page, 27)
		await pressEscape(page)
		await click(page, { x: 650, y: 450 })
		expect(await selectedIds(page)).toEqual(['L'])
		await page.getByTestId('connector-stroke').click()
		await expectRowAfter(page, 15)
	})

	test('The Post-it colors and the Base fills show no document colors', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'P', kind: 'postIt', x: 600, y: 100, w: 160, h: 160 }, base('B', 100, 300)],
			documentColors: ONE_SLOT,
		})
		await select(page, 'P')
		await page.getByTestId('post-it-color').click()
		await expect(page.getByTestId('post-it-color-palette')).toBeVisible()
		await expect(
			page.getByTestId('post-it-color-palette').locator('[data-testid^="doc-color-"]'),
		).toHaveCount(0)
		await pressEscape(page)
		await select(page, 'B', outlineOf(await readShape(page, 'B')))
		await page.getByTestId('base-fill').click()
		await expect(page.getByTestId('base-fill-palette')).toBeVisible()
		await expect(
			page.getByTestId('base-fill-palette').locator('[data-testid^="doc-color-"]'),
		).toHaveCount(0)
	})

	test('A document color swatch is chosen with the keyboard', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
			documentColors: ONE_SLOT,
		})
		await select(page, 'C')
		await openPalette(page)
		for (let i = 0; i < 30; i++) {
			const id = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
			if (id === 'doc-color-1') break
			await page.keyboard.press('Tab')
		}
		await expect(docColor(page, 1)).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#0a7f5c')
		await expect(palette(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['C'])
	})
})

test.describe('A document color picked for an element follows its slot', () => {
	const SKY = [{ slot: 2, hex: '#336699' }]
	const disc = (page: Page, id: string) => page.getByTestId(`shape-${id}`)

	test('Choosing a document color colors the disc', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 393, 112)], documentColors: SKY })
		await select(page, 'T')
		await openPalette(page)
		await docColor(page, 2).click()
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#336699')
		await expect(part(page, 'T', 'icon-disc')).toHaveAttribute('fill', '#336699')
		expect(await readShape(page, 'T')).toMatchObject({
			iconFill: '#336699',
			colorRefs: { iconFill: 2 },
		})
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['doc-color-2'])
	})

	test('Choosing a document color for the disc is one undo step', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 393, 112)], documentColors: SKY })
		await select(page, 'T')
		await openPalette(page)
		await docColor(page, 2).click()
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#336699')
		await undo(page)
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#ffffff')
		const undone = await readShape(page, 'T')
		expect(undone).not.toHaveProperty('iconFill')
		expect(undone).not.toHaveProperty('colorRefs')
		await redo(page)
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#336699')
		expect(await readShape(page, 'T')).toMatchObject({ colorRefs: { iconFill: 2 } })
	})

	test('Picking a palette color drops the reference', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...turf('T', 300, 200, 393, 112), iconFill: '#336699', colorRefs: { iconFill: 2 } },
			],
			documentColors: SKY,
		})
		await select(page, 'T')
		await openPalette(page)
		await button(page, '6c3faf').click()
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#6c3faf')
		expect(await readShape(page, 'T')).not.toHaveProperty('colorRefs')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#6c3faf')
		expect(await readShape(page, 'T')).not.toHaveProperty('colorRefs')
	})

	test('A matching hex without a reference presses no document swatch', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 300, 200, 393, 112)],
			documentColors: [{ slot: 2, hex: '#6c3faf' }],
		})
		await select(page, 'T')
		await openPalette(page)
		await button(page, '6c3faf').click()
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-6c3faf'])
	})

	test('Choosing the referenced slot again adds no step', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 393, 112)], documentColors: SKY })
		await select(page, 'T')
		await openPalette(page)
		await docColor(page, 2).click()
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#336699')
		const steps = (await readHistory(page)).undo
		await openPalette(page)
		await docColor(page, 2).click()
		expect((await readHistory(page)).undo).toBe(steps)
		await undo(page)
		await expect(disc(page, 'T')).toHaveAttribute('data-icon-fill', '#ffffff')
	})

	test('A document color that equals the default is kept', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
			documentColors: [{ slot: 1, hex: '#ffffff' }],
		})
		await select(page, 'C')
		await openPalette(page)
		await docColor(page, 1).click()
		expect(await readShape(page, 'C')).toMatchObject({
			iconFill: '#ffffff',
			colorRefs: { iconFill: 1 },
		})
		const opened = await openFile(page, (await saveFile(page)).bytes)
		await expect(disc(opened, 'C')).toHaveAttribute('data-icon-fill', '#ffffff')
		expect(await readShape(opened, 'C')).toMatchObject({
			iconFill: '#ffffff',
			colorRefs: { iconFill: 1 },
		})
		await select(opened, 'C')
		await openPalette(opened)
		expect(await pressedSwatches(opened)).toEqual(['doc-color-1'])
	})
})

test.describe('The shape toolbar holds the text size control', () => {
	test('The shape toolbar holds the size control after the text color', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
		})
		await selectShape(page, 'C')
		const ids = await toolbar(page).evaluate((el) =>
			Array.from(el.querySelectorAll('[data-testid]'))
				.map((n) => n.getAttribute('data-testid'))
				.filter((id) =>
					['shape-icon-color', 'text-font', 'text-color', 'text-size'].includes(id ?? ''),
				),
		)
		expect(ids).toEqual(['shape-icon-color', 'text-font', 'text-color', 'text-size'])
	})

	test('The placeholder of a Crew shows its fitted size', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
		})
		await selectShape(page, 'C')
		const field = toolbar(page).getByTestId('text-size-input')
		await expect(field).toHaveValue('')
		await expect(field).toHaveAttribute('placeholder', '14')
	})

	test('Choosing a size keeps the other choices of a Turf', async ({ page }) => {
		const t = {
			id: 'T',
			kind: 'turfProductArea',
			x: 200,
			y: 300,
			w: 594,
			h: 112,
			text: 'Core',
			font: 'caveat',
			textColor: '#bf3a39',
		}
		await seed(page, { shapes: [t] })
		await selectShape(page, 'T')
		const before = await fontSizeOf(page, 'T')
		await toolbar(page).getByTestId('text-size-plus').click()
		await expect.poll(() => fontSizeOf(page, 'T')).toBe((before ?? 0) + 1)
		const after = await readShape(page, 'T')
		expect(after.fontSize).toBe((before ?? 0) + 1)
		expect([after.kind, after.w, after.h, after.font, after.textColor]).toEqual([
			t.kind,
			t.w,
			t.h,
			'caveat',
			'#bf3a39',
		])
		expect(firstFamily(await fontFamilyOf(page, 'T'))).toBe('Caveat')
		expect(await textColorOf(page, 'T')).toBe(rgb('bf3a39'))
	})
})
