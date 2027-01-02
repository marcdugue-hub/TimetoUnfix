import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	badge,
	badgeControls,
	badgeToolbar,
	bar,
	base,
	chooseLanguage,
	click,
	copyShortcut,
	drag,
	drawnOrder,
	duplicateShortcut,
	editingId,
	make,
	makeBadge,
	moveTo,
	openEditor,
	outlineOf,
	part,
	pasteShortcut,
	press,
	pressedTools,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	redo,
	release,
	rotationHandleLocator,
	screenBox,
	seed,
	selectedIds,
	setBadgeNumber,
	toScreen,
	turf,
	undo,
	wheel,
} from './helpers'

/** Guides and the magnet are off: a drag lands where the pointer says (they have their own specs). */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

/** The colours and the icons of the ten stages (A4 and design D7 of the change). */
const COLORS = [
	'#610348',
	'#580361',
	'#100361',
	'#033d61',
	'#036153',
	'#036118',
	'#0e6103',
	'#566103',
	'#613403',
	'#610303',
]
const ICONS = [
	'badge-initiation',
	'badge-expedition',
	'badge-formation',
	'badge-validation',
	'badge-stabilization',
	'badge-acceleration',
	'badge-crystallization',
	'badge-expansion',
	'badge-conservation',
	'badge-termination',
]

/** A Base `A` that holds a Crew bar `C`, away from the commands of the page. */
const CREW: Shape[] = [base('A', 300, 100, 600, 400), bar('C', 'A', 350, 200, 452, 44)]
/** The middle of that Crew bar, left of its middle, and a point of it that holds no badge. */
const ON_BAR = { x: 600, y: 222 }
const BAR_GRIP = { x: 400, y: 222 }

const alertOf = (page: Page) => page.getByRole('alert')

/** The ids of the shapes that were not in `before`, in paint order. */
async function addedSince(page: Page, before: Shape[]): Promise<Shape[]> {
	const known = new Set(before.map((s) => s.id))
	return (await readShapes(page)).filter((s) => !known.has(s.id))
}

/** The box of the badge toolbar in client pixels. */
async function toolbarBox(page: Page) {
	const box = await badgeToolbar(page).boundingBox()
	if (!box) throw new Error('the badge toolbar is not shown')
	return box
}

/** True when the toolbar is above `id`, centered on it, with a 12-pixel gap. */
async function expectAbove(page: Page, id: string): Promise<void> {
	const anchor = await screenBox(page, id)
	const box = await toolbarBox(page)
	expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
	expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
}

/** The middle of a badge, in document units. */
function middle(s: Shape) {
	return { x: s.x + s.w / 2, y: s.y + s.h / 2 }
}

/** What a badge draws: the fill of its disc, its number, and the key of its icon (or none). */
async function drawn(page: Page, id: string) {
	const disc = part(page, id, 'badge-disc')
	const icon = part(page, id, 'badge-icon')
	return {
		fill: await disc.getAttribute('fill'),
		number: await part(page, id, 'badge-number').textContent(),
		icon: (await icon.count()) === 0 ? null : await icon.getAttribute('data-icon'),
	}
}

/** The numbers of the badges of the document, in paint order. */
async function numbers(page: Page): Promise<(number | undefined)[]> {
	return (await readShapes(page)).filter((s) => s.kind === 'lifecycleBadge').map((s) => s.number)
}

