import { type Browser, expect, type Page, test } from '@playwright/test'
import { createShape, dragShapeBy, make, pressEscape } from './helpers'
import { linkOf } from './helpers/link'
import { joinBoard, leave, placesOf, uniqueBoard } from './helpers/participants'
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
