import { expect, type Page, test } from '@playwright/test'
import { make, pressEscape, readCamera, readDocument, setCamera } from './helpers'
import { idsOf, joinBoard, leave, openPair, uniqueBoard } from './helpers/participants'
import { patches } from './helpers/patches'

/**
 * Spec `board-interaction` (change `zoom-shortcuts-fit`): the fit on an online board. The e2e
 * config starts the server; each `test.describe` is a requirement, each test one of its scenarios.
 */

test.use({ locale: 'en-US' })

/** Two post-its far apart, made by `page` from the palette: their ids. */
async function makeTwoFarApart(page: Page): Promise<string[]> {
	await setCamera(page, { x: -1200, y: -1000, zoom: 0.2 })
	const ids: string[] = []
	for (const at of [
		{ x: 640, y: 360 },
		{ x: 1700, y: 800 },
	]) {
		ids.push(await make(page, 'postIt', at))
		await pressEscape(page)
	}
	return ids
}

/** The smallest distance between the shapes of the page and an edge of its board area. */
async function slackOfContent(page: Page): Promise<number> {
	const area = await page.getByTestId('board-area').boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	const camera = await readCamera(page)
	const shapes = (await readDocument(page)).shapes
	const left = Math.min(...shapes.map((s) => (s.x - camera.x) * camera.zoom))
	const top = Math.min(...shapes.map((s) => (s.y - camera.y) * camera.zoom))
	const right = Math.max(...shapes.map((s) => (s.x + s.w - camera.x) * camera.zoom))
	const bottom = Math.max(...shapes.map((s) => (s.y + s.h - camera.y) * camera.zoom))
	return Math.min(left, top, area.width - right, area.height - bottom)
}

test.describe('The fit keys are the physical keys and act on the board', () => {
	test('A fit sends no patch', async ({ browser }) => {
		const [ada, bob] = await openPair(browser, uniqueBoard('fit no patch'))
		await makeTwoFarApart(ada)
		await expect.poll(async () => (await idsOf(bob)).length).toBe(2)
		await setCamera(bob, { x: -6000, y: -5000, zoom: 1 })
		await bob.getByTestId('board').click({ position: { x: 600, y: 500 } })
		const adaCamera = await readCamera(ada)
		const adaDocument = await readDocument(ada)
		const bobCamera = await readCamera(bob)
		const sent = (await patches(bob)).length
		await bob.keyboard.press('Shift+1')
		await bob.keyboard.press('Shift+2')
		const fitted = await readCamera(bob)
		expect(fitted).not.toEqual(bobCamera)
		expect(await slackOfContent(bob)).toBeGreaterThanOrEqual(47.99)
		expect(await slackOfContent(bob)).toBeLessThanOrEqual(49)
		expect((await patches(bob)).length).toBe(sent)
		await bob.waitForTimeout(300)
		expect(await readCamera(ada)).toEqual(adaCamera)
		expect(await readDocument(ada)).toEqual(adaDocument)
		await leave([ada, bob])
	})

	test('A reader fits the content', async ({ browser }) => {
		const board = uniqueBoard('reader fit')
		const ada = await joinBoard(browser, board, { role: 'owner' })
		await makeTwoFarApart(ada)
		const reader = await joinBoard(browser, board, { role: 'reader' })
		await expect.poll(async () => (await idsOf(reader)).length).toBe(2)
		await setCamera(reader, { x: -6000, y: -5000, zoom: 1 })
		await reader.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await reader.keyboard.press('Shift+1')
		expect(await slackOfContent(reader)).toBeGreaterThanOrEqual(47.99)
		expect(await slackOfContent(reader)).toBeLessThanOrEqual(49)
		await leave([ada, reader])
	})
})
