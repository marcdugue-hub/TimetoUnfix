import { dragTile, readShapes, seed, selectedIds, toScreen, undo } from '../e2e/helpers'
import { expect, test } from './helpers/session'

test.describe('A palette tile can be dragged onto the board', () => {
	test('Desktop: a tile dropped on the board creates its element', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [] })
		const board = await s.page.getByTestId('board').boundingBox()
		if (!board) throw new Error('no board')
		const drop = { x: board.x + board.width / 2, y: board.y + board.height / 2 }
		await dragTile(s.page, 'crewBar', drop)
		const shapes = await readShapes(s.page)
		expect(shapes.map((x) => x.kind)).toEqual(['crewBar'])
		const [bar] = shapes
		if (!bar) throw new Error('no bar')
		const center = await toScreen(s.page, { x: bar.x + bar.w / 2, y: bar.y + bar.h / 2 })
		expect(Math.abs(center.x - drop.x)).toBeLessThanOrEqual(1)
		expect(Math.abs(center.y - drop.y)).toBeLessThanOrEqual(1)
		expect(await selectedIds(s.page)).toEqual([bar.id])
		await undo(s.page)
		await expect.poll(() => readShapes(s.page)).toEqual([])
	})
})
