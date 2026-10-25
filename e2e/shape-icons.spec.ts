import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	base,
	brokenWords,
	click,
	drag,
	editingId,
	editorText,
	fitFor,
	fontSizeOf,
	isMac,
	make,
	openEditor,
	part,
	readHistory,
	readShape,
	readShapes,
	screenBox,
	seed,
	selectedIds,
	textBox,
	toScreen,
	turf,
	undo,
	words,
} from './helpers'

const HERE = { x: 640, y: 360 }

/** A Base with room for the Crews and Forums that the scenarios put in it. */
const A = base('A', 432, 160, 416, 400)

const KINDS = [
	'base',
	'baseStronglyAligned',
	'baseLooselyAligned',
	'baseFullySegregated',
	'forumBusinessModel',
	'forumChannel',
	'forumCustomerJourney',
	'forumFunctional',
	'forumMarket',
	'forumOrganizational',
	'forumProduct',
	'forumRegional',
	'forumSeasonal',
	'forumTechnological',
	'turf',
	'crewBar',
	'crewGovernance',
	'crewPlatform',
	'crewFacilitation',
	'crewExperience',
	'crewPartnership',
	'crewCapability',
]

/** The box of the pictogram of a shape, in document units, from the shape's own origin. */
async function iconBox(page: Page, id: string) {
	const icon = part(page, id, 'icon')
	const [x, y, w, h] = await Promise.all(
		['x', 'y', 'width', 'height'].map(async (a) => Number(await icon.getAttribute(a))),
	)
	return { x: x ?? 0, y: y ?? 0, w: w ?? 0, h: h ?? 0 }
}

const color = (locator: ReturnType<typeof part>) =>
	locator.evaluate((n) => getComputedStyle(n).color)

/** Opens the only selected shape, types a label and leaves the edit mode with Escape. */
async function typeLabel(page: Page, id: string, text: string): Promise<void> {
	await page.keyboard.press('Enter')
	expect(await editingId(page)).toBe(id)
	await page.keyboard.type(text)
	await page.keyboard.press('Escape')
	expect(await editingId(page)).toBeNull()
}

const accel = async (page: Page) => ((await isMac(page)) ? 'Meta' : 'Control')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Every unFIX shape shows its pictogram', () => {
	test('A Governance Crew shows its pictogram', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await expect(part(page, id, 'icon')).toHaveCount(1)
		expect(await color(part(page, id, 'icon'))).toBe('rgb(0, 0, 0)')
	})

	test('Every kind shows one pictogram', async ({ page }) => {
		const crews: string[] = []
		for (const kind of KINDS) {
			const id = await make(page, kind, HERE)
			await expect(part(page, id, 'icon')).toHaveCount(1)
			if (kind.startsWith('crew')) {
				crews.push((await part(page, id, 'icon').getAttribute('data-icon')) ?? '')
			}
		}
		expect(crews).toHaveLength(7)
		expect(new Set(crews).size).toBe(7)
	})

	test('A Forum pictogram is tinted', async ({ page }) => {
		const id = await make(page, 'forumRegional', HERE)
		const tint = await color(part(page, id, 'icon'))
		expect(tint).not.toBe('rgb(0, 0, 0)')
		expect(tint).not.toBe('rgb(255, 255, 255)')
	})

	test('A post-it shows no pictogram', async ({ page }) => {
		const id = await make(page, 'postIt', HERE)
		await expect(part(page, id, 'icon')).toHaveCount(0)
	})

	test('A press on the pictogram selects the shape', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewPlatform', HERE)
		await click(page, { x: 10, y: 10 })
		expect(await selectedIds(page)).toEqual([])
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		await click(page, { x: s.x + i.x + i.w / 2, y: s.y + i.y + i.h / 2 })
		expect(await selectedIds(page)).toEqual([id])
	})
})

