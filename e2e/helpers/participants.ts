import type { Browser, Page } from '@playwright/test'
import type { Shape } from '../../src/core-pkg/board'

/** The port of the board-server the Playwright config starts (collab-spike, design D8). */
export const SERVER_PORT = process.env.TTUFX_SERVER_PORT ?? '7171'

/** A board name no other test uses, so that parallel workers never see each other's shapes. */
export function uniqueBoard(title: string): string {
	const slug = title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)
	return `${slug}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** The online address of a board on the test server. */
export function boardAddress(board: string): string {
	return `ws://localhost:${SERVER_PORT}/board/${board}`
}

/**
 * Opens one page joined to `board` in a browser context of its own (a participant), and waits
 * until the server welcomed it.
 */
export async function joinBoard(browser: Browser, board: string): Promise<Page> {
	const context = await browser.newContext()
	const page = await context.newPage()
	const welcomed = new Promise<void>((resolve) => {
		page.on('websocket', (socket) =>
			socket.on('framereceived', (frame) => {
				if (String(frame.payload).includes('"t":"welcome"')) resolve()
			}),
		)
	})
	await page.goto(`/?e2e=1&board=${encodeURIComponent(boardAddress(board))}`)
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await welcomed
	return page
}

/** Opens `count` participants on one new board, one after the other. */
export async function openParticipants(
	browser: Browser,
	count: number,
	board: string,
): Promise<Page[]> {
	const pages: Page[] = []
	for (let i = 0; i < count; i++) pages.push(await joinBoard(browser, board))
	return pages
}

/** The shapes a participant's page holds, in paint order. */
export async function shapesOf(page: Page): Promise<Shape[]> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.readDocument().shapes
	})
}

/** The ids a participant's page holds, in paint order. */
export async function idsOf(page: Page): Promise<string[]> {
	return (await shapesOf(page)).map((s) => s.id)
}

/** Closes the context of every participant. */
export async function leave(pages: readonly Page[]): Promise<void> {
	for (const page of pages) await page.context().close()
}
