import { expect, type Page, test } from '@playwright/test'
import { make, pressEscape, redo, undo } from './helpers'
import { boardPage, type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { callServer, documentsPage, onDocuments, row } from './helpers/documents'
import { joinAs, linkAddress, makeLink, openLink } from './helpers/links'
import type { TestOwner } from './helpers/owners'

/**
 * The versions of a board (change `document-versions`): the fake provider and a server of their
 * own for each worker, which writes the open boards every second and takes a version at most every
 * second (design D12), so that a version exists after two writes two seconds apart.
 */
let fake: Fake
let server: SignedInServer

/** Whitelisted owners, one per test, so that each test sees only its own boards. */
const OWNERS: readonly string[] = Array.from(
	{ length: 20 },
	(_, i) => `versions-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

/** The Versions dialog of the documents page. */
function versionsDialog(page: Page) {
	return page.getByRole('dialog')
}

/**
 * A new board of the owner of `page` titled `title` that holds no version: a copy of a new board
 * (a copy starts without versions), since setting the title of a board is a write that keeps
 * the untitled state as a version (design D1). Its name.
 */
async function newBoardTitled(page: Page, title: string): Promise<string> {
	const created = await callServer(page, 'POST', '/documents')
	expect(created.status).toBe(200)
	const source = (created.json as { name: string }).name
	const copy = await callServer(page, 'POST', `/board/${source}/duplicate`, { title })
	expect(copy.status).toBe(200)
	return (copy.json as { name: string }).name
}

/** The number of versions of `board`, read through the server with the session of `page`. */
async function versionCount(page: Page, board: string): Promise<number> {
	const answer = await callServer(page, 'GET', `/board/${board}/versions`)
	return (answer.json as { versions: unknown[] }).versions.length
}

/**
 * The owner of `page` opens `board`, places a Post-it at `x` and waits until the server wrote it
 * and kept the state before it as the version number `versions`, then goes back to the documents
 * page. Two calls more than the rhythm apart give two versions.
 */
async function placePostIt(page: Page, board: string, x: number, versions: number): Promise<void> {
	await page.goto(boardPage(server, board))
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await make(page, 'postIt', { x, y: 300 })
	await expect.poll(() => versionCount(page, board), { timeout: 10_000 }).toBe(versions)
	// The next version needs a write after the rhythm of 1 second.
	await page.waitForTimeout(1_200)
	await page.goto(documentsPage(server))
	await expect(page.getByTestId('documents-list')).toBeVisible()
}

/** The ids of the shapes of the board shown by `page`, or null while it cannot be read. */
async function shownIds(page: Page): Promise<string[] | null> {
	try {
		return (
			(await page.evaluate(() => window.__e2e?.readDocument().shapes ?? null))?.map((s) => s.id) ??
			null
		)
	} catch {
		return null
	}
}

/** Today's date as the dialog writes it in `locale`. */
function today(locale = 'en-US'): string {
	return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date())
}

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(
		fake,
		[...OWNERS],
		['snapshot_seconds = 1', 'version_interval_seconds = 1'],
	)
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

test.describe('The documents page shows the versions of a board', () => {
	test('A board without versions says so', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(0))
		await newBoardTitled(page, 'Plan')
		await page.reload()
		await row(page, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		await expect(versionsDialog(page)).toContainText('Versions of Plan')
		await expect(versionsDialog(page)).toContainText('No version yet.')
		await page.context().close()
	})

	test('The dialog lists the versions of a board', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(1))
		const board = await newBoardTitled(page, 'Plan')
		await placePostIt(page, board, 300, 1)
		await row(page, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		const items = versionsDialog(page).getByRole('listitem')
		await expect(items).toHaveCount(1)
		await expect(items.first()).toContainText(today())
		await expect(items.first()).toContainText(/\d{1,2}:\d{2}/)
		await expect(items.first().getByRole('button', { name: 'Restore' })).toBeVisible()
		await page.context().close()
	})

	test('Restore from the dialog changes the board for everyone', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(2))
		const board = await newBoardTitled(page, 'Plan')
		await placePostIt(page, board, 300, 1)
		// The second write keeps the state with one Post-it as the newest daily version.
		await placePostIt(page, board, 500, 2)
		await page.goto(boardPage(server, board))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		const token = await makeLink(page, board, 'guest')
		const guest = await openLink(browser, linkAddress(server, board, 'guest', token))
		await joinAs(guest.page, 'Grace')
		await expect(guest.page.locator('[data-kind="postIt"]')).toHaveCount(2)
		await page.goto(documentsPage(server))
		await row(page, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		const items = versionsDialog(page).getByRole('listitem')
		await expect(items).toHaveCount(2)
		page.once('dialog', (dialog) => void dialog.accept())
		await items.first().getByRole('button', { name: 'Restore' }).click()
		await expect(guest.page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await expect(versionsDialog(page)).toContainText('Version restored.')
		await expect(items).toHaveCount(3)
		await expect(items.first()).toContainText('Before restore')
		await guest.page.context().close()
		await page.context().close()
	})

	test('A board joined by a link offers no versions', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(3))
		const board = await newBoardTitled(page, 'Plan')
		await placePostIt(page, board, 300, 1)
		await page.goto(boardPage(server, board))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		for (const kind of ['guest', 'reader'] as const) {
			const token = await makeLink(page, board, kind)
			const visitor = await openLink(browser, linkAddress(server, board, kind, token))
			// A guest gives a name first; a reader joins at once.
			if (kind === 'guest') await joinAs(visitor.page, 'Grace')
			await expect.poll(() => visitor.roles).toEqual([kind])
			await expect(visitor.page.locator('[data-kind="postIt"]')).toHaveCount(1)
			await expect(visitor.page.getByRole('button', { name: /versions/i })).toHaveCount(0)
			await expect(visitor.page.getByRole('menuitem', { name: /versions/i })).toHaveCount(0)
			await expect(visitor.page.getByText(/versions/i)).toHaveCount(0)
			await visitor.page.context().close()
		}
		await page.context().close()
	})
})

test.describe('A restore is not an undo step', () => {
	test('Undo after a restore leaves the restored state', async ({ browser }) => {
		const documents = await onDocuments(browser, server, owner(4))
		const name = await newBoardTitled(documents, 'Plan')
		const board = await documents.context().newPage()
		await board.goto(boardPage(server, name))
		await board.waitForFunction(() => window.__e2e?.ready === true)
		const a = await make(board, 'postIt', { x: 300, y: 300 })
		await pressEscape(board)
		await expect.poll(() => versionCount(documents, name), { timeout: 10_000 }).toBe(1)
		await board.waitForTimeout(1_200)
		// A fresh history: it holds only the placing of "C".
		await board.reload()
		await board.waitForFunction(() => window.__e2e?.ready === true)
		await expect.poll(() => shownIds(board)).toEqual([a])
		const c = await make(board, 'postIt', { x: 500, y: 300 })
		await pressEscape(board)
		await expect.poll(() => shownIds(board)).toEqual([a, c])
		// The keys reach the board's history, which holds the placing of "C".
		await undo(board)
		await expect.poll(() => shownIds(board)).toEqual([a])
		await redo(board)
		await expect.poll(() => shownIds(board)).toEqual([a, c])
		// The write of "C" keeps the state holding "A" only as the newest version.
		await expect.poll(() => versionCount(documents, name), { timeout: 10_000 }).toBe(2)
		await documents.reload()
		await row(documents, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		const items = versionsDialog(documents).getByRole('listitem')
		await expect(items).toHaveCount(2)
		documents.once('dialog', (dialog) => void dialog.accept())
		await items.first().getByRole('button', { name: 'Restore' }).click()
		await expect(versionsDialog(documents)).toContainText('Version restored.')
		await expect.poll(() => shownIds(board)).toEqual([a])
		await board.bringToFront()
		await undo(board)
		await board.waitForTimeout(500)
		await expect.poll(() => shownIds(board)).toEqual([a])
		await redo(board)
		await board.waitForTimeout(500)
		await expect.poll(() => shownIds(board)).toEqual([a])
		await documents.context().close()
	})
})

test.describe('Versions are named in both languages', () => {
	const LANGUAGES = [
		{
			scenario: 'The versions are written in English',
			locale: 'en-US',
			title: 'Versions of Plan',
			beforeRestore: 'Before restore',
			restore: 'Restore',
			confirm: 'Restore this version? The board changes for everyone connected.',
			restored: 'Version restored.',
		},
		{
			scenario: 'The versions are written in French',
			locale: 'fr-FR',
			title: 'Versions de Plan',
			beforeRestore: 'Avant restauration',
			restore: 'Restaurer',
			confirm: 'Restaurer cette version ? Le tableau change pour toutes les personnes connectées.',
			restored: 'Version restaurée.',
		},
	]
	for (const [i, words] of LANGUAGES.entries()) {
		test(words.scenario, async ({ browser }) => {
			const page = await onDocuments(browser, server, owner(5 + i), words.locale)
			const board = await newBoardTitled(page, 'Plan')
			await placePostIt(page, board, 300, 1)
			const plan = page.getByRole('listitem').filter({ hasText: 'Plan' })
			await plan.getByRole('button', { name: 'Versions' }).click()
			const dialog = versionsDialog(page)
			await expect(dialog).toContainText(words.title)
			const items = dialog.getByRole('listitem')
			await expect(items).toHaveCount(1)
			let confirmed = ''
			page.once('dialog', (asked) => {
				confirmed = asked.message()
				void asked.accept()
			})
			await items.first().getByRole('button', { name: words.restore }).click()
			await expect(dialog).toContainText(words.restored)
			expect(confirmed).toBe(words.confirm)
			await expect(items).toHaveCount(2)
			await expect(items.first()).toContainText(words.beforeRestore)
			await expect(items.first().getByRole('button', { name: words.restore })).toBeVisible()
			const listed = await callServer(page, 'GET', `/board/${board}/versions`)
			const time = (listed.json as { versions: { time: number }[] }).versions[0]?.time ?? 0
			const written = await page.evaluate(
				([locale, at]) =>
					new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
						new Date(at),
					),
				[words.locale, time] as const,
			)
			await expect(items.first()).toContainText(written)
			await page.context().close()
		})
	}
})

test.describe('The documents page creates a version by hand', () => {
	test('Create a version from the dialog lists it marked by hand', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(7))
		const board = await newBoardTitled(page, 'Plan')
		await placePostIt(page, board, 300, 1)
		await row(page, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		const dialog = versionsDialog(page)
		const items = dialog.getByRole('listitem')
		await expect(items).toHaveCount(1)
		await dialog.getByRole('button', { name: 'Create a version' }).click()
		await expect(dialog).toContainText('Version created.')
		await expect(items).toHaveCount(2)
		await expect(items.first()).toContainText('Created by hand')
		await expect(items.first()).toContainText(today())
		await expect(items.first()).toContainText(/\d{1,2}:\d{2}/)
		await expect(items.first().getByRole('button', { name: 'Restore' })).toBeVisible()
		await expect(items.nth(1)).not.toContainText('Created by hand')
		await page.context().close()
	})

	test('Creating too many versions is refused in the dialog', async ({ browser }) => {
		// A server of its own whose version routes take one request a minute.
		const limited = await startSignedIn(
			fake,
			[owner(12).email],
			['snapshot_seconds = 1', 'max_version_requests_per_minute = 1'],
		)
		try {
			const page = await onDocuments(browser, limited, owner(12))
			await newBoardTitled(page, 'Plan')
			await page.reload()
			await row(page, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
			const dialog = versionsDialog(page)
			// The list was the one request of the minute.
			await expect(dialog).toContainText('No version yet.')
			await dialog.getByRole('button', { name: 'Create a version' }).click()
			await expect(dialog).toContainText('Too many requests. Try again in a minute.')
			await expect(dialog).not.toContainText('Version created.')
			await expect(dialog.getByRole('listitem')).toHaveCount(0)
			await page.context().close()
		} finally {
			await limited.stop()
		}
	})

	test('A version made by hand is restored from the dialog', async ({ browser }) => {
		const documents = await onDocuments(browser, server, owner(8))
		const name = await newBoardTitled(documents, 'Plan')
		const board = await documents.context().newPage()
		await board.goto(boardPage(server, name))
		await board.waitForFunction(() => window.__e2e?.ready === true)
		await make(board, 'postIt', { x: 300, y: 300 })
		await pressEscape(board)
		await expect(board.locator('[data-kind="postIt"]')).toHaveCount(1)
		await documents.bringToFront()
		await documents.reload()
		await row(documents, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		const dialog = versionsDialog(documents)
		await dialog.getByRole('button', { name: 'Create a version' }).click()
		await expect(dialog).toContainText('Version created.')
		const byHand = dialog.getByRole('listitem').filter({ hasText: 'Created by hand' })
		await expect(byHand).toHaveCount(1)
		await board.bringToFront()
		await make(board, 'postIt', { x: 500, y: 300 })
		await pressEscape(board)
		await expect(board.locator('[data-kind="postIt"]')).toHaveCount(2)
		await documents.bringToFront()
		documents.once('dialog', (asked) => void asked.accept())
		await byHand.getByRole('button', { name: 'Restore' }).click()
		await expect(dialog).toContainText('Version restored.')
		await expect(board.locator('[data-kind="postIt"]')).toHaveCount(1)
		await documents.context().close()
	})
})

test.describe('Creating a version is not an undo step', () => {
	test('Undo after creating a version takes back the gesture before it', async ({ browser }) => {
		const documents = await onDocuments(browser, server, owner(9))
		const name = await newBoardTitled(documents, 'Plan')
		const board = await documents.context().newPage()
		await board.goto(boardPage(server, name))
		await board.waitForFunction(() => window.__e2e?.ready === true)
		// The board's history holds only the placing of "C".
		const c = await make(board, 'postIt', { x: 300, y: 300 })
		await pressEscape(board)
		await expect.poll(() => shownIds(board)).toEqual([c])
		await documents.bringToFront()
		await documents.reload()
		await row(documents, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		const dialog = versionsDialog(documents)
		await dialog.getByRole('button', { name: 'Create a version' }).click()
		await expect(dialog).toContainText('Version created.')
		await board.bringToFront()
		await undo(board)
		await expect.poll(() => shownIds(board)).toEqual([])
		await redo(board)
		await expect.poll(() => shownIds(board)).toEqual([c])
		await documents.bringToFront()
		await documents.reload()
		await row(documents, 'My boards', 'Plan').getByRole('button', { name: 'Versions' }).click()
		await expect(
			versionsDialog(documents).getByRole('listitem').filter({ hasText: 'Created by hand' }),
		).toHaveCount(1)
		await documents.context().close()
	})
})

test.describe('Creating a version is named in both languages', () => {
	const LANGUAGES = [
		{
			scenario: 'Creating a version is written in English',
			locale: 'en-US',
			create: 'Create a version',
			created: 'Version created.',
			manual: 'Created by hand',
		},
		{
			scenario: 'Creating a version is written in French',
			locale: 'fr-FR',
			create: 'Créer une version',
			created: 'Version créée.',
			manual: 'Créée à la main',
		},
	]
	for (const [i, words] of LANGUAGES.entries()) {
		test(words.scenario, async ({ browser }) => {
			const page = await onDocuments(browser, server, owner(10 + i), words.locale)
			await newBoardTitled(page, 'Plan')
			await page.reload()
			const plan = page.getByRole('listitem').filter({ hasText: 'Plan' })
			await plan.getByRole('button', { name: 'Versions' }).click()
			const dialog = versionsDialog(page)
			await dialog.getByRole('button', { name: words.create }).click()
			await expect(dialog).toContainText(words.created)
			const items = dialog.getByRole('listitem')
			await expect(items).toHaveCount(1)
			await expect(items.first()).toContainText(words.manual)
			await page.context().close()
		})
	}
})
