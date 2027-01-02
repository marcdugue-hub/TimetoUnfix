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
import { chooseLanguage } from './helpers/properties'
import { startServer } from './helpers/server'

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

/** A PNG file named `name`, of `w` by `h` pixels of one colour, with no metadata. */
function pngNamed(name: string, w: number, h: number, rgb: number[]): PickedFile {
	return { name, mimeType: 'image/png', buffer: pngOf(w, h, [], rgb) }
}

test.describe('An image the server refuses is not placed', () => {
	test('An image beyond the quota shows a message', async ({ browser }) => {
		const server = await startServer('admin_quota_bytes = 10')
		try {
			const board = uniqueBoard('refuses quota')
			const owner = await joinBoard(browser, board, { port: server.port })
			const second = await joinBoard(browser, board, { port: server.port })
			const before = await readHistory(owner)
			await importImages(owner, [pngNamed('big.png', 40, 40, [1, 2, 3])])
			expect(await images(owner)).toEqual([])
			expect(await fileAlert(owner)).toBe('big.png: The storage space of this board is full.')
			expect((await readHistory(owner)).undo).toBe(before.undo)
			await owner.waitForTimeout(300)
			expect(await images(second)).toEqual([])
			await leave([owner, second])
		} finally {
			await server.stop()
		}
	})

	test('An image under the minimum free disk shows a message', async ({ browser }) => {
		const server = await startServer('min_free_disk_gb = 1000000000')
		try {
			const owner = await joinBoard(browser, uniqueBoard('refuses disk'), { port: server.port })
			await importImages(owner, [pngNamed('a.png', 20, 20, [4, 5, 6])])
			expect(await images(owner)).toEqual([])
			expect(await fileAlert(owner)).toBe('a.png: The server has no space left for images.')
			await leave([owner])
		} finally {
			await server.stop()
		}
	})

	test('An image that cannot be sent shows a message', async ({ browser }) => {
		const owner = await joinBoard(browser, uniqueBoard('refuses unreachable'), {
			before: (page) =>
				page.route(/\/board\/[^/]+\/media$/, (route) =>
					route.request().method() === 'POST' ? route.abort() : route.continue(),
				),
		})
		await importImages(owner, [pngNamed('a.png', 20, 20, [7, 8, 9])])
		expect(await images(owner)).toEqual([])
		expect(await fileAlert(owner)).toBe('a.png: The image could not be sent to the server.')
		await leave([owner])
	})

	test('A reader cannot add an image', async ({ browser }) => {
		const board = uniqueBoard('refuses reader')
		const owner = await joinBoard(browser, board)
		const reader = await joinBoard(browser, board, { role: 'reader' })
		// A reader is offered no Import image button (change `page-tool-sets`): it drops the file.
		await expect(reader.getByTestId('palette-import-image')).toHaveCount(0)
		await dropFiles(reader, [pngNamed('a.png', 20, 20, [9, 8, 7])], { x: 500, y: 400 })
		expect(await images(reader)).toEqual([])
		expect(await fileAlert(reader)).toBe('a.png: You cannot add images to this board.')
		await owner.waitForTimeout(300)
		expect(await images(owner)).toEqual([])
		await leave([owner, reader])
	})

	test('A refused image does not stop the others', async ({ browser }) => {
		const small = pngNamed('small.png', 4, 4, [1, 1, 1])
		const large = pngNamed('large.png', 200, 200, [2, 2, 2])
		const server = await startServer(`admin_quota_bytes = ${small.buffer.length + 1}`)
		try {
			const board = uniqueBoard('refuses others')
			const owner = await joinBoard(browser, board, { port: server.port })
			const second = await joinBoard(browser, board, { port: server.port })
			const before = await readHistory(owner)
			await importImages(owner, [small, large])
			expect(await images(owner)).toHaveLength(1)
			expect(await fileAlert(owner)).toBe('large.png: The storage space of this board is full.')
			expect((await readHistory(owner)).undo).toBe(before.undo + 1)
			await loadedPictures(second, 1)
			await leave([owner, second])
		} finally {
			await server.stop()
		}
	})
})

/** Imports `file` on `page` in English, then in French after `switchToFrench`: the two alerts. */
async function bothAlerts(
	page: Page,
	file: () => PickedFile,
	switchToFrench: () => Promise<void>,
): Promise<[string | null, string | null]> {
	await importImages(page, [file()])
	const en = await fileAlert(page)
	await switchToFrench()
	await importImages(page, [file()])
	return [en, await fileAlert(page)]
}

