import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	BASE_TILE_KIND,
	createShape,
	dragShapeBy,
	make,
	pressEscape,
	readCamera,
	undo,
} from './helpers'
import {
	confirmExport,
	exportButton,
	exportDialog,
	exportShortcut,
	openExport,
	setExportChoices,
} from './helpers/export'
import { linkOf } from './helpers/link'
import { createPage, currentPage, pageAt, switchPage } from './helpers/pages'
import { echoed, joinBoard, leave, placesOf, uniqueBoard } from './helpers/participants'
import { chooseLanguage } from './helpers/properties'

/** The banner an online page shows while its connection is lost. */
function banner(page: Page) {
	return page.getByTestId('reconnect-banner')
}

/** Loses the connection of `page` and keeps it lost: every attempt to join again is refused. */
async function loseConnection(page: Page): Promise<void> {
	const link = linkOf(page)
	link.refuse(1_000)
	await link.cut()
}

/** Gives `page` its connection back: its next attempt reaches the server. */
function restoreConnection(page: Page): void {
	linkOf(page).refuse(0)
}

/** Waits until `page` has joined its board again: the banner is gone (the backoff is at most 10 s). */
async function rejoined(page: Page): Promise<void> {
	await expect(banner(page)).toHaveCount(0, { timeout: 15_000 })
}

/**
 * Two participants on a new board holding one post-it the first created; the second's connection
 * is under the test's control.
 */
async function pairWithPostIt(
	browser: Browser,
	title: string,
): Promise<{ first: Page; second: Page; id: string }> {
	const board = uniqueBoard(title)
	const first = await joinBoard(browser, board)
	const second = await joinBoard(browser, board, { link: true })
	const id = await make(first, 'postIt', { x: 400, y: 300 })
	await pressEscape(first)
	await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
	return { first, second, id }
}

test('A lost connection makes the board read-only › The banner shows when the connection is lost', async ({
	browser,
}, info) => {
	const page = await joinBoard(browser, uniqueBoard(info.title), { link: true })
	await expect(banner(page)).toHaveCount(0)
	await loseConnection(page)
	await expect(banner(page)).toHaveText('Reconnecting…', { timeout: 1_000 })
	await leave([page])
})

test('A lost connection makes the board read-only › A gesture while reconnecting changes nothing', async ({
	browser,
}, info) => {
	const { first, second, id } = await pairWithPostIt(browser, info.title)
	const before = await placesOf(second)
	await loseConnection(second)
	await expect(banner(second)).toBeVisible()
	await createShape(second, 'postIt', { x: 900, y: 300 })
	await pressEscape(second)
	await dragShapeBy(second, id, { x: 200, y: 0 })
	expect(await placesOf(second)).toEqual(before)
	// Time for a patch the second page would have sent to reach the first.
	await second.waitForTimeout(500)
	expect(await placesOf(first)).toEqual(before)
	await leave([first, second])
})

test('The reconnection banner is named in both languages › The banner is named in French', async ({
	browser,
}, info) => {
	const page = await joinBoard(browser, uniqueBoard(info.title), { link: true })
	await chooseLanguage(page, 'fr')
	await loseConnection(page)
	await expect(banner(page)).toHaveText('Reconnexion…', { timeout: 1_000 })
	await leave([page])
})

test('The page reconnects and resynchronises › The page shows the changes made while it was away', async ({
	browser,
}, info) => {
	const { first, second } = await pairWithPostIt(browser, info.title)
	await loseConnection(second)
	await expect(banner(second)).toBeVisible()
	const created = await make(first, 'postIt', { x: 900, y: 300 })
	await pressEscape(first)
	await expect.poll(() => echoed(first, created)).toBe(true)
	restoreConnection(second)
	await rejoined(second)
	await expect.poll(() => placesOf(second)).toEqual(await placesOf(first))
	await leave([first, second])
})

test('The page reconnects and resynchronises › The board is editable again after the reconnection', async ({
	browser,
}, info) => {
	const { first, second } = await pairWithPostIt(browser, info.title)
	await loseConnection(second)
	await expect(banner(second)).toBeVisible()
	restoreConnection(second)
	await rejoined(second)
	const base = await make(second, BASE_TILE_KIND, { x: 900, y: 500 })
	const placed = (await placesOf(second)).find((s) => s.id === base)
	expect(placed?.kind).toBe(BASE_TILE_KIND)
	await expect.poll(async () => (await placesOf(first)).find((s) => s.id === base)).toEqual(placed)
	await leave([first, second])
})

test('The page reconnects and resynchronises › The page keeps its view after the reconnection', async ({
	browser,
}, info) => {
	const page = await joinBoard(browser, uniqueBoard(info.title), { link: true })
	await createPage(page)
	const second = await pageAt(page, 1)
	await expect.poll(() => echoed(page, second)).toBe(true)
	await switchPage(page, second)
	await page.evaluate(() => window.__e2e?.setCamera({ x: 120, y: 80, zoom: 2 }))
	expect(await currentPage(page)).toBe(second)
	await loseConnection(page)
	await expect(banner(page)).toBeVisible()
	restoreConnection(page)
	await rejoined(page)
	expect(await currentPage(page)).toBe(second)
	expect(await readCamera(page)).toEqual({ x: 120, y: 80, zoom: 2 })
	await leave([page])
})

