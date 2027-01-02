import type { Browser, BrowserContextOptions, Page } from '@playwright/test'
import type { Shape } from '../../../apps/editor/src/core-pkg/board'
import { installLink } from './link'

/** The port of the board-server the Playwright config starts (collab-spike, design D8). */
export const SERVER_PORT = process.env.TTUFX_SERVER_PORT ?? '7171'

/** The text frames each participant's page received from the server. */
const received = new WeakMap<Page, string[]>()

/** A board name no other test uses, so that parallel workers never see each other's shapes. */
export function uniqueBoard(title: string): string {
	const slug = title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)
	return `${slug}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** The online address of a board on the test server. */
export function boardAddress(board: string, port: string = SERVER_PORT): string {
	return `ws://localhost:${port}/board/${board}`
}

/**
 * Opens one page joined to `board` in a browser context of its own (a participant), and waits
 * until the server welcomed it.
 */
export async function joinBoard(
	browser: Browser,
	board: string,
	opts: {
		delayMs?: number
		role?: 'owner' | 'guest' | 'reader'
		/** The ids of the pages shared with a guest of the address, comma-separated (sync-server, D6). */
		pages?: string
		/** Puts the connection under the test's control (`linkOf`, change `online-client`). */
		link?: boolean
		/** Prepares the page before it opens the board (routes, listeners; change `online-images`). */
		before?: (page: Page) => unknown
		/** The port of another board-server than the shared one (`startServer`). */
		port?: string
		/** The options of a device for the context: a phone or a tablet (change `mobile-touch`). */
		device?: BrowserContextOptions
	} = {},
): Promise<Page> {
	const context = await browser.newContext(opts.device)
	const page = await context.newPage()
	if (opts.delayMs) await delayBoard(page, opts.delayMs)
	if (opts.link) await installLink(page)
	if (opts.before) await opts.before(page)
	const frames: string[] = []
	received.set(page, frames)
	const welcomed = new Promise<void>((resolve) => {
		page.on('websocket', (socket) =>
			socket.on('framereceived', (frame) => {
				const text = String(frame.payload)
				frames.push(text)
				if (text.includes('"t":"welcome"')) resolve()
			}),
		)
	})
	// The role travels in the address of the page, which passes it along (change `sync-server`, D6).
	const role =
		(opts.role ? `&role=${opts.role}` : '') +
		(opts.pages !== undefined ? `&pages=${encodeURIComponent(opts.pages)}` : '')
	await page.goto(`/?e2e=1&board=${encodeURIComponent(boardAddress(board, opts.port))}${role}`)
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await Promise.race([
		welcomed,
		new Promise<never>((_, reject) =>
			setTimeout(() => reject(new Error(`no welcome from the server on board ${board}`)), 10_000),
		),
	])
	return page
}

/** Opens two participants on one board, one after the other. */
export async function openPair(
	browser: Browser,
	board: string,
	opts: { delayMs?: number } = {},
): Promise<[Page, Page]> {
	const first = await joinBoard(browser, board, opts)
	const second = await joinBoard(browser, board, opts)
	return [first, second]
}

/**
 * Delays every frame between `page` and the board server by `delayMs` each way, in order: the
 * network of a participant far from the server (about 50 ms each way, another continent).
 */
async function delayBoard(page: Page, delayMs: number): Promise<void> {
	await page.routeWebSocket(/\/board\//, (socket) => {
		const server = socket.connectToServer()
		socket.onMessage((message) => setTimeout(() => server.send(message), delayMs))
		server.onMessage((message) => setTimeout(() => socket.send(message), delayMs))
	})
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

/**
 * True when the server sent `page` a numbered patch that names `id`: from then on the board on the
 * server holds that change.
 */
export function echoed(page: Page, id: string): boolean {
	return (received.get(page) ?? []).some(
		(text) => text.includes('"t":"patch"') && text.includes(`"${id}"`),
	)
}

/** True when the server refused a message of `page` (an `error` frame). */
export function refused(page: Page): boolean {
	return (received.get(page) ?? []).some((text) => text.includes('"t":"error"'))
}

/** The id, kind, position and size of each shape a page holds, in paint order. */
export async function placesOf(
	page: Page,
): Promise<{ id: string; kind: string; x: number; y: number; w: number; h: number }[]> {
	return (await shapesOf(page)).map(({ id, kind, x, y, w, h }) => ({ id, kind, x, y, w, h }))
}

/** The author seed of the welcome the server sent `page` (change `author-scoped-ids`). */
export function welcomeSeed(page: Page): string {
	const welcome = (received.get(page) ?? []).find((text) => text.includes('"t":"welcome"'))
	if (!welcome) throw new Error('no welcome received')
	const seed = (JSON.parse(welcome) as { seed?: unknown }).seed
	if (typeof seed !== 'string') throw new Error(`the welcome holds no seed: ${welcome}`)
	return seed
}