const focusedTestId = (page: Page) =>
	page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The lifecycle badge is one row that carries a number', () => {
	test('The table holds the lifecycle badge kind', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const numbered = kinds.filter((d) => d.numbered)
		expect(numbered.map((d) => d.key)).toEqual(['lifecycleBadge'])
		expect(numbered[0]?.text).toBeUndefined()
		expect(numbered[0]?.primitive.type).toBe('badge')
		expect(numbered[0]?.family).toBe('annotation')
	})

	test('A badge is a dark disc with a white number and a small icon', async ({ page }) => {
		const id = await make(page, 'lifecycleBadge', { x: 600, y: 400 })
		const disc = part(page, id, 'badge-disc')
		expect(await disc.evaluate((n) => n.tagName.toLowerCase())).toBe('circle')
		await expect(disc).toHaveAttribute('fill', '#610348')
		const number = part(page, id, 'badge-number')
		await expect(number).toHaveText('1')
		await expect(number).toHaveAttribute('fill', '#ffffff')
		const icon = part(page, id, 'badge-icon')
		await expect(icon).toHaveCount(1)
		await expect(icon).toHaveAttribute('data-icon', 'badge-initiation')
		// Not a rectangle or a star.
		await expect(part(page, id, 'body')).toHaveCount(0)
		await expect(part(page, id, 'letter')).toHaveCount(0)
		// The icon is a small round disc whose centre lies on the edge of the dark disc.
		const geometry = await page.evaluate((shape) => {
			const root = document.querySelector(`[data-testid="shape-${shape}"]`)
			const dark = root?.querySelector('[data-part="badge-disc"]')
			const light = root?.querySelector('[data-part="badge-icon"] circle')
			const n = (el: Element | null | undefined, a: string) => Number(el?.getAttribute(a))
			return {
				dx: n(light, 'cx') - n(dark, 'cx'),
				dy: n(light, 'cy') - n(dark, 'cy'),
				r: n(dark, 'r'),
				small: n(light, 'r'),
			}
		}, id)
		expect(Math.hypot(geometry.dx, geometry.dy)).toBeCloseTo(geometry.r, 6)
		expect(geometry.small).toBeLessThan(geometry.r)
		expect(geometry.dx).toBeLessThan(0)
		expect(geometry.dy).toBeGreaterThan(0)
	})

	test('A badge has no text', async ({ page }) => {
		await seed(page, { shapes: [badge('S', 400, 300, { number: 1 })] })
		const at = await toScreen(page, { x: 414, y: 314 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBeNull()
		await click(page, { x: 414, y: 314 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'S')).text).toBeUndefined()
		await expect(page.getByTestId('shape-S').locator('[data-part="label"]')).toHaveCount(0)
		await expect(page.getByTestId('text-editor-input')).toHaveCount(0)
	})

	test('A badge casts the shadow and does not rotate', async ({ page }) => {
		await seed(page, { shapes: [badge('S', 400, 300, { number: 1 })] })
		await click(page, { x: 414, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
		// Since `image-shadow-rotation` the shape casts the shadow of every element (the name of the
		// scenario is kept, which the validator requires).
		const surface = page.getByTestId('shape-S').locator('[data-part="surface"]')
		await expect(surface).toHaveCount(1)
		await expect(surface).toHaveAttribute('filter', 'url(#shape-shadow)')
		expect(await surface.locator('[data-part="badge-disc"]').count()).toBeGreaterThan(0)
		await expect(rotationHandleLocator(page)).toHaveCount(0)
	})
})

test.describe('The look of a badge follows its number', () => {
	test('The six observed colours', async ({ page }) => {
		const wanted = [1, 2, 3, 4, 7, 8]
		await seed(page, {
			shapes: wanted.map((n, i) => badge(`B${n}`, 100 + i * 60, 300, { number: n })),
		})
		for (const n of wanted) {
			const got = await drawn(page, `B${n}`)
			expect(got.fill, String(n)).toBe(COLORS[n - 1])
			expect(got.number, String(n)).toBe(String(n))
			await expect(part(page, `B${n}`, 'badge-number')).toHaveAttribute('fill', '#ffffff')
		}
		expect(COLORS[0]).toBe('#610348')
		expect(wanted.map((n) => COLORS[n - 1])).toEqual([
			'#610348',
			'#580361',
			'#100361',
			'#033d61',
			'#0e6103',
			'#566103',
		])
	})

	test('The four chosen colours', async ({ page }) => {
		const wanted = [5, 6, 9, 10]
		await seed(page, {
			shapes: wanted.map((n, i) => badge(`B${n}`, 100 + i * 60, 300, { number: n })),
		})
		const fills = []
		for (const n of wanted) fills.push((await drawn(page, `B${n}`)).fill)
		expect(fills).toEqual(['#036153', '#036118', '#613403', '#610303'])
	})

	test('Each stage has its icon', async ({ page }) => {
		const all = Array.from({ length: 10 }, (_, i) => i + 1)
		await seed(page, {
			shapes: all.map((n) => badge(`B${n}`, 60 + n * 50, 300, { number: n })),
		})
		const icons = []
		for (const n of all) {
			const got = await drawn(page, `B${n}`)
			expect(got.icon, String(n)).toBe(ICONS[n - 1])
			icons.push(got.icon)
			// A small round white disc holding a drawing of the pictogram.
			const group = part(page, `B${n}`, 'badge-icon')
			await expect(group.locator(':scope > circle')).toHaveCount(1)
			await expect(group.locator(':scope > svg')).toHaveCount(1)
		}
		expect(new Set(icons).size).toBe(10)
		// Ten different drawings.
		const drawings = await Promise.all(
			all.map((n) => part(page, `B${n}`, 'badge-icon').locator('svg').innerHTML()),
		)
		expect(new Set(drawings).size).toBe(10)
	})

	test('Above 10 the disc is neutral and has no icon', async ({ page }) => {
		await seed(page, {
			shapes: [badge('B11', 100, 300, { number: 11 }), badge('B25', 200, 300, { number: 25 })],
		})
		for (const n of [11, 25]) {
			const got = await drawn(page, `B${n}`)
			expect(got).toEqual({ fill: '#333333', number: String(n), icon: null })
			await expect(part(page, `B${n}`, 'badge-number')).toHaveAttribute('fill', '#ffffff')
		}
	})

	test('A long number stays inside the disc', async ({ page }) => {
		await seed(page, {
			shapes: [badge('B12', 100, 300, { number: 12 }), badge('B4', 200, 300, { number: 1234 })],
		})
		const size = async (id: string) =>
			Number(await part(page, id, 'badge-number').getAttribute('font-size'))
		expect(await size('B4')).toBeLessThan(await size('B12'))
		// Typed in the toolbar, the same number is drawn the same way.
		const typed = await make(page, 'lifecycleBadge', { x: 400, y: 300 })
		await setBadgeNumber(page, 1234)
		expect(await size(typed)).toBe(await size('B4'))
		for (const id of ['B4', typed]) {
			const inside = await page.evaluate((shape) => {
				const root = document.querySelector(`[data-testid="shape-${shape}"]`)
				const text = root?.querySelector('[data-part="badge-number"]') as SVGGraphicsElement | null
				const disc = root?.querySelector('[data-part="badge-disc"]')
				const box = text?.getBBox()
				const r = Number(disc?.getAttribute('r'))
				return { width: box?.width ?? 99, diameter: 2 * r }
			}, id)
			expect(inside.width).toBeLessThanOrEqual(inside.diameter)
		}
	})

	test('A badge shows its stage as a tooltip', async ({ page }) => {
		await seed(page, {
			shapes: [badge('B3', 100, 300, { number: 3 }), badge('B12', 200, 300, { number: 12 })],
		})
		for (const [id, name] of [
			['B3', 'Lifecycle stage 3: Formation'],
			['B12', 'Stage 12'],
		] as const) {
			const at = await toScreen(page, { x: id === 'B3' ? 114 : 214, y: 314 })
			await page.mouse.move(at.x, at.y)
			const shape = page.getByTestId(`shape-${id}`)
			await expect(shape.locator('title')).toHaveText(name)
			await expect(shape).toHaveAttribute('aria-label', name)
		}
	})
})

test.describe('A new badge takes the next number', () => {
	test('The first badge is 1 and the second is 2', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await makeBadge(page, { x: 500, y: 300 })
		expect(await numbers(page)).toEqual([1, 2])
	})

	test('Deleting the last badge frees its number', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await makeBadge(page, { x: 500, y: 300 })
		await page.keyboard.press('Delete')
		expect(await numbers(page)).toEqual([1])
		await makeBadge(page, { x: 500, y: 300 })
		expect(await numbers(page)).toEqual([1, 2])
	})

	test('Deleting a badge in the middle renumbers nothing', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await makeBadge(page, { x: 500, y: 300 })
		await makeBadge(page, { x: 600, y: 300 })
		await click(page, { x: 414, y: 314 })
		await page.keyboard.press('Delete')
		expect(await numbers(page)).toEqual([2, 3])
		await makeBadge(page, { x: 700, y: 300 })
		expect(await numbers(page)).toEqual([2, 3, 4])
	})

	test('The next number follows the largest number', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await setBadgeNumber(page, 7)
		await makeBadge(page, { x: 500, y: 300 })
		expect(await numbers(page)).toEqual([7, 8])
	})

	test('Another number leaves the others alone', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await makeBadge(page, { x: 500, y: 300 })
		await makeBadge(page, { x: 600, y: 300 })
		await click(page, { x: 414, y: 314 })
		await setBadgeNumber(page, 9)
		await makeBadge(page, { x: 700, y: 300 })
		expect(await numbers(page)).toEqual([9, 2, 3, 10])
	})
})

