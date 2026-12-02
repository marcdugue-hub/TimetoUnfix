import { expect, type Page, test } from '@playwright/test'
import { make, openEditor, pressEscape, readShapes } from './helpers'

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