test.describe('The online image refusals are named in both languages', () => {
	test('The quota message is written in both languages', async ({ browser }) => {
		const server = await startServer('admin_quota_bytes = 10')
		try {
			const owner = await joinBoard(browser, uniqueBoard('lang quota'), { port: server.port })
			const file = () => pngNamed('big.png', 40, 40, [1, 2, 3])
			expect(await bothAlerts(owner, file, () => chooseLanguage(owner, 'fr'))).toEqual([
				'big.png: The storage space of this board is full.',
				"big.png: L'espace de stockage de ce tableau est plein.",
			])
			await leave([owner])
		} finally {
			await server.stop()
		}
	})

	test('The disk message is written in both languages', async ({ browser }) => {
		const server = await startServer('min_free_disk_gb = 1000000000')
		try {
			const owner = await joinBoard(browser, uniqueBoard('lang disk'), { port: server.port })
			const file = () => pngNamed('a.png', 20, 20, [4, 5, 6])
			expect(await bothAlerts(owner, file, () => chooseLanguage(owner, 'fr'))).toEqual([
				'a.png: The server has no space left for images.',
				"a.png: Le serveur n'a plus de place pour les images.",
			])
			await leave([owner])
		} finally {
			await server.stop()
		}
	})

	test('The reader message is written in both languages', async ({ browser }) => {
		const board = uniqueBoard('lang reader')
		const owner = await joinBoard(browser, board)
		const reader = await joinBoard(browser, board, { role: 'reader' })
		const file = () => pngNamed('a.png', 20, 20, [9, 8, 7])
		// A reader is offered no Import image button (change `page-tool-sets`): it drops the file.
		await expect(reader.getByTestId('palette-import-image')).toHaveCount(0)
		await dropFiles(reader, [file()], { x: 500, y: 400 })
		const en = await fileAlert(reader)
		await chooseLanguage(owner, 'fr')
		await expect.poll(() => reader.evaluate(() => document.documentElement.lang)).toBe('fr')
		await dropFiles(reader, [file()], { x: 500, y: 400 })
		const alerts = [en, await fileAlert(reader)]
		expect(alerts).toEqual([
			'a.png: You cannot add images to this board.',
			"a.png: Vous ne pouvez pas ajouter d'images à ce tableau.",
		])
		await leave([owner, reader])
	})

	test('The sending message is written in both languages', async ({ browser }) => {
		const owner = await joinBoard(browser, uniqueBoard('lang sending'), {
			before: (page) =>
				page.route(/\/board\/[^/]+\/media$/, (route) =>
					route.request().method() === 'POST' ? route.abort() : route.continue(),
				),
		})
		const file = () => pngNamed('a.png', 20, 20, [7, 8, 9])
		expect(await bothAlerts(owner, file, () => chooseLanguage(owner, 'fr'))).toEqual([
			'a.png: The image could not be sent to the server.',
			"a.png: L'image n'a pas pu être envoyée au serveur.",
		])
		await leave([owner])
	})

	test('A shown online refusal follows a change of language', async ({ browser }) => {
		const server = await startServer('admin_quota_bytes = 10')
		try {
			const owner = await joinBoard(browser, uniqueBoard('lang follows'), { port: server.port })
			await importImages(owner, [pngNamed('big.png', 40, 40, [1, 2, 3])])
			expect(await fileAlert(owner)).toBe('big.png: The storage space of this board is full.')
			await chooseLanguage(owner, 'fr')
			await expect
				.poll(() => fileAlert(owner))
				.toBe("big.png: L'espace de stockage de ce tableau est plein.")
			await leave([owner])
		} finally {
			await server.stop()
		}
	})
})

/** The port of the board-server that serves the built page (tooling/playwright/playwright.config.ts). */
const SERVED_PORT = process.env.TTUFX_SERVED_PORT ?? '7172'

/** A page of the built web page served by the server, on `board`, that records every violation. */
async function servedPage(
	browser: import('@playwright/test').Browser,
	board: string,
): Promise<{ page: Page; violations: () => Promise<string[]> }> {
	const context = await browser.newContext()
	const page = await context.newPage()
	await page.addInitScript(() => {
		const seen: string[] = []
		;(window as unknown as { __violations: string[] }).__violations = seen
		document.addEventListener('securitypolicyviolation', (event) => {
			seen.push(`${event.violatedDirective} ${event.blockedURI}`)
		})
	})
	const errors: string[] = []
	page.on('console', (message) => {
		if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
			errors.push(message.text())
		}
	})
	const welcomed = new Promise<void>((resolve) => {
		page.on('websocket', (socket) =>
			socket.on('framereceived', (frame) => {
				if (String(frame.payload).includes('"t":"welcome"')) resolve()
			}),
		)
	})
	await page.goto(`http://127.0.0.1:${SERVED_PORT}/?e2e=1&board=${board}`)
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await welcomed
	return {
		page,
		violations: async () => [
			...(await page.evaluate(
				() => (window as unknown as { __violations: string[] }).__violations,
			)),
			...errors,
		],
	}
}

test.describe('The served page shares images under the content security policy', () => {
	test('The served page shares an image under the policy', async ({ browser }) => {
		const board = uniqueBoard('served images')
		const first = await servedPage(browser, board)
		const second = await servedPage(browser, board)
		await importImages(first.page, [png200x100()])
		await loadedPictures(second.page, 1)
		expect(await first.violations()).toEqual([])
		expect(await second.violations()).toEqual([])
		await leave([first.page, second.page])
	})
})