test.describe('A badge is created small and keeps its ratio', () => {
	test('A badge is created at 28 by 28', async ({ page }) => {
		await armTool(page, 'lifecycleBadge')
		await click(page, { x: 600, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({
			kind: 'lifecycleBadge',
			x: 586,
			y: 386,
			w: 28,
			h: 28,
			number: 1,
		})
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
	})

	/** A selected badge at (400, 300), 28 by 28, with the guides off. */
	async function selectedAt(page: Page): Promise<void> {
		await seed(page, { shapes: [badge('S', 400, 300, { number: 1 })], settings: FREE })
		await click(page, { x: 414, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
	}

	test('A corner handle keeps the square', async ({ page }) => {
		await selectedAt(page)
		await drag(page, { x: 428, y: 328 }, { x: 468, y: 338 })
		const s = await readShape(page, 'S')
		expect(s.w).toBeCloseTo(s.h, 9)
		expect(s.w).toBeGreaterThan(28)
		expect([s.x, s.y]).toEqual([400, 300])
	})

	test('An edge handle keeps the square', async ({ page }) => {
		await selectedAt(page)
		await drag(page, { x: 428, y: 314 }, { x: 448, y: 314 })
		const s = await readShape(page, 'S')
		expect([s.w, s.h]).toEqual([48, 48])
		expect(s.x).toBe(400)
		expect(s.y + s.h / 2).toBe(314)
	})

	test('A badge stops at 16 by 16', async ({ page }) => {
		await selectedAt(page)
		await drag(page, { x: 428, y: 328 }, { x: 300, y: 200 })
		const s = await readShape(page, 'S')
		expect([s.x, s.y, s.w, s.h]).toEqual([400, 300, 16, 16])
	})

	test('Resizing a badge is one undo step', async ({ page }) => {
		await selectedAt(page)
		await drag(page, { x: 428, y: 314 }, { x: 448, y: 314 })
		expect(await readHistory(page)).toMatchObject({ undo: 1 })
		await undo(page)
		expect(await readShape(page, 'S')).toMatchObject({ w: 28, h: 28 })
		await redo(page)
		expect(await readShape(page, 'S')).toMatchObject({ w: 48, h: 48 })
	})

	test('A size command leaves a badge as it is', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 400, 200, 300, 44), badge('S', 800, 400, { number: 1 })],
			settings: FREE,
		})
		await click(page, { x: 450, y: 222 })
		await click(page, { x: 814, y: 414 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['C', 'S'])
		await page.getByTestId('compose-sameWidth').click()
		expect(await readShape(page, 'S')).toMatchObject({ w: 28, h: 28 })
		expect(await readShape(page, 'C')).toMatchObject({ w: 300, h: 44 })
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('A badge is contained like an avatar and is placed freely', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
	})

	test('A badge dropped on a Turf follows it', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 300, 100, 600, 400), turf('T', 350, 300, 393, 112)],
			settings: FREE,
		})
		const id = await make(page, 'lifecycleBadge', { x: 600, y: 356 })
		const before = await readShape(page, id)
		expect(before.parent).toBe('T')
		await drag(page, { x: 400, y: 356 }, { x: 500, y: 356 })
		const after = await readShape(page, id)
		expect(after.parent).toBe('T')
		expect(after.x).toBe(before.x + 100)
		expect(after.y).toBe(before.y)
	})

	test('A badge on a Crew bar follows the Crew bar', async ({ page }) => {
		const id = await make(page, 'lifecycleBadge', ON_BAR)
		const before = await readShape(page, id)
		expect(before.parent).toBe('C')
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x + 100, y: BAR_GRIP.y })
		const after = await readShape(page, id)
		expect(after.parent).toBe('C')
		expect(after.x).toBe(before.x + 100)
		expect(after.y).toBe(before.y)
	})

	test('A badge is placed freely', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 300, 100, 600, 400), turf('T', 350, 300, 393, 112)],
			settings: FREE,
		})
		const turfBefore = await readShape(page, 'T')
		// 100 units from the edge of the Turf.
		const id = await make(page, 'lifecycleBadge', { x: 450, y: 356 })
		expect(await readShape(page, id)).toMatchObject({ x: 436, y: 342 })
		expect(await readShape(page, 'T')).toEqual(turfBefore)
	})

	test('Several badges on one Turf', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 300, 100, 600, 400), turf('T', 350, 300, 393, 112)],
			settings: FREE,
		})
		const first = await makeBadge(page, { x: 500, y: 356 })
		const second = await makeBadge(page, { x: 560, y: 356 })
		expect((await readShape(page, first)).parent).toBe('T')
		expect((await readShape(page, second)).parent).toBe('T')
		await expect(alertOf(page)).toHaveCount(0)
		const before = [await readShape(page, first), await readShape(page, second)]
		await drag(page, { x: 400, y: 356 }, { x: 400, y: 416 })
		const after = [await readShape(page, first), await readShape(page, second)]
		for (const [i, s] of after.entries()) {
			expect(s.y, String(i)).toBe((before[i]?.y ?? 0) + 60)
		}
	})

	test('A badge is hit on its whole surface', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, badge('S', 590, 208, { number: 1, parent: 'C' })],
		})
		await click(page, { x: 604, y: 222 })
		expect(await selectedIds(page)).toEqual(['S'])
		await click(page, { x: 400, y: 222 })
		expect(await selectedIds(page)).toEqual(['C'])
		// A corner of the box, outside the disc, still selects the badge.
		await click(page, { x: 591.5, y: 209.5 })
		expect(await selectedIds(page)).toEqual(['S'])
	})

	test('A badge dragged out of its Turf changes parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 300, 100, 600, 400),
				turf('T', 350, 300, 393, 112),
				badge('S', 590, 340, { number: 1, parent: 'T' }),
			],
			settings: FREE,
		})
		await drag(page, { x: 604, y: 354 }, { x: 604, y: 200 })
		expect(await readShape(page, 'S')).toMatchObject({ parent: 'A', y: 186 })
		await drag(page, { x: 400, y: 356 }, { x: 440, y: 356 })
		expect(await readShape(page, 'S')).toMatchObject({ parent: 'A', x: 590, y: 186 })
	})

	test('A badge is drawn in front of a Crew', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'K', kind: 'crewCapability', x: 400, y: 300, w: 136, h: 128 }],
			settings: FREE,
		})
		const id = await make(page, 'lifecycleBadge', { x: 468, y: 364 })
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(id)).toBeGreaterThan(order.indexOf('K'))
		expect((await drawnOrder(page)).indexOf(id)).toBeGreaterThan(
			(await drawnOrder(page)).indexOf('K'),
		)
		await click(page, { x: 468, y: 364 })
		expect(await selectedIds(page)).toEqual([id])
	})
})

