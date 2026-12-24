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

/** Adds the owner `to` as co-owner of the board `board` of the owner of `page`. */
async function share(page: Page, board: string, to: TestOwner): Promise<void> {
	expect(
		(await callServer(page, 'POST', `/board/${board}/owners`, { email: to.email })).status,
	).toBe(200)
}

/** The groups of "Shared with me" headed `name` whose creator reads `creator`. */
function sharedGroup(page: Page, name: string, creator: string) {
	return folder(page, 'Shared with me', name).filter({
		has: page.locator('.documents-folder-creator').getByText(creator, { exact: true }),
	})
}

test.describe("Shared with me groups the boards by their creator's folder", () => {
	test("A co-owner sees a board under its creator's folder", async ({ browser }) => {
		const a = await onDocuments(browser, server, owner(10, 'Ada Lovelace'), 'en-US', 'Ada')
		const b = owner(11)
		const clients = await folderNamed(a, 'Clients')
		const target = await boardTitled(a, 'Target')
		await moveInto(a, target, clients)
		const page = await onDocuments(browser, server, b)
		await share(a, target, b)
		await page.reload()
		const group = sharedGroup(page, 'Clients', 'Ada Lovelace')
		await expect(group).toHaveCount(1)
		await expect(group.getByTestId('board-title')).toHaveText(['Target'])
		await expect(group.getByRole('button', { name: /^More actions for folder/ })).toHaveCount(0)
		await expect(folder(page, 'My boards', 'Clients')).toHaveCount(0)
		await a.context().close()
		await page.context().close()
	})

	test("Several co-owners see the creator's folder", async ({ browser }) => {
		const a = await onDocuments(browser, server, owner(12, 'Ada Lovelace'), 'en-US', 'Ada')
		const b = await onDocuments(browser, server, owner(13))
		const c = await onDocuments(browser, server, owner(14))
		const clients = await folderNamed(a, 'Clients')
		const target = await boardTitled(a, 'Target')
		await moveInto(a, target, clients)
		await share(a, target, owner(13))
		await share(a, target, owner(14))
		const listed = await callServer(a, 'GET', '/documents')
		const ada = (listed.json as { folders: { id: string; default: boolean }[] }).folders.find(
			(f) => f.default,
		)
		await moveInto(a, target, ada?.id ?? '')
		for (const page of [b, c]) {
			await page.reload()
			await expect(sharedGroup(page, 'Ada', 'Ada Lovelace').getByTestId('board-title')).toHaveText([
				'Target',
			])
			await expect(folder(page, 'Shared with me', 'Clients')).toHaveCount(0)
		}
		for (const page of [a, b, c]) await page.context().close()
	})

	test('Folders of two creators with the same name stay apart', async ({ browser }) => {
		const a = await onDocuments(browser, server, owner(15, 'Ada'))
		const c = await onDocuments(browser, server, owner(16, 'Cleo'))
		const b = await onDocuments(browser, server, owner(17))
		for (const [page, title] of [
			[a, 'Alpha'],
			[c, 'Gamma'],
		] as const) {
			const clients = await folderNamed(page, 'Clients')
			const board = await boardTitled(page, title)
			await moveInto(page, board, clients)
			await share(page, board, owner(17))
		}
		await b.reload()
		await expect(folder(b, 'Shared with me', 'Clients')).toHaveCount(2)
		await expect(sharedGroup(b, 'Clients', 'Ada').getByTestId('board-title')).toHaveText(['Alpha'])
		await expect(sharedGroup(b, 'Clients', 'Cleo').getByTestId('board-title')).toHaveText(['Gamma'])
		for (const page of [a, b, c]) await page.context().close()
	})
})

test.describe("New, imported and duplicated boards start in the caller's default folder", () => {
	test('New board lists the board in the default folder', async ({ browser }) => {
		const a = owner(20)
		const page = await onDocuments(browser, server, a, 'en-US', 'Ada')
		await folderNamed(page, 'Clients')
		await page.reload()
		await page.getByRole('button', { name: 'New board', exact: true }).click()
		await expect(page).toHaveURL(/\?board=[A-Za-z0-9_-]{22}$/)
		await expect(page.getByTestId('board')).toBeVisible()
		await page.getByRole('button', { name: `Account: ${a.name}` }).click()
		await page.getByRole('link', { name: 'My boards' }).click()
		await expect(page).toHaveURL(/\/documents$/)
		await expect(folderTitles(page, 'Ada')).toHaveText(['Untitled board'])
		await expect(folder(page, 'My boards', 'Clients')).toContainText('No boards in this folder.')
		await expect(folderTitles(page, 'Clients')).toHaveCount(0)
		await page.context().close()
	})
})

