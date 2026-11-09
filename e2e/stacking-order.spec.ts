import { expect, test } from '@playwright/test'
import {
	addCard,
	click,
	drawnOrder,
	duplicateShortcut,
	freeText,
	importImages,
	make,
	openEditor,
	png200x100,
	postIt,
	pressEscape,
	pressLegend,
	readShapes,
	seed,
	selectedIds,
	viewCenter,
} from './helpers'

/** The kinds of the free stack (spec `stacking-order`): every other kind is an unFIX element. */
const FREE = ['postIt', 'text', 'image', 'card', 'legend']

/** The ids of the document in paint order. */
async function order(page: import('@playwright/test').Page): Promise<string[]> {
	return (await readShapes(page)).map((s) => s.id)
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The free elements form one stack above every unFIX element', () => {
	test('The free kinds are drawn above every unFIX element', async ({ page }) => {
		const c = await viewCenter(page)
		const note = await make(page, 'postIt', { x: c.x - 450, y: c.y + 150 })
		await pressEscape(page)
		await make(page, 'text', { x: c.x + 300, y: c.y - 200 })
		await pressEscape(page)
		await pressLegend(page)
		await importImages(page, [png200x100()])
		await addCard(page)
		await make(page, 'baseStronglyAligned', { x: c.x - 450, y: c.y + 150 })
		const crew = await make(page, 'crewBar', { x: c.x - 450, y: c.y + 150 })
		await make(page, 'avatar', { x: c.x - 400, y: c.y + 150 })
		await make(page, 'starMaintenance', { x: c.x - 380, y: c.y + 220 })
		const shapes = await readShapes(page)
		const kinds = shapes.map((s) => s.kind)
		expect(kinds).toHaveLength(9)
		const lastUnfix = kinds.length - 1 - [...kinds].reverse().findIndex((k) => !FREE.includes(k))
		const firstFree = kinds.findIndex((k) => FREE.includes(k))
		expect(lastUnfix).toBeLessThan(firstFree)
		// The free elements keep the order of their creation, the newest on top.
		expect(kinds.slice(4)).toEqual(['postIt', 'text', 'legend', 'image', 'card'])
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(note)).toBeGreaterThan(drawn.indexOf(crew))
		await pressEscape(page)
		await click(page, { x: c.x - 500, y: c.y + 150 })
		expect(await selectedIds(page)).toEqual([note])
	})

	test('A new free element goes on top of the free stack whatever its kind', async ({ page }) => {
		const c = await viewCenter(page)
		await make(page, 'text', c)
		await pressEscape(page)
		await make(page, 'postIt', c)
		await pressEscape(page)
		await importImages(page, [png200x100()])
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['text', 'postIt', 'image'])
		const image = (await readShapes(page))[2]?.id
		await pressEscape(page)
		await click(page, c)
		expect(await selectedIds(page)).toEqual([image])
	})

	test('A free element stays above unFIX elements created later', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [postIt('P', c.x - 100, c.y - 100)] })
		const crew = await make(page, 'crewPlatform', c)
		const ids = await order(page)
		expect(ids.indexOf(crew)).toBeLessThan(ids.indexOf('P'))
		await pressEscape(page)
		await click(page, c)
		expect(await selectedIds(page)).toEqual(['P'])
	})
})

test.describe('Copies of free elements go on top of the free stack in their order', () => {
	test('Duplicated free elements go on top in their order', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('A', 100, 100),
				freeText('B', 400, 100, { text: 'Plan' }),
				postIt('C', 700, 100),
			],
		})
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 450, y: 110 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		await duplicateShortcut(page)
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(5)
		const [copyA, copyB] = shapes.slice(3)
		expect(shapes[2]?.id).toBe('C')
		expect(copyA?.kind).toBe('postIt')
		expect(copyA?.x).toBe(124)
		expect(copyB?.kind).toBe('text')
		expect(copyB?.x).toBe(424)
	})
})