test.describe('A badge takes no part in the footprint of a Base', () => {
	test('The footprint of a Base ignores a badge', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				base('B', 500, 100, 200, 200),
				// Overhanging the outline of A on the right, a member of A.
				badge('S', 280, 190, { number: 1, parent: 'A' }),
			],
			settings: FREE,
		})
		const grip = outlineOf(await readShape(page, 'A'))
		await drag(page, grip, { x: grip.x + 400, y: grip.y })
		const a = await readShape(page, 'A')
		// The outlines touch (300 is the contact), the badge did not stop the Base before.
		expect(a.x).toBeGreaterThan(298)
		expect(a.x).toBeLessThanOrEqual(300.001)
		expect((await readShape(page, 'S')).x).toBeCloseTo(280 + (a.x - 100), 6)
	})

	test('A badge keeps its size when its Base is resized', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), badge('S', 300, 250, { number: 1, parent: 'A' })],
			settings: FREE,
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		await drag(page, { x: 516, y: 500 }, { x: 616, y: 550 })
		expect((await readShape(page, 'A')).w).toBe(516)
		expect(await readShape(page, 'S')).toMatchObject({ w: 28, h: 28, parent: 'A' })
	})
})

test.describe('The badge tile creates a lifecycle badge', () => {
	test('The badge tile creates a badge', async ({ page }) => {
		await armTool(page, 'lifecycleBadge')
		await click(page, { x: 700, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'lifecycleBadge', w: 28, h: 28 })
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
	})

	test('Pressing the badge tile twice creates nothing', async ({ page }) => {
		await armTool(page, 'lifecycleBadge')
		await armTool(page, 'lifecycleBadge')
		await click(page, { x: 700, y: 400 })
		expect(await readShapes(page)).toHaveLength(0)
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('Creating a badge is one undo step', async ({ page }) => {
		await armTool(page, 'lifecycleBadge')
		await click(page, { x: 700, y: 400 })
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('Selecting one badge shows its toolbar', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [badge('S', 600, 400, { number: 1 })], settings: FREE })
	})

	test('The toolbar appears on selection', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await expect(badgeToolbar(page)).toBeVisible()
		const ids = await badgeToolbar(page)
			.locator('button, input')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The Lock button ends every bar (change lock-button-placement).
		expect(ids).toEqual([
			'badge-number-minus',
			'badge-number-input',
			'badge-number-plus',
			'lock-button',
		])
		await expect(badgeControls(page).input).toHaveValue('1')
		expect(await selectedIds(page)).toEqual(['S'])
		await expectAbove(page, 'S')
	})

	test('The toolbar goes under the badge when there is no room', async ({ page }) => {
		// Far enough right of the commands of the page, which overlay the top left of the board.
		await seed(page, { shapes: [badge('S', 700, 0, { number: 1 })], settings: FREE })
		await click(page, { x: 714, y: 14 })
		const anchor = await screenBox(page, 'S')
		const box = await toolbarBox(page)
		expect(Math.abs(box.y - (anchor.y + anchor.h + 12))).toBeLessThanOrEqual(1)
	})

	test('The toolbar stays inside the board', async ({ page }) => {
		const board = await page.getByTestId('board-area').boundingBox()
		if (!board) throw new Error('the board is not drawn')
		// A badge whose box ends 4 units from the right edge of the board.
		const x = board.width - 32
		await seed(page, { shapes: [badge('S', x, 300, { number: 1 })], settings: FREE })
		await click(page, { x: x + 14, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
		const box = await toolbarBox(page)
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
	})

	test('The toolbar leaves the top handles reachable', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		const anchor = await screenBox(page, 'S')
		const box = await toolbarBox(page)
		expect(anchor.y - (box.y + box.height)).toBeGreaterThanOrEqual(12 - 1)
		// Four screen pixels above the middle of the top edge: the top handle, not the toolbar.
		const at = await toScreen(page, { x: 614, y: 400 })
		await page.mouse.move(at.x, at.y - 4)
		await page.mouse.down()
		await page.mouse.move(at.x, at.y - 40, { steps: 8 })
		await page.mouse.up()
		const s = await readShape(page, 'S')
		expect(s.h).toBeGreaterThan(28)
		expect(s.w).toBeCloseTo(s.h, 9)
		expect(await selectedIds(page)).toEqual(['S'])
	})

	test('The toolbar buttons have no visible text', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		const { minus, plus, input } = badgeControls(page)
		for (const [button, label] of [
			[minus, 'Previous stage'],
			[plus, 'Next stage'],
		] as const) {
			expect(await button.getAttribute('aria-label')).toBe(label)
			expect(((await button.innerText()) ?? '').trim()).toBe('')
			await button.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label)
			await page.mouse.move(0, 0)
		}
		expect(await input.getAttribute('aria-label')).toBe('Stage number')
		await expect(badgeToolbar(page)).toHaveAttribute('aria-label', 'Lifecycle stage')
	})

	test('The minus button is disabled at 1', async ({ page }) => {
		await seed(page, {
			shapes: [badge('S', 600, 400, { number: 1 }), badge('T', 700, 400, { number: 2 })],
			settings: FREE,
		})
		await click(page, { x: 614, y: 414 })
		await expect(badgeControls(page).minus).toBeDisabled()
		await click(page, { x: 714, y: 414 })
		await expect(badgeControls(page).minus).toBeEnabled()
	})

	test('The toolbar is not shown for another kind', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, { id: 'T', kind: 'starMaintenance', x: 700, y: 300, w: 28, h: 28 }],
			settings: FREE,
		})
		await click(page, BAR_GRIP)
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(badgeToolbar(page)).toHaveCount(0)
		await click(page, { x: 714, y: 314 })
		expect(await selectedIds(page)).toEqual(['T'])
		await expect(badgeToolbar(page)).toHaveCount(0)
		// And the star toolbar is not shown for a badge.
		await seed(page, { shapes: [badge('S', 600, 400, { number: 1 })], settings: FREE })
		await click(page, { x: 614, y: 414 })
		await expect(page.getByTestId('star-toolbar')).toHaveCount(0)
	})

	test('The toolbar is not shown for two shapes', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, badge('S', 590, 208, { number: 1, parent: 'C' })],
			settings: FREE,
		})
		await click(page, { x: 604, y: 222 })
		await click(page, BAR_GRIP, { shift: true })
		expect(await selectedIds(page)).toEqual(['S', 'C'])
		await expect(badgeToolbar(page)).toHaveCount(0)
	})

	test('The toolbar hides during a drag and follows the badge after the drop', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await press(page, { x: 614, y: 414 })
		await moveTo(page, { x: 714, y: 464 })
		await expect(badgeToolbar(page)).toHaveCount(0)
		await release(page)
		await expect(badgeToolbar(page)).toBeVisible()
		await expectAbove(page, 'S')
	})

	test('The toolbar follows the camera', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		const camera = await readCamera(page)
		await wheel(page, { x: 900, y: 600 }, { x: 120, y: 60 })
		await expect.poll(async () => (await readCamera(page)).x).not.toBe(camera.x)
		await expectAbove(page, 'S')
	})

	test('A press on the toolbar keeps the selection', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await badgeControls(page).plus.click()
		expect(await selectedIds(page)).toEqual(['S'])
		await expect(badgeToolbar(page)).toBeVisible()
	})

	test('The toolbar works with the keyboard', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await page.keyboard.press('Tab')
		for (let i = 0; i < 40; i++) {
			if ((await focusedTestId(page)) === 'badge-number-plus') break
			await page.keyboard.press('Tab')
		}
		expect(await focusedTestId(page)).toBe('badge-number-plus')
		await page.keyboard.press('Enter')
		expect((await readShape(page, 'S')).number).toBe(2)
	})

	test('Keys typed in the field do not reach the board', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		const { input } = badgeControls(page)
		await input.click()
		await page.keyboard.press('Backspace')
		await expect(input).toHaveValue('')
		await page.keyboard.press('Delete')
		await page.keyboard.press('ArrowLeft')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['S'])
		expect(await readShape(page, 'S')).toMatchObject({ x: 600, y: 400 })
		await page.keyboard.type('12')
		await expect(input).toHaveValue('12')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['S'])
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('The toolbar changes the number', () => {
	test('The plus button adds one', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		const before = await readShape(page, id)
		await badgeControls(page).plus.click()
		const after = await readShape(page, id)
		expect(after.number).toBe(2)
		expect([after.id, after.x, after.y, after.w, after.h, after.parent]).toEqual([
			before.id,
			before.x,
			before.y,
			before.w,
			before.h,
			before.parent,
		])
		expect(await drawn(page, id)).toEqual({
			fill: '#580361',
			number: '2',
			icon: 'badge-expedition',
		})
		await expect(badgeControls(page).input).toHaveValue('2')
	})

	test('The minus button subtracts one', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		await setBadgeNumber(page, 3)
		expect((await readShape(page, id)).number).toBe(3)
		await click(page, middle(await readShape(page, id)))
		await badgeControls(page).minus.click()
		expect((await readShape(page, id)).number).toBe(2)
	})

	test('A typed number changes the badge, its icon and its color', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		await setBadgeNumber(page, 4)
		expect((await readShape(page, id)).number).toBe(4)
		expect(await drawn(page, id)).toEqual({
			fill: '#033d61',
			number: '4',
			icon: 'badge-validation',
		})
		await expect(badgeControls(page).input).toHaveValue('4')
	})

	test('A typed number above 10 removes the icon', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		await setBadgeNumber(page, 12)
		expect((await readShape(page, id)).number).toBe(12)
		expect(await drawn(page, id)).toEqual({ fill: '#333333', number: '12', icon: null })
	})

	test('A typed number from 10 down to 1 brings the icon back', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		await setBadgeNumber(page, 12)
		await click(page, middle(await readShape(page, id)))
		await setBadgeNumber(page, 10)
		expect(await drawn(page, id)).toEqual({
			fill: '#610303',
			number: '10',
			icon: 'badge-termination',
		})
	})

	test('A typed number is committed when the field loses the focus', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		const { input } = badgeControls(page)
		await input.click()
		await input.fill('6')
		await click(page, { x: 900, y: 600 })
		expect((await readShape(page, id)).number).toBe(6)
		expect(await selectedIds(page)).toEqual([])
	})

	test('A value that is not valid is refused', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		const steps = (await readHistory(page)).undo
		const { input } = badgeControls(page)
		await input.click()
		await input.fill('')
		await page.keyboard.press('Enter')
		expect((await readShape(page, id)).number).toBe(1)
		await expect(input).toHaveValue('1')
		await setBadgeNumber(page, 0)
		expect((await readShape(page, id)).number).toBe(1)
		await expect(input).toHaveValue('1')
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('Escape gives the number back', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		const { input } = badgeControls(page)
		await input.click()
		await input.fill('9')
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).number).toBe(1)
		await expect(input).toHaveValue('1')
		expect(await focusedTestId(page)).not.toBe('badge-number-input')
	})

	test('The field takes only figures', async ({ page }) => {
		await makeBadge(page, { x: 600, y: 400 })
		const { input } = badgeControls(page)
		await input.click()
		await page.keyboard.type('a-')
		await expect(input).not.toHaveValue(/[a-z-]/)
		await page.keyboard.type('7')
		await expect(input).toHaveValue('7')
	})

	test('Pressing minus at 1 changes nothing', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		const steps = (await readHistory(page)).undo
		await badgeControls(page).minus.click({ force: true })
		expect((await readShape(page, id)).number).toBe(1)
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('Committing the same number adds no step', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		await badgeControls(page).plus.click()
		await badgeControls(page).plus.click()
		expect((await readShape(page, id)).number).toBe(3)
		const steps = (await readHistory(page)).undo
		await setBadgeNumber(page, 3)
		expect((await readHistory(page)).undo).toBe(steps)
		await undo(page)
		expect((await readShape(page, id)).number).toBe(2)
	})

	test('A change of number is one undo step', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		const steps = (await readHistory(page)).undo
		await setBadgeNumber(page, 5)
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect(await readShape(page, id)).toMatchObject({ id, number: 1 })
		expect(await drawn(page, id)).toEqual({
			fill: '#610348',
			number: '1',
			icon: 'badge-initiation',
		})
		await redo(page)
		expect(await readShape(page, id)).toMatchObject({ id, number: 5 })
	})

	test('A badge keeps its parent when its number changes', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 300, 100, 600, 400),
				turf('T', 350, 300, 393, 112),
				badge('S', 590, 340, { number: 1, parent: 'T' }),
			],
			settings: FREE,
		})
		await click(page, { x: 604, y: 354 })
		await badgeControls(page).plus.click()
		expect((await readShape(page, 'S')).parent).toBe('T')
		await drag(page, { x: 400, y: 356 }, { x: 500, y: 356 })
		expect(await readShape(page, 'S')).toMatchObject({ number: 2, parent: 'T', x: 690 })
	})
})