/** The button New folder of "My boards". */
function newFolder(page: Page) {
	return section(page, 'My boards').getByRole('button', { name: 'New folder', exact: true })
}

test.describe('New folder creates a folder from the documents page', () => {
	test('New folder adds a folder', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(21), 'en-US', 'Ada')
		await newFolder(page).click()
		const dialog = page.getByRole('dialog', { name: 'New folder' })
		const field = dialog.getByRole('textbox', { name: 'Folder name' })
		await expect(field).toBeFocused()
		const create = dialog.getByRole('button', { name: 'Create', exact: true })
		await expect(create).toBeDisabled()
		await field.fill('Clients')
		await create.click()
		await expect(dialog).toHaveCount(0)
		const mine = section(page, 'My boards')
		await expect(mine.getByRole('group')).toHaveCount(2)
		await expect(mine.getByRole('group').nth(0)).toHaveAccessibleName('Ada')
		await expect(mine.getByRole('group').nth(1)).toHaveAccessibleName('Clients')
		await expect(folder(page, 'My boards', 'Clients')).toContainText('No boards in this folder.')
		await page.reload()
		await expect(mine.getByRole('group').nth(1)).toHaveAccessibleName('Clients')
		await page.context().close()
	})

	test('Cancel creates no folder', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(22), 'en-US', 'Ada')
		await newFolder(page).click()
		const dialog = page.getByRole('dialog', { name: 'New folder' })
		await dialog.getByRole('textbox', { name: 'Folder name' }).fill('Clients')
		await page.keyboard.press('Escape')
		await expect(dialog).toHaveCount(0)
		await expect(newFolder(page)).toBeFocused()
		await newFolder(page).click()
		await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
		await expect(dialog).toHaveCount(0)
		await expect(newFolder(page)).toBeFocused()
		await expect(section(page, 'My boards').getByRole('group')).toHaveCount(1)
		await page.reload()
		await expect(section(page, 'My boards').getByRole('group')).toHaveCount(1)
		await page.context().close()
	})

	test('A folder beyond the cap is explained', async ({ browser }) => {
		const capped = await startSignedIn(fake, [OWNERS[23] ?? ''], ['max_folders_per_owner = 1'])
		try {
			const page = await onDocuments(browser, capped, owner(23), 'en-US', 'Ada')
			await newFolder(page).click()
			const dialog = page.getByRole('dialog', { name: 'New folder' })
			await dialog.getByRole('textbox', { name: 'Folder name' }).fill('Clients')
			await dialog.getByRole('button', { name: 'Create', exact: true }).click()
			await expect(dialog).toContainText(
				'The folder could not be created: you have reached the number of folders this server allows.',
			)
			await expect(section(page, 'My boards').getByRole('group')).toHaveCount(1)
			await page.context().close()
		} finally {
			await capped.stop()
		}
	})
})

/** The More button of the folder `name` of "My boards". */
function folderMore(page: Page, name: string) {
	return section(page, 'My boards').getByRole('button', {
		name: `More actions for folder ${name}`,
		exact: true,
	})
}

