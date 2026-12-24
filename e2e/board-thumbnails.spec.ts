import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	type Fake,
	type SignedInServer,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { callServer, documentsPage, onDocuments, row } from './helpers/documents'
import { centerOf, readCamera, readDocument, selectedIds } from './helpers/editor'
import { postIt } from './helpers/fixtures'
import { click, dragShapeBy, make, pressEscape, undo } from './helpers/gestures'
import { joinAs, linkAddress, makeLink, openLink } from './helpers/links'
import type { TestOwner } from './helpers/owners'
import { chooseBackground, currentPage, pageAction, switchPage } from './helpers/pages'
import { openOwnBoard } from './helpers/templates'
import {
	boardOfPages,
	isThumbnailRequest,
	previewOf,
	previewPixels,
	previewSent,
} from './helpers/thumbnails'

/**
 * The previews of the boards on the documents page (change `board-thumbnails`): the fake provider
 * and a signed-in server of their own for the file, one owner per test in a browser of its own, so
 * that each test sees only its own boards. Page backgrounds `#ffe2df` and `#d6edfe` tell the first
 * page apart (design D6).
 */
const OWNERS: readonly string[] = Array.from(
	{ length: 20 },
	(_, i) => `thumb-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

const PINK = '#ffe2df'
const BLUE = '#d6edfe'

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [...OWNERS])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** `who` on the documents page in a window of 1280 by 800. */
async function signedIn(browser: Browser, who: TestOwner): Promise<Page> {
	const page = await onDocuments(browser, server, who)
	await page.setViewportSize({ width: 1280, height: 800 })
	return page
}

/** A board "Plan" whose first page "One" is pink with a Post-it and whose second "Two" is blue. */
async function plan(page: Page, title = 'Plan', twoShapes = false): Promise<string> {
	return boardOfPages(page, title, [
		{ id: 'p-one', name: 'One', background: PINK, shapes: [postIt('A', 100, 100)] },
		{
			id: 'p-two',
			name: 'Two',
			background: BLUE,
			shapes: twoShapes ? [postIt('B', 400, 100)] : [],
		},
	])
}

/** Opens `board` as its owner and waits until its preview is sent (answered 204). */
async function openUntilSent(page: Page, board: string): Promise<void> {
	const sent = previewSent(page, board)
	await openOwnBoard(page, server, board)
	expect((await sent).status()).toBe(204)
}

/** Opens the documents page in `page`. */
async function backToDocuments(page: Page): Promise<void> {
	await page.goto(documentsPage(server))
	await expect(page.getByTestId('documents-list')).toBeVisible()
}

test.describe('Each board row shows a preview of its first page', () => {
	test('A board row shows its first page', async ({ browser }) => {
		const page = await signedIn(browser, owner(0))
		const board = await plan(page)
		await openUntilSent(page, board)
		await backToDocuments(page)
		const line = row(page, 'My boards', 'Plan')
		const preview = previewOf(line)
		await expect(preview.locator('img')).toBeVisible()
		// Before the title.
		const order = await line.evaluate((li) => {
			const preview = li.querySelector('[data-testid="board-preview"]')
			const title = li.querySelector('[data-testid="board-title"]')
			return preview && title
				? Boolean(preview.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING)
				: false
		})
		expect(order).toBe(true)
		const pixels = await previewPixels(line, [BLUE])
		expect([pixels.width, pixels.height]).toEqual([64, 40])
		expect(pixels.corners).toEqual([PINK, PINK, PINK, PINK])
		expect(pixels.distinct).toBe(true)
		expect(pixels.found[BLUE]).toBe(false)
		await page.context().close()
	})

	test('A blank first page shows the placeholder', async ({ browser }) => {
		const page = await signedIn(browser, owner(1))
		const board = await boardOfPages(page, 'Empty', [
			{ id: 'p-one', name: 'One', shapes: [] },
			{ id: 'p-two', name: 'Two', shapes: [postIt('B', 100, 100)] },
		])
		await openOwnBoard(page, server, board)
		await page.waitForTimeout(3000)
		await backToDocuments(page)
		const line = row(page, 'My boards', 'Empty')
		await expect(previewOf(line).getByTestId('board-preview-empty')).toBeVisible()
		await expect(previewOf(line).locator('img')).toHaveCount(0)
		await page.context().close()
	})

	test('A board not yet opened shows the placeholder', async ({ browser }) => {
		const page = await signedIn(browser, owner(2))
		const board = await boardOfPages(page, 'Imported', [
			{ id: 'p-one', name: 'One', shapes: [postIt('A', 100, 100)] },
		])
		const asked: string[] = []
		page.on('request', (request) => {
			const path = new URL(request.url()).pathname
			if (
				isThumbnailRequest(request.url(), request.method(), 'GET') ||
				isThumbnailRequest(request.url(), request.method(), 'PUT') ||
				path === `/board/${board}/document`
			)
				asked.push(`${request.method()} ${path}`)
		})
		await page.reload()
		await expect(page.getByTestId('documents-list')).toBeVisible()
		const line = row(page, 'My boards', 'Imported')
		await expect(previewOf(line).getByTestId('board-preview-empty')).toBeVisible()
		await expect(previewOf(line).locator('img')).toHaveCount(0)
		expect(asked).toEqual([])
		await page.context().close()
	})

	test('The preview opens the board and stays out of the way', async ({ browser }) => {
		const page = await signedIn(browser, owner(3))
		const board = await plan(page)
		await openUntilSent(page, board)
		await backToDocuments(page)
		const line = row(page, 'My boards', 'Plan')
		await expect(previewOf(line).locator('img')).toBeVisible()
		await page.getByRole('searchbox', { name: 'Search boards' }).focus()
		let reached = false
		for (let i = 0; i < 40 && !reached; i++) {
			await page.keyboard.press('Tab')
			const where = await page.evaluate(() => {
				const active = document.activeElement
				return {
					inPreview: active?.closest('[data-testid="board-preview"]') !== null,
					title: active?.getAttribute('data-testid') === 'board-title' ? active.textContent : null,
				}
			})
			expect(where.inPreview).toBe(false)
			reached = where.title === 'Plan'
		}
		expect(reached).toBe(true)
		await expect(line.getByRole('img')).toHaveCount(0)
		const roles = welcomeRoles(page)
		await previewOf(line).click()
		await expect(page.getByTestId('board')).toBeVisible()
		expect(new URL(page.url()).searchParams.get('board')).toBe(board)
		await expect.poll(() => roles).toEqual(['owner'])
		await page.context().close()
	})
})

test.describe("An owner's editor sends the preview of the first page", () => {
	test('Reordering the pages replaces the preview', async ({ browser }) => {
		const page = await signedIn(browser, owner(4))
		const board = await plan(page, 'Plan', true)
		await openUntilSent(page, board)
		const sent = previewSent(page, board)
		await pageAction(page, 'Two', 'moveUp')
		await pressEscape(page)
		expect((await sent).status()).toBe(204)
		await backToDocuments(page)
		const pixels = await previewPixels(row(page, 'My boards', 'Plan'))
		expect(pixels.corners).toEqual([BLUE, BLUE, BLUE, BLUE])
		await page.context().close()
	})

	test('An edit of the first page replaces a stale preview', async ({ browser }) => {
		const page = await signedIn(browser, owner(5))
		const board = await plan(page)
		await openUntilSent(page, board)
		const sent = previewSent(page, board)
		await chooseBackground(page, 'One', 'Light blue')
		await pressEscape(page)
		expect((await sent).status()).toBe(204)
		await backToDocuments(page)
		expect((await previewPixels(row(page, 'My boards', 'Plan'))).corners).toEqual([
			BLUE,
			BLUE,
			BLUE,
			BLUE,
		])
		await page.reload()
		await expect(page.getByTestId('documents-list')).toBeVisible()
		expect((await previewPixels(row(page, 'My boards', 'Plan'))).corners).toEqual([
			BLUE,
			BLUE,
			BLUE,
			BLUE,
		])
		await page.context().close()
	})

	test('Emptying the first page brings back the placeholder', async ({ browser }) => {
		const page = await signedIn(browser, owner(6))
		const board = await boardOfPages(page, 'Plan', [
			{ id: 'p-one', name: 'One', shapes: [postIt('A', 100, 100)] },
		])
		await openUntilSent(page, board)
		await backToDocuments(page)
		await expect(previewOf(row(page, 'My boards', 'Plan')).locator('img')).toBeVisible()
		// Opened again: its preview of the join is sent before the edit.
		await openUntilSent(page, board)
		const sent = previewSent(page, board)
		await page.locator('[data-kind="postIt"]').first().click()
		await page.keyboard.press('Delete')
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		expect((await sent).status()).toBe(204)
		await backToDocuments(page)
		const line = row(page, 'My boards', 'Plan')
		await expect(previewOf(line).getByTestId('board-preview-empty')).toBeVisible()
		await expect(previewOf(line).locator('img')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe("An owner's editor sends the preview of the first page (guests)", () => {
	test('A guest sends no preview', async ({ browser }) => {
		const page = await signedIn(browser, owner(7))
		const board = await boardOfPages(page, 'Plan', [
			{ id: 'p-one', name: 'One', shapes: [postIt('A', 100, 100)] },
		])
		const token = await makeLink(page, board, 'guest', ['p-one'])
		const guest = await openLink(browser, linkAddress(server, board, 'guest', token))
		const asked: string[] = []
		guest.page.on('request', (request) => {
			if (new URL(request.url()).pathname.endsWith('/thumbnail')) asked.push(request.url())
		})
		await joinAs(guest.page, 'Gus')
		await expect.poll(() => guest.roles).toEqual(['guest'])
		await guest.page.waitForFunction(() => window.__e2e?.ready === true)
		await make(guest.page, 'postIt', { x: 500, y: 300 })
		await guest.page.waitForTimeout(3000)
		expect(asked).toEqual([])
		const listed = await callServer(page, 'GET', '/documents')
		const entry = (listed.json as { mine: { name: string; thumbnail: number | null }[] }).mine.find(
			(b) => b.name === board,
		)
		expect(entry?.thumbnail ?? null).toBeNull()
		await guest.page.context().close()
		await page.context().close()
	})
})

test.describe("An owner's editor sends the preview of the first page (others' edits)", () => {
	test('Making a preview changes nothing on the board', async ({ browser }) => {
		const page = await signedIn(browser, owner(8))
		const board = await plan(page, 'Plan', true)
		await openUntilSent(page, board)
		await switchPage(page, 'p-two')
		await click(page, await centerOf(page, 'B'))
		await expect.poll(() => selectedIds(page)).toEqual(['B'])
		const token = await makeLink(page, board, 'guest', ['p-one', 'p-two'])
		const guest = await openLink(browser, linkAddress(server, board, 'guest', token))
		await joinAs(guest.page, 'Gus')
		await expect.poll(() => guest.roles).toEqual(['guest'])
		await guest.page.waitForFunction(() => window.__e2e?.ready === true)
		const camera = await readCamera(page)
		const sent = previewSent(page, board)
		await dragShapeBy(guest.page, 'A', { x: 150, y: 40 })
		expect((await sent).status()).toBe(204)
		expect(await currentPage(page)).toBe('p-two')
		expect(await readCamera(page)).toEqual(camera)
		expect(await selectedIds(page)).toEqual(['B'])
		const before = await readDocument(page)
		await undo(page)
		await page.waitForTimeout(300)
		expect(await readDocument(page)).toEqual(before)
		expect(await currentPage(page)).toBe('p-two')
		await guest.page.context().close()
		await page.context().close()
	})
})

test.describe("An owner's editor sends the preview of the first page (facilitation)", () => {
	test('A preview drawn in the background shows nothing to the participants', async ({
		browser,
	}) => {
		const page = await signedIn(browser, owner(9))
		// A's sent frames, from its first socket on.
		const frames: string[] = []
		let recording = false
		page.on('websocket', (socket) =>
			socket.on('framesent', (frame) => {
				if (recording) frames.push(String(frame.payload))
			}),
		)
		const board = await boardOfPages(page, 'Plan', [
			{ id: 'p-one', name: 'One', shapes: [postIt('A', 100, 100)] },
			{ id: 'p-two', name: 'Two', shapes: [postIt('B', 100, 100)] },
			{ id: 'p-three', name: 'Three', shapes: [postIt('C', 100, 100)] },
		])
		await openUntilSent(page, board)
		await switchPage(page, 'p-three')
		await click(page, await centerOf(page, 'C'))
		await expect.poll(() => selectedIds(page)).toEqual(['C'])
		const token = await makeLink(page, board, 'guest', ['p-one', 'p-two', 'p-three'])
		const guest = await openLink(browser, linkAddress(server, board, 'guest', token))
		await joinAs(guest.page, 'Gus')
		await expect.poll(() => guest.roles).toEqual(['guest'])
		await guest.page.waitForFunction(() => window.__e2e?.ready === true)
		await page.getByRole('button', { name: 'Lead the workshop' }).click()
		await expect(guest.page.getByRole('status').filter({ hasText: /^Following / })).toBeVisible()
		await expect.poll(() => currentPage(guest.page)).toBe('p-three')
		const badge = guest.page.getByRole('img', { name: 'Selected by Owner 9' })
		await expect(badge).toBeVisible()
		const sent = previewSent(page, board)
		recording = true
		await pageAction(page, 'Two', 'moveUp')
		expect((await sent).status()).toBe(204)
		recording = false
		const messages = frames.map((f) => JSON.parse(f) as { t: string; page?: string })
		expect(messages.filter((m) => m.t === 'select' || m.t === 'goto')).toEqual([])
		expect(await currentPage(guest.page)).toBe('p-three')
		await expect(badge).toBeVisible()
		expect(await currentPage(page)).toBe('p-three')
		expect(await selectedIds(page)).toEqual(['C'])
		await guest.page.context().close()
		await page.context().close()
	})
})
