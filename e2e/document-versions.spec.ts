import { expect, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { callServer, onDocuments, row } from './helpers/documents'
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
})