test.describe('Copy, paste and duplicate keep the number', () => {
	test('Copying a Turf copies its badges', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 300, 200, 393, 112),
				badge('X', 420, 208, { number: 3, parent: 'T' }),
				badge('Y', 500, 208, { number: 4, parent: 'T' }),
			],
			settings: FREE,
		})
		await click(page, { x: 320, y: 280 })
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, { x: 600, y: 500 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		const copyTurf = added.find((s) => s.kind.startsWith('turf'))
		const badges = added.filter((s) => s.kind === 'lifecycleBadge')
		expect(badges.map((s) => s.number).sort()).toEqual([3, 4])
		if (!copyTurf) throw new Error('no Turf was pasted')
		for (const copy of badges) {
			const original = await readShape(page, copy.number === 3 ? 'X' : 'Y')
			expect(copy.parent).toBe(copyTurf.id)
			expect(copy.x - copyTurf.x).toBeCloseTo(original.x - 300, 6)
			expect(copy.y - copyTurf.y).toBeCloseTo(original.y - 200, 6)
		}
		// The originals have not moved.
		expect(await readShape(page, 'T')).toMatchObject({ x: 300, y: 200 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 420, y: 208, number: 3 })
	})

	test('Duplicating a badge keeps its number and size', async ({ page }) => {
		await seed(page, { shapes: [], settings: FREE })
		const id = await makeBadge(page, { x: 600, y: 400 })
		await setBadgeNumber(page, 6)
		await click(page, { x: 600, y: 400 })
		// 28 by 28 at (586, 386): the right edge to 40 by 40.
		await drag(page, { x: 614, y: 400 }, { x: 626, y: 400 })
		expect(await readShape(page, id)).toMatchObject({ w: 40, h: 40, number: 6 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy, ...rest] = await addedSince(page, before)
		expect(rest).toEqual([])
		expect(copy).toMatchObject({ kind: 'lifecycleBadge', number: 6, w: 40, h: 40 })
		expect(await selectedIds(page)).toEqual([copy?.id])
		expect((await readShape(page, id)).number).toBe(6)
	})

	test('A pasted badge keeps its number', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await makeBadge(page, { x: 600, y: 300 })
		await click(page, { x: 400, y: 300 })
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, { x: 800, y: 500 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy?.number).toBe(1)
		expect(await numbers(page)).toEqual([1, 2, 1])
	})

	test('The next number counts a pasted badge', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await setBadgeNumber(page, 9)
		await click(page, { x: 400, y: 300 })
		await copyShortcut(page)
		const target = await toScreen(page, { x: 800, y: 500 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		await makeBadge(page, { x: 600, y: 300 })
		expect(await numbers(page)).toEqual([9, 9, 10])
	})

	test('Pasting a badge is one undo step', async ({ page }) => {
		const id = await makeBadge(page, { x: 600, y: 400 })
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, { x: 800, y: 500 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		expect(await addedSince(page, before)).toHaveLength(1)
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual([id])
	})

	test('Pasting a badge on a Turf gives it that parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 300, 100, 600, 400), turf('T', 350, 300, 393, 112)],
			settings: FREE,
		})
		const id = await makeBadge(page, { x: 600, y: 200 })
		expect((await readShape(page, id)).parent).toBe('A')
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, { x: 500, y: 356 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy).toMatchObject({ kind: 'lifecycleBadge', parent: 'T' })
	})
})

