import { expect, test } from '@playwright/test'
import { dragTile, undo } from './helpers'
import { currentPage } from './helpers/pages'
import { joinBoard, leave, placesOf, refused, uniqueBoard } from './helpers/participants'

/** A client point well inside the board, clear of the palette and the toolbars. */
const DROP = { x: 640, y: 380 }

test.describe('A drop on an online board is an ordinary creation', () => {
	test("A guest's drop on a shared page appears for the owner", async ({ browser }, info) => {
		const board = uniqueBoard(info.title)
		const owner = await joinBoard(browser, board)
		const first = await currentPage(owner)
		const guest = await joinBoard(browser, board, { role: 'guest', pages: first })
		await dragTile(guest, 'crewBar', DROP)
		await expect.poll(() => placesOf(guest).then((p) => p.map((s) => s.kind))).toEqual(['crewBar'])
		const dropped = await placesOf(guest)
		await expect.poll(() => placesOf(owner)).toEqual(dropped)
		expect(refused(guest)).toBe(false)
		// The guest's undo removes it from both pages.
		await undo(guest)
		await expect.poll(() => placesOf(guest)).toEqual([])
		await expect.poll(() => placesOf(owner)).toEqual([])
		await leave([owner, guest])
	})

	test("A guest's drop on a page not shared disappears", async ({ browser }, info) => {
		const board = uniqueBoard(info.title)
		const owner = await joinBoard(browser, board)
		const guest = await joinBoard(browser, board, { role: 'guest', pages: 'elsewhere' })
		await dragTile(guest, 'crewBar', DROP)
		await expect.poll(() => refused(guest)).toBe(true)
		await expect.poll(() => placesOf(guest)).toEqual([])
		await owner.waitForTimeout(300)
		expect(await placesOf(owner)).toEqual([])
		await leave([owner, guest])
	})
})