test.describe('The pictogram has a fixed size and an anchor', () => {
	test('The pictogram of a bar is at its right end', async ({ page }) => {
		const id = await make(page, 'crewBar', HERE)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		expect(i.x + i.w).toBeLessThanOrEqual(s.w)
		expect(i.x + i.w).toBeGreaterThan(s.w - 24)
		expect(i.y + i.h / 2).toBeCloseTo(s.h / 2, 3)
	})

	test('The pictogram of a vertical bar is at the bottom', async ({ page }) => {
		const id = await make(page, 'crewExperience', HERE)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		expect(i.x + i.w / 2).toBeCloseTo(s.w / 2, 3)
		expect(i.y + i.h).toBeLessThanOrEqual(s.h)
		expect(i.y + i.h).toBeGreaterThan(s.h - 24)
	})

	test('The pictogram of a Base straddles the outline', async ({ page }) => {
		const id = await make(page, 'base', HERE)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		expect(i.x + i.w / 2).toBeCloseTo(s.w / 2, 3)
		expect(i.y).toBeLessThan(s.h)
		expect(i.y + i.h).toBeGreaterThan(s.h)
	})

	test('The outline does not cross the house', async ({ page }) => {
		const id = await make(page, 'base', HERE)
		const backing = part(page, id, 'icon-backing')
		await expect(backing).toHaveCount(1)
		await expect(backing).toHaveCSS('color', 'rgb(242, 242, 242)')
		// Same box as the house, and drawn before it.
		for (const a of ['x', 'y', 'width', 'height']) {
			expect(await backing.getAttribute(a)).toBe(await part(page, id, 'icon').getAttribute(a))
		}
		const order = await page
			.getByTestId(`shape-${id}`)
			.locator('[data-part="icon-backing"], [data-part="icon"]')
			.evaluateAll((n) => n.map((e) => e.getAttribute('data-part')))
		expect(order).toEqual(['icon-backing', 'icon'])
		// The other kinds have none: their pictogram does not sit on an outline.
		const crew = await make(page, 'crewBar', HERE)
		await expect(part(page, crew, 'icon-backing')).toHaveCount(0)
	})

	test('The pictogram keeps its size when the shape is resized', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewGovernance', HERE)
		const before = await iconBox(page, id)
		const s = await readShape(page, id)
		await drag(page, { x: s.x + s.w, y: s.y + s.h / 2 }, { x: s.x + 2 * s.w, y: s.y + s.h / 2 })
		const after = await readShape(page, id)
		expect(after.w).toBeCloseTo(2 * s.w, 3)
		const icon = await iconBox(page, id)
		expect([icon.w, icon.h]).toEqual([before.w, before.h])
		expect(icon.x + icon.w).toBeCloseTo(after.w - (s.w - before.x - before.w), 3)
	})

	test('The anchor follows the kind, not the proportions', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewBar', HERE)
		const s = await readShape(page, id)
		await drag(page, { x: s.x + s.w, y: s.y + s.h }, { x: s.x + 60, y: s.y + 300 })
		const after = await readShape(page, id)
		expect(after.h).toBeGreaterThan(after.w)
		const i = await iconBox(page, id)
		expect(i.x + i.w).toBeCloseTo(after.w - 8, 3)
		expect(i.y + i.h / 2).toBeCloseTo(after.h / 2, 3)
	})
})

test.describe('The label of a Base, a Turf, a Crew and a Forum is editable', () => {
	test('A created Crew has an empty label and is not open', async ({ page }) => {
		const id = await make(page, 'crewPlatform', HERE)
		expect(await selectedIds(page)).toEqual([id])
		expect(await editingId(page)).toBeNull()
		await expect(page.getByTestId(`text-${id}`)).toHaveCount(0)
	})

	test('A double click opens the label of a Crew', async ({ page }) => {
		await seed(page, {
			shapes: [A, { id: 'C', kind: 'crewGovernance', parent: 'A', x: 480, y: 340, w: 320, h: 44 }],
		})
		const at = await toScreen(page, { x: 560, y: 362 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('C')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
	})

	test('Enter opens the label of the selected Turf', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 400, 200, 300, 112)] })
		await click(page, { x: 500, y: 250 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('T')
	})

	test('The label is kept', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await typeLabel(page, id, 'Management Team')
		expect((await readShape(page, id)).text).toBe('Management Team')
		await expect(page.getByTestId(`text-${id}`)).toHaveText('Management Team')
	})

	test('Editing a label is one undo step', async ({ page }) => {
		const id = await make(page, 'forumRegional', HERE)
		await typeLabel(page, id, 'Guild')
		expect((await readShape(page, id)).text).toContain('Guild')
		const steps = (await readHistory(page)).undo
		await undo(page)
		expect((await readHistory(page)).undo).toBe(steps - 1)
		expect((await readShape(page, id)).text).toBeUndefined()
		await undo(page)
		expect(await readShapes(page)).toEqual([])
	})

	test('A double click on the outline of a Base opens its label', async ({ page }) => {
		await seed(page, { shapes: [A] })
		// A point of the outline at 45 degrees: the second click lands on a Base that is already
		// selected, whose eight handles sit at the corners and the middle of the edges.
		const at = await toScreen(page, { x: 787.1, y: 218.6 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('A')
	})

	test('A double click inside a Base opens its label', async ({ page }) => {
		await seed(page, { shapes: [A] })
		// Inside the ellipse, at a point covered by no member.
		const at = await toScreen(page, { x: 640, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('A')
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
	})

	test('Enter still opens the label of a selected Base', async ({ page }) => {
		await seed(page, { shapes: [A] })
		await click(page, { x: 640, y: 400 })
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('A')
	})

	test('The label of a Forum has a format', async ({ page }) => {
		const id = await make(page, 'forumFunctional', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Chapter')
		await page.keyboard.press(`${await accel(page)}+a`)
		await page.getByTestId('toolbar-bold').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text).toContain('**Chapter**')
	})
})

test.describe('The label is anchored at the top and avoids the pictogram', () => {
	test('The label of a bar does not run under the pictogram', async ({ page }) => {
		const id = await make(page, 'crewBar', HERE)
		await typeLabel(page, id, words(40))
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		const left = (await toScreen(page, { x: s.x + i.x, y: s.y })).x
		const text = await textBox(page, id)
		expect(text).not.toBeNull()
		expect((text?.x ?? 0) + (text?.w ?? 0)).toBeLessThanOrEqual(left + 0.5)
	})

	test('The label of a bar starts at the left', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await typeLabel(page, id, 'Checkout')
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		expect((text?.x ?? 0) - box.x).toBeLessThan(12)
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeLessThan(box.x + box.w / 2)
		expect((await readShape(page, id)).text).toBe('Checkout')
	})

	test('The label of a vertical bar is centered at the top', async ({ page }) => {
		const id = await make(page, 'crewExperience', HERE)
		await typeLabel(page, id, 'Design')
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeCloseTo(box.x + box.w / 2, 0)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		const iconTop = (await toScreen(page, { x: s.x, y: s.y + i.y })).y
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(iconTop)
		expect(s.text?.startsWith('::center::')).toBe(true)
	})

	test('The label of a Base is centered at the top', async ({ page }) => {
		const id = await make(page, 'base', HERE)
		await typeLabel(page, id, 'Payments')
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeCloseTo(box.x + box.w / 2, 0)
		expect(text?.y ?? 0).toBeLessThan(box.y + box.h / 3)
		expect(text?.y ?? 0).toBeGreaterThan(box.y)
	})

	test('Two Crews have white labels', async ({ page }) => {
		const colors: string[] = []
		for (const kind of ['crewFacilitation', 'crewCapability', 'crewPlatform']) {
			const id = await make(page, kind, HERE)
			await typeLabel(page, id, 'A')
			colors.push(await page.getByTestId(`text-${id}`).evaluate((n) => getComputedStyle(n).color))
		}
		expect(colors).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)'])
	})

	test('The toolbar alignment replaces the default', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press(`${await accel(page)}+a`)
		await page.getByTestId('toolbar-center').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text?.startsWith('::center::')).toBe(true)
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		// Centered in the area, which stops before the pictogram.
		const area = box.w - 44
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeCloseTo(box.x + area / 2, -1)
	})

	test('A return to left is kept in a centered kind', async ({ page }) => {
		const id = await make(page, 'crewExperience', HERE)
		await typeLabel(page, id, 'Design')
		await page.keyboard.press('Enter')
		await page.keyboard.press(`${await accel(page)}+a`)
		await page.getByTestId('toolbar-left').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text).toBe('Design')
		await page.keyboard.press('Enter')
		const align = await page
			.getByTestId('text-editor-input')
			.locator('p')
			.first()
			.evaluate((n) => getComputedStyle(n).textAlign)
		expect(align).toBe('left')
		expect(await editorText(page)).toBe('Design')
	})

	test('A second paragraph takes the default alignment', async ({ page }) => {
		const id = await make(page, 'forumMarket', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('One')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Two')
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text).toBe('::center:: One\n::center:: Two')
	})
})

