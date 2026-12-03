import { expect, type Page, test } from '@playwright/test'
import { duplicateShortcut } from './helpers/clipboard'
import { readHistory } from './helpers/editor'
import { redo, undo } from './helpers/gestures'
import {
	dropFiles,
	fileAlert,
	images,
	importImages,
	jpeg300x200,
	type PickedFile,
	pictureOf,
	png200x100,
	pngOf,
	svgFile,
} from './helpers/images'
import { linkOf } from './helpers/link'
import { joinBoard, leave, uniqueBoard } from './helpers/participants'

/**
 * `online-images`: the images of an online board are sent to the server first and every
 * participant's page fetches them (specs `image-import`, `online-client`). The shared server of
 * the Playwright config (`TTUFX_SERVER_PORT`).
 */

/** The media requests a page makes, counted by address. */
function watchMedia(page: Page): string[] {
	const seen: string[] = []
	page.on('request', (request) => {
		if (/\/media(\/|$)/.test(new URL(request.url()).pathname)) seen.push(request.url())
	})
	return seen
}

/** Waits until the picture of every image of `page` loaded, and answers their ids. */
async function loadedPictures(page: Page, count: number): Promise<string[]> {
	await expect.poll(async () => (await images(page)).length).toBe(count)
	const ids = (await images(page)).map((s) => s.id)
	for (const id of ids) {
		await expect(pictureOf(page, id)).toHaveAttribute('data-state', 'loaded', { timeout: 10_000 })
	}
	return ids
}

/** The bytes the page holds for each asset, as text. */
async function assetTexts(page: Page): Promise<string[]> {
	const assets = await page.evaluate(() => window.__e2e?.readAssets() ?? [])
	return assets.map((a) => Buffer.from(a.bytes).toString('latin1'))
}

test.describe('An image added to an online document is sent to the server first', () => {
	test("An imported PNG appears on the other participant's page", async ({ browser }) => {
		const board = uniqueBoard('online png')
		const first = await joinBoard(browser, board)
		const second = await joinBoard(browser, board)
		await importImages(first, [png200x100()])
		const [mine] = await images(first)
		const ids = await loadedPictures(second, 1)
		const [theirs] = await images(second)
		expect(ids).toEqual([mine?.id])
		expect(theirs).toMatchObject({ id: mine?.id, x: mine?.x, y: mine?.y, w: 200, h: 100 })
		await leave([first, second])
	})

	test("A guest's image appears on the owner's page", async ({ browser }) => {
		const board = uniqueBoard('online guest')
		const owner = await joinBoard(browser, board)
		const guest = await joinBoard(browser, board, { role: 'guest' })
		await dropFiles(guest, [jpeg300x200()], { x: 500, y: 400 })
		expect(await images(guest)).toHaveLength(1)
		await loadedPictures(owner, 1)
		await leave([owner, guest])
	})

	test('An SVG reaches the other page sanitized', async ({ browser }) => {
		const board = uniqueBoard('online svg')
		const first = await joinBoard(browser, board)
		const second = await joinBoard(browser, board)
		const file: PickedFile = svgFile(
			'logo.svg',
			'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><script>window.hit = 1</script><rect width="10" height="10" fill="red"/></svg>',
		)
		await importImages(first, [file])
		await loadedPictures(second, 1)
		expect(await second.locator('script', { hasText: 'window.hit' }).count()).toBe(0)
		const texts = await assetTexts(second)
		expect(texts).toHaveLength(1)
		expect(texts[0]).toContain('<rect')
		expect(texts[0]).not.toContain('script')
		await leave([first, second])
	})

	test('A page that is not online sends no image', async ({ page }) => {
		const media = watchMedia(page)
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await importImages(page, [png200x100()])
		expect(await images(page)).toHaveLength(1)
		expect(await fileAlert(page)).toBeNull()
		expect(media).toEqual([])
	})
})

test.describe('An image added to an online document is sent to the server first', () => {
	test('Importing in an online document is one undo step', async ({ browser }) => {
		const board = uniqueBoard('online undo')
		const first = await joinBoard(browser, board)
		const second = await joinBoard(browser, board)
		const before = await readHistory(first)
		await importImages(first, [png200x100()])
		const [image] = await loadedPictures(second, 1)
		expect((await readHistory(first)).undo).toBe(before.undo + 1)
		await undo(first)
		await expect.poll(async () => (await images(first)).length).toBe(0)
		await expect.poll(async () => (await images(second)).length).toBe(0)
		await redo(first)
		expect((await images(first)).map((s) => s.id)).toEqual([image])
		expect(await loadedPictures(second, 1)).toEqual([image])
		await leave([first, second])
	})
})

test.describe('The page fetches the pictures of the board from the server', () => {
	test('A participant who joins later sees the images', async ({ browser }) => {
		const board = uniqueBoard('online later')
		const owner = await joinBoard(browser, board)
		await importImages(owner, [png200x100(), jpeg300x200()])
		const guest = await joinBoard(browser, board, { role: 'guest' })
		await loadedPictures(guest, 2)
		await leave([owner, guest])
	})

	test('A picture altered on the way is not shown', async ({ browser }) => {
		const board = uniqueBoard('online altered')
		const owner = await joinBoard(browser, board)
		await importImages(owner, [png200x100()])
		const other = pngOf(30, 30, [], [10, 200, 10])
		const second = await joinBoard(browser, board, {
			before: (page) =>
				page.route(/\/media\/[0-9a-f]{64}$/, (route) =>
					route.fulfill({ status: 200, contentType: 'image/png', body: other }),
				),
		})
		await expect.poll(async () => (await images(second)).length).toBe(1)
		const [image] = await images(second)
		await expect(
			second.locator(`[data-shape-id="${image?.id}"] [data-part="picture-missing"]`),
		).toHaveCount(1)
		// The fetch had time to come back: the asset it brought was dropped.
		await second.waitForTimeout(500)
		expect(await assetTexts(second)).toEqual([])
		await expect(
			second.locator(`[data-shape-id="${image?.id}"] [data-part="picture-missing"]`),
		).toHaveCount(1)
		await leave([owner, second])
	})

	test('A picture is fetched once', async ({ browser }) => {
		const board = uniqueBoard('online once')
		const first = await joinBoard(browser, board)
		let media: string[] = []
		const second = await joinBoard(browser, board, {
			before: (page) => {
				media = watchMedia(page)
			},
		})
		await importImages(first, [png200x100()])
		await duplicateShortcut(first)
		await duplicateShortcut(first)
		await expect.poll(async () => (await images(first)).length).toBe(3)
		await loadedPictures(second, 3)
		const [image] = await images(second)
		const fetched = media.filter((url) => image?.asset && url.endsWith(`/media/${image.asset}`))
		expect(fetched).toHaveLength(1)
		await leave([first, second])
	})

	test('The images come back after a reconnection', async ({ browser }) => {
		const board = uniqueBoard('online reconnect')
		const first = await joinBoard(browser, board)
		const second = await joinBoard(browser, board, { link: true })
		const link = linkOf(second)
		link.refuse(1_000)
		await link.cut()
		await expect(second.getByTestId('reconnect-banner')).toHaveCount(1)
		await importImages(first, [png200x100()])
		link.refuse(0)
		await expect(second.getByTestId('reconnect-banner')).toHaveCount(0, { timeout: 15_000 })
		await loadedPictures(second, 1)
		await leave([first, second])
	})
})