test.describe('Each folder has a More menu', () => {
	test('The menus of the folders list their actions', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(30), 'en-US', 'Ada')
		await folderNamed(page, 'Clients')
		await page.reload()
		await folderMore(page, 'Clients').click()
		const menu = page.getByRole('menu', { name: 'More actions for folder Clients' })
		await expect(menu).toBeVisible()
		const drawn = await menu
			.locator('[role="menuitem"], [role="separator"]')
			.evaluateAll((all) =>
				all.map((e) => (e.getAttribute('role') === 'separator' ? '—' : (e.textContent ?? ''))),
			)
		expect(drawn).toEqual(['Rename', '—', 'Delete'])
		await expect(
			folder(page, 'My boards', 'Ada').getByRole('button', { name: /^More actions for folder/ }),
		).toHaveCount(0)
		await page.context().close()
	})

	test('The owner renames a folder', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(31), 'en-US', 'Ada')
		const clients = await folderNamed(page, 'Clients')
		await moveInto(page, await boardTitled(page, 'Plan'), clients)
		await page.reload()
		await folderMore(page, 'Clients').click()
		await page.getByRole('menuitem', { name: 'Rename', exact: true }).click()
		const dialog = page.getByRole('dialog', { name: 'Rename folder' })
		const field = dialog.getByRole('textbox', { name: 'Folder name' })
		await expect(field).toHaveValue('Clients')
		await expect(field).toBeFocused()
		await expect(dialog.getByRole('button', { name: 'Rename', exact: true })).toBeVisible()
		await field.fill('Customers')
		await field.press('Enter')
		await expect(dialog).toHaveCount(0)
		await expect(folderMore(page, 'Customers')).toBeFocused()
		await expect(folderTitles(page, 'Customers')).toHaveText(['Plan'])
		await page.reload()
		await expect(folderTitles(page, 'Customers')).toHaveText(['Plan'])
		await page.context().close()
	})

	test('Escape cancels a folder rename', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(32), 'en-US', 'Ada')
		await folderNamed(page, 'Clients')
		await page.reload()
		await folderMore(page, 'Clients').click()
		await page.getByRole('menuitem', { name: 'Rename', exact: true }).click()
		const dialog = page.getByRole('dialog', { name: 'Rename folder' })
		await dialog.getByRole('textbox', { name: 'Folder name' }).fill('Customers')
		await page.keyboard.press('Escape')
		await expect(dialog).toHaveCount(0)
		await expect(folder(page, 'My boards', 'Clients')).toHaveCount(1)
		await expect(folder(page, 'My boards', 'Customers')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe('The trash keeps the folder of a board', () => {
	test('Restore brings a board back to its folder', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(40), 'en-US', 'Ada')
		const clients = await folderNamed(page, 'Clients')
		await moveInto(page, await boardTitled(page, 'Plan'), clients)
		await page.reload()
		const line = folder(page, 'My boards', 'Clients')
			.getByRole('listitem')
			.filter({ hasText: 'Plan' })
		page.once('dialog', (dialog) => void dialog.accept())
		await (await rowAction(page, line, 'Delete')).click()
		const trash = section(page, 'Trash')
		await expect(trash.getByTestId('board-title')).toHaveText(['Plan'])
		await expect(trash.getByRole('group')).toHaveCount(0)
		await expect(trash.getByRole('heading', { level: 3 })).toHaveCount(0)
		await expect(folderTitles(page, 'Clients')).toHaveCount(0)
		await trash.getByRole('button', { name: 'Restore', exact: true }).click()
		await expect(folderTitles(page, 'Clients')).toHaveText(['Plan'])
		await expect(trash.getByTestId('board-title')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe('Deleting a folder returns its boards to the default folder', () => {
	test('Deleting a folder moves its boards to the default folder', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(41), 'en-US', 'Ada')
		const clients = await folderNamed(page, 'Clients')
		await boardTitled(page, 'Plan')
		await moveInto(page, await boardTitled(page, 'Target'), clients)
		await moveInto(page, await boardTitled(page, 'Crew'), clients)
		const old = await boardTitled(page, 'Old')
		await moveInto(page, old, clients)
		expect((await callServer(page, 'DELETE', `/board/${old}`)).status).toBe(204)
		await page.reload()
		await folderMore(page, 'Clients').click()
		await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
		const dialog = page.getByRole('dialog', { name: 'Delete this folder?' })
		await expect(dialog).toContainText('“Clients” will be deleted. Its boards move to “Ada”.')
		await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
		await expect(dialog).toHaveCount(0)
		await expect(folder(page, 'My boards', 'Clients')).toHaveCount(0)
		await section(page, 'Trash').getByRole('button', { name: 'Restore', exact: true }).click()
		await expect(folderTitles(page, 'Ada')).toHaveText(['Old', 'Crew', 'Target', 'Plan'])
		await page.context().close()
	})

	test('Cancel keeps the folder', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(42), 'en-US', 'Ada')
		const clients = await folderNamed(page, 'Clients')
		await moveInto(page, await boardTitled(page, 'Target'), clients)
		await page.reload()
		await folderMore(page, 'Clients').click()
		await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
		const dialog = page.getByRole('dialog', { name: 'Delete this folder?' })
		const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true })
		await expect(cancel).toBeFocused()
		await cancel.click()
		await expect(dialog).toHaveCount(0)
		await expect(folderTitles(page, 'Clients')).toHaveText(['Target'])
		await expect(folderMore(page, 'Clients')).toBeFocused()
		await page.context().close()
	})
})
