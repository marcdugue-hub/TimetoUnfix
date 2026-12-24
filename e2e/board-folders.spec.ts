import { expect, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { boardTitled, callServer, onDocuments, rowAction, section } from './helpers/documents'
import type { TestOwner } from './helpers/owners'

/**
 * The folders of the documents page (change `board-folders`): the fake provider and a signed-in
 * server of their own for the file, every owner in a browser of its own, one or more owners per
 * test so that each test sees only its own boards.
 */
const OWNERS: readonly string[] = Array.from(
	{ length: 60 },
	(_, i) => `folder-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `name` (`Owner <i>` by default). */
function owner(i: number, name = `Owner ${i}`): TestOwner {
	return { email: OWNERS[i] ?? '', name }
}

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

/** The folder group named `name` of the section `sectionName`. */
function folder(page: Page, sectionName: string, name: string) {
	return section(page, sectionName).getByRole('group', { name, exact: true })
}

/** The titles of the boards of the folder `name` of "My boards", in order. */
function folderTitles(page: Page, name: string) {
	return folder(page, 'My boards', name).getByTestId('board-title')
}

/** Creates the folder `name` of the owner of `page` through the server: its id. */
async function folderNamed(page: Page, name: string): Promise<string> {
	const created = await callServer(page, 'POST', '/folders', { name })
	expect(created.status).toBe(200)
	return (created.json as { id: string }).id
}

/** Moves the board `board` of the owner of `page` into the folder `id` through the server. */
async function moveInto(page: Page, board: string, id: string): Promise<void> {
	expect((await callServer(page, 'PUT', `/board/${board}/folder`, { folder: id })).status).toBe(204)
}

test.describe('My boards groups the boards by folder', () => {
	test('My boards shows the folders in order', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(0), 'en-US', 'Ada')
		const zebra = await folderNamed(page, 'Zebra')
		await folderNamed(page, 'clients')
		await boardTitled(page, 'Plan')
		await moveInto(page, await boardTitled(page, 'Old'), zebra)
		await moveInto(page, await boardTitled(page, 'Fresh'), zebra)
		await page.reload()
		const mine = section(page, 'My boards')
		await expect(mine.getByRole('group')).toHaveCount(3)
		await expect(mine.getByRole('group').nth(0)).toHaveAccessibleName('Ada')
		await expect(mine.getByRole('group').nth(1)).toHaveAccessibleName('clients')
		await expect(mine.getByRole('group').nth(2)).toHaveAccessibleName('Zebra')
		await expect(folderTitles(page, 'Ada')).toHaveText(['Plan'])
		await expect(folder(page, 'My boards', 'clients')).toContainText('No boards in this folder.')
		await expect(folderTitles(page, 'Zebra')).toHaveText(['Fresh', 'Old'])
		await page.context().close()
	})

	test('Search hides the folders without a matching board', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(1), 'en-US', 'Ada')
		const clients = await folderNamed(page, 'Clients')
		await boardTitled(page, 'Target')
		await boardTitled(page, 'Plan')
		await moveInto(page, await boardTitled(page, 'Planning crew'), clients)
		await page.reload()
		const search = page.getByRole('searchbox', { name: 'Search boards' })
		await search.fill('plan')
		await expect(folderTitles(page, 'Ada')).toHaveText(['Plan'])
		await expect(folderTitles(page, 'Clients')).toHaveText(['Planning crew'])
		await search.fill('target')
		await expect(folder(page, 'My boards', 'Clients')).toHaveCount(0)
		await search.fill('')
		await expect(folderTitles(page, 'Ada')).toHaveText(['Plan', 'Target'])
		await expect(folderTitles(page, 'Clients')).toHaveText(['Planning crew'])
		await page.context().close()
	})

	test('A board row in a folder keeps its actions', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(2), 'en-US', 'Ada')
		const clients = await folderNamed(page, 'Clients')
		const name = await boardTitled(page, 'Plan')
		await moveInto(page, name, clients)
		await page.reload()
		const line = folder(page, 'My boards', 'Clients')
			.getByRole('listitem')
			.filter({ hasText: 'Plan' })
		await (await rowAction(page, line, 'Rename')).click()
		const field = section(page, 'My boards').getByRole('textbox')
		await field.fill('Target')
		await field.press('Enter')
		await expect(folderTitles(page, 'Clients')).toHaveText(['Target'])
		await folder(page, 'My boards', 'Clients').getByRole('link', { name: 'Target' }).click()
		await expect(page).toHaveURL(new RegExp(`\\?board=${name}$`))
		await expect(page.getByTestId('board')).toBeVisible()
		await page.context().close()
	})
})

test.describe('Each owner has a default folder that cannot be deleted', () => {
	test('A default folder without a given name shows the label Default folder', async ({
		browser,
	}) => {
		const page = await onDocuments(browser, server, owner(3))
		await boardTitled(page, 'Plan')
		await page.reload()
		await expect(section(page, 'My boards').getByRole('group')).toHaveCount(1)
		await expect(folderTitles(page, 'Default folder')).toHaveText(['Plan'])
		await page.context().close()
	})
})