test('The page reconnects and resynchronises › The page retries until the server answers', async ({
	browser,
}, info) => {
	const page = await joinBoard(browser, uniqueBoard(info.title), { link: true })
	const link = linkOf(page)
	link.refuse(3)
	const lost = Date.now()
	await link.cut()
	await expect(banner(page)).toBeVisible()
	await rejoined(page)
	const times = [lost, ...link.attempts().filter((at) => at >= lost)]
	expect(times).toHaveLength(5)
	const delays = times.slice(1).map((at, i) => at - (times[i] as number))
	for (let i = 1; i < delays.length; i++) {
		expect(delays[i] as number).toBeGreaterThan(delays[i - 1] as number)
	}
	await leave([page])
})

/** Two participants on a new board; the first, whose connection is under control, created a post-it. */
async function firstCreated(
	browser: Browser,
	title: string,
): Promise<{ first: Page; second: Page; id: string }> {
	const board = uniqueBoard(title)
	const first = await joinBoard(browser, board, { link: true })
	const second = await joinBoard(browser, board)
	const id = await make(first, 'postIt', { x: 400, y: 300 })
	await pressEscape(first)
	await expect.poll(() => echoed(first, id)).toBe(true)
	await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
	return { first, second, id }
}

test('A read-only board records no step › Undo while reconnecting does nothing', async ({
	browser,
}, info) => {
	const { first, second, id } = await firstCreated(browser, info.title)
	await loseConnection(first)
	await expect(banner(first)).toBeVisible()
	await undo(first)
	expect((await placesOf(first)).map((s) => s.id)).toEqual([id])
	restoreConnection(first)
	await rejoined(first)
	expect((await placesOf(first)).map((s) => s.id)).toEqual([id])
	// Time for a patch the first page would have sent to reach the second.
	await first.waitForTimeout(500)
	expect((await placesOf(second)).map((s) => s.id)).toEqual([id])
	await leave([first, second])
})

test('The history is empty after a resynchronisation › Undo after a reconnection does nothing', async ({
	browser,
}, info) => {
	const { first, second, id } = await firstCreated(browser, info.title)
	await loseConnection(first)
	await expect(banner(first)).toBeVisible()
	restoreConnection(first)
	await rejoined(first)
	await undo(first)
	expect((await placesOf(first)).map((s) => s.id)).toEqual([id])
	await first.waitForTimeout(500)
	expect((await placesOf(second)).map((s) => s.id)).toEqual([id])
	await leave([first, second])
})

for (const role of ['guest', 'reader'] as const) {
	test(`Guests and readers cannot export › A ${role} cannot export`, async ({ browser }, info) => {
		const board = uniqueBoard(info.title)
		const owner = await joinBoard(browser, board)
		const other = await joinBoard(browser, board, { role })
		const id = await make(owner, 'postIt', { x: 400, y: 300 })
		await pressEscape(owner)
		await expect.poll(async () => (await placesOf(other)).map((s) => s.id)).toEqual([id])
		await expect(exportButton(other)).toBeDisabled()
		await exportShortcut(other)
		// Time for a dialog the shortcut would have opened.
		await other.waitForTimeout(500)
		await expect(exportDialog(other)).toHaveCount(0)
		await leave([owner, other])
	})
}

/** The port of the board-server that serves the built page (tooling/playwright/playwright.config.ts). */
const SERVED_PORT = process.env.TTUFX_SERVED_PORT ?? '7172'

test('The online page runs under the content security policy of the server › The served page works under the policy', async ({
	browser,
}, info) => {
	const context = await browser.newContext({ acceptDownloads: true })
	const page = await context.newPage()
	// Every violation the page reports, from its very start.
	await page.addInitScript(() => {
		const seen: string[] = []
		;(window as unknown as { __violations: string[] }).__violations = seen
		document.addEventListener('securitypolicyviolation', (event) => {
			seen.push(`${event.violatedDirective} ${event.blockedURI}`)
		})
	})
	const policyErrors: string[] = []
	page.on('console', (message) => {
		if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
			policyErrors.push(message.text())
		}
	})
	const welcomed = new Promise<void>((resolve) => {
		page.on('websocket', (socket) =>
			socket.on('framereceived', (frame) => {
				if (String(frame.payload).includes('"t":"welcome"')) resolve()
			}),
		)
	})
	const board = uniqueBoard(info.title)
	const response = await page.goto(`http://127.0.0.1:${SERVED_PORT}/?e2e=1&board=${board}`)
	const policy = (await response?.allHeaders())?.['content-security-policy'] ?? ''
	expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval'")
	expect(policy).toContain("connect-src 'self' wss:")
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await welcomed
	const id = await make(page, 'postIt', { x: 400, y: 300 })
	await pressEscape(page)
	expect((await placesOf(page)).map((s) => s.id)).toEqual([id])
	await openExport(page)
	await setExportChoices(page, { format: 'png' })
	const file = await confirmExport(page)
	expect(file.name).toMatch(/\.png$/)
	expect(file.bytes.length).toBeGreaterThan(0)
	const violations = await page.evaluate(
		() => (window as unknown as { __violations: string[] }).__violations,
	)
	expect(violations).toEqual([])
	expect(policyErrors).toEqual([])
	await context.close()
})
