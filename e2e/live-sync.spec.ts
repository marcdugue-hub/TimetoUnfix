import { expect, type Page, test } from '@playwright/test'
import { BASE_TILE_KIND, make, openEditor, pressEscape, readShapes } from './helpers'
import { echoed, joinBoard, leave, openPair, placesOf, uniqueBoard } from './helpers/participants'

/**
 * The WebSocket connections a page opens, except the one of the Vite dev server (its hot reload,
 * which only the dev bench has, on the origin of the page).
 */
function boardSockets(page: Page): string[] {
	const opened: string[] = []
	page.on('websocket', (socket) => {
		const origin = new URL(page.url()).host
		if (new URL(socket.url()).host !== origin) opened.push(socket.url())
	})
	return opened
}

test('The board stays local without an online address › A page without an online address opens no connection', async ({
	page,
}) => {
	const opened = boardSockets(page)
	await openEditor(page)
	const id = await make(page, 'postIt', { x: 300, y: 300 })
	await pressEscape(page)
	expect((await readShapes(page)).map((s) => s.id)).toEqual([id])
	expect(id).toMatch(/^postIt-\d+$/)
	// Time for a connection a start-up would have opened.
	await page.waitForTimeout(500)
	expect(opened).toEqual([])
})

test('A participant who joins receives the board › A participant who joins sees the shapes already there', async ({
	browser,
}, info) => {
	const board = uniqueBoard(info.title)
	const first = await joinBoard(browser, board)
	const base = await make(first, BASE_TILE_KIND, { x: 400, y: 300 })
	const postIt = await make(first, 'postIt', { x: 1000, y: 300 })
	await pressEscape(first)
	const expected = await placesOf(first)
	expect(expected.map((s) => s.id)).toEqual([base, postIt])
	// The second participant opens the board once the server holds both shapes.
	await expect.poll(() => echoed(first, postIt)).toBe(true)
	const second = await joinBoard(browser, board)
	expect(await placesOf(second)).toEqual(expected)
	await leave([first, second])
})

test('The changes of one participant appear for the others › A created shape appears on the other page', async ({
	browser,
}, info) => {
	const [first, second] = await openPair(browser, uniqueBoard(info.title))
	const base = await make(first, BASE_TILE_KIND, { x: 400, y: 300 })
	const created = (await placesOf(first)).find((s) => s.id === base)
	expect(created?.kind).toBe(BASE_TILE_KIND)
	await expect.poll(() => placesOf(second)).toEqual([created])
	await leave([first, second])
})