test.describe('The label fits its area and never changes the shape', () => {
	test('A short label uses the maximum size', async ({ page }) => {
		const id = await make(page, 'crewPlatform', HERE)
		await typeLabel(page, id, 'Ops')
		const size = await fontSizeOf(page, id)
		expect(size).toBe(14)
		expect(size).toBeLessThan((await fitFor(page, '', 200, 200, 'postIt')) ?? 0)
	})

	test('A long label gets smaller', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'S', kind: 'crewGovernance', x: 200, y: 100, w: 452, h: 44, text: 'Ops' },
				{ id: 'L', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, text: words(30) },
			],
		})
		const short = await fontSizeOf(page, 'S')
		const long = await fontSizeOf(page, 'L')
		expect(long).toBeLessThan(short ?? 0)
		expect(long).toBeGreaterThanOrEqual(8)
	})

	test('A very long label does not grow the shape', async ({ page }) => {
		const id = await make(page, 'crewBar', HERE)
		await typeLabel(page, id, words(300))
		expect(await readShape(page, id)).toMatchObject({ w: 452, h: 44 })
		const box = await part(page, id, 'body').boundingBox()
		const area = await page.getByTestId(`text-${id}`).boundingBox()
		expect(area && box && area.y + area.height <= box.y + box.height + 1).toBe(true)
		expect(area && box && area.x + area.width <= box.x + box.width + 1).toBe(true)
	})

	test('Resizing a shape refits its label', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewGovernance', HERE)
		await typeLabel(page, id, words(12))
		const before = await fontSizeOf(page, id)
		const s = await readShape(page, id)
		await click(page, { x: s.x + 20, y: s.y + 20 })
		await drag(page, { x: s.x + s.w, y: s.y + s.h / 2 }, { x: s.x + 2 * s.w, y: s.y + s.h / 2 })
		expect(await fontSizeOf(page, id)).toBeGreaterThanOrEqual(before ?? 0)
	})

	test('A narrow vertical bar keeps its word whole at a whole size', async ({ page }) => {
		const id = await make(page, 'crewFacilitation', HERE)
		await typeLabel(page, id, 'Facilitation')
		const size = await fontSizeOf(page, id)
		expect(Number.isInteger(size)).toBe(true)
		expect(size).toBeGreaterThanOrEqual(8)
		expect(await brokenWords(page, `[data-testid="text-${id}"]`)).toEqual([])
		expect((await readShape(page, id)).w).toBe(56)
	})
})