test.describe('Creating, moving and changing a badge are covered by undo and redo', () => {
	test('Undo and redo of a move that changes parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 300, 100, 600, 400),
				turf('T', 350, 300, 393, 112),
				badge('S', 590, 340, { number: 1, parent: 'T' }),
			],
			settings: FREE,
		})
		const start = await readShape(page, 'S')
		await drag(page, { x: 604, y: 354 }, { x: 604, y: 200 })
		const moved = await readShape(page, 'S')
		expect(moved.parent).toBe('A')
		await undo(page)
		expect(await readShape(page, 'S')).toMatchObject({ x: start.x, y: start.y, parent: 'T' })
		await redo(page)
		expect(await readShape(page, 'S')).toMatchObject({ x: moved.x, y: moved.y, parent: 'A' })
	})

	test('Undo and redo of a deletion', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, badge('S', 590, 208, { number: 1, parent: 'C' })],
			settings: FREE,
		})
		await click(page, { x: 604, y: 222 })
		await setBadgeNumber(page, 5)
		await click(page, { x: 604, y: 222 })
		const original = await readShape(page, 'S')
		expect(original.number).toBe(5)
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).map((s) => s.id)).not.toContain('S')
		await undo(page)
		expect(await readShape(page, 'S')).toMatchObject({
			id: 'S',
			kind: 'lifecycleBadge',
			number: 5,
			x: original.x,
			y: original.y,
			w: 28,
			h: 28,
			parent: 'C',
		})
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A', 'C', 'S'])
		await redo(page)
		expect((await readShapes(page)).map((s) => s.id)).not.toContain('S')
	})

	test('Undo of the creation frees the number', async ({ page }) => {
		await makeBadge(page, { x: 400, y: 300 })
		await makeBadge(page, { x: 500, y: 300 })
		await undo(page)
		expect(await numbers(page)).toEqual([1])
		await makeBadge(page, { x: 500, y: 300 })
		expect(await numbers(page)).toEqual([1, 2])
	})

	test('Selecting a badge adds no step', async ({ page }) => {
		const id = await make(page, 'lifecycleBadge', { x: 600, y: 400 })
		await click(page, { x: 900, y: 600 })
		await click(page, middle(await readShape(page, id)))
		expect(await selectedIds(page)).toEqual([id])
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('Typing without committing adds no step', async ({ page }) => {
		await makeBadge(page, { x: 600, y: 400 })
		const { input } = badgeControls(page)
		await input.click()
		await input.fill('8')
		await page.keyboard.press('Escape')
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})
})

test.describe('The badge follows the language', () => {
	test('The tooltip changes with the language and the number stays', async ({ page }) => {
		await seed(page, { shapes: [badge('S', 600, 400, { number: 3 })], settings: FREE })
		await chooseLanguage(page, 'fr')
		await expect(page.getByTestId('shape-S')).toHaveAttribute(
			'aria-label',
			'Étape du cycle de vie 3 : Constitution',
		)
		await chooseLanguage(page, 'en')
		await expect(page.getByTestId('shape-S')).toHaveAttribute(
			'aria-label',
			'Lifecycle stage 3: Formation',
		)
		expect((await readShape(page, 'S')).number).toBe(3)
	})
})
