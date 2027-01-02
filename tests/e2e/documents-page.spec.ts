import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { make, redo, undo } from './helpers'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signInWith,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import {
	boardTitled,
	callServer,
	documentsPage,
	onDocuments,
	row,
	rowAction,
	section,
	titles,
} from './helpers/documents'
import { lastCopy, recordCopies, shareDialog } from './helpers/links'
import { ADA, ownersSection, type TestOwner } from './helpers/owners'
import { createPage, pageAt, pageNames, renamePage } from './helpers/pages'
import { uniqueBoard } from './helpers/participants'
import {
	chooseLanguage,
	propertiesButton,
	propertiesCancel,
	propertiesTitle,
} from './helpers/properties'
import {
	templateFile,
	templateName,
	templateRow,
	templateTitled,
	templateTitles,
} from './helpers/templates'

/** Whitelisted owners, one or two per test, so that each test sees only its own boards. */
const OWNERS: readonly string[] = Array.from(
	{ length: 50 },
	(_, i) => `doc-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

/** Today's date as the documents page shows it in `locale`. */
function today(locale = 'en-US'): string {
	return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date())
}

/**
 * The documents page (change `documents-page`): the fake provider and a server of their own for
 * each worker, the page served by it, no address trusted; every owner in a browser of its own.
 */
let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	// The catalogue holds `team-start` (change `personal-page-templates`): the Templates card never
	// lists it.
	const catalogue = mkdtempSync(join(tmpdir(), 'ttufx-e2e-documents-catalogue-'))
	writeFileSync(join(catalogue, 'team-start.ttufx'), templateFile('', [], 'Teams'))
	server = await startSignedIn(
		fake,
		[ADA.email, ...OWNERS],
		[`templates_dir = ${JSON.stringify(catalogue)}`],
	)
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

test.describe('Only a signed-in owner reaches the documents page', () => {
	test('A visitor without a session is asked to sign in', async ({ page }) => {
		await page.goto(documentsPage(server))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await expect(page.getByRole('region', { name: 'My boards' })).toHaveCount(0)
	})
})

test.describe('The documents page warns that the server keeps no backup', () => {
	test('The banner is shown', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(0))
		for (let i = 0; i < 30; i++) await boardTitled(page, `Board ${i}`)
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveCount(30)
		await titles(page, 'My boards').last().scrollIntoViewIfNeeded()
		await expect(
			page.getByText(
				'This server has no backup policy. Remember to export your important boards locally.',
			),
		).toBeInViewport()
		await page.context().close()
	})
})

test.describe("The documents page lists the owner's boards and the boards shared with it", () => {
	test('The owner sees its boards and the boards shared with it', async ({ browser }) => {
		const a = owner(1)
		const b = await onDocuments(browser, server, owner(2))
		const target = await boardTitled(b, 'Target')
		expect(
			(await callServer(b, 'POST', `/board/${target}/owners`, { email: a.email })).status,
		).toBe(200)
		const page = await onDocuments(browser, server, a)
		await boardTitled(page, 'Plan')
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await expect(row(page, 'My boards', 'Plan')).toContainText(today())
		await expect(titles(page, 'Shared with me')).toHaveText(['Target'])
		await b.context().close()
		await page.context().close()
	})

	test('A board without a title is named Untitled board', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(3))
		const roles = welcomeRoles(page)
		await page.goto(boardPage(server, uniqueBoard('fresh')))
		await expect(page.getByTestId('board')).toBeVisible()
		// The board is drawn before its welcome: leave only once the server made A its owner.
		await expect.poll(() => roles).toEqual(['owner'])
		await page.goto(documentsPage(server))
		await expect(titles(page, 'My boards')).toHaveText(['Untitled board'])
		await page.context().close()
	})

	test('Pressing a board opens it', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(4))
		const name = await boardTitled(page, 'Plan')
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await make(page, 'postIt', { x: 300, y: 300 })
		await page.goto(documentsPage(server))
		await section(page, 'My boards').getByRole('link', { name: 'Plan' }).click()
		await expect(page).toHaveURL(new RegExp(`\\?board=${name}$`))
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await page.context().close()
	})
})

test.describe('An owner creates a board from the documents page', () => {
	test('New board opens an empty board of the owner', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(5))
		await expect(titles(page, 'My boards')).toHaveCount(0)
		const roles = welcomeRoles(page)
		await page.getByRole('button', { name: 'New board', exact: true }).click()
		await expect(page).toHaveURL(/\?board=[A-Za-z0-9_-]{22}$/)
		await expect(page.getByTestId('board')).toBeVisible()
		await expect.poll(() => roles).toEqual(['owner'])
		await expect(page.locator('[data-shape-id]')).toHaveCount(0)
		await page.goto(documentsPage(server))
		await expect(titles(page, 'My boards')).toHaveText(['Untitled board'])
		await page.context().close()
	})
})

test.describe('An owner renames a board from the documents page', () => {
	test('The owner renames a board', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(6))
		const name = await boardTitled(page, 'Plan')
		await page.reload()
		await (await rowAction(page, row(page, 'My boards', 'Plan'), 'Rename')).click()
		const field = section(page, 'My boards').getByRole('textbox')
		await field.fill('Target')
		await field.press('Enter')
		await expect(titles(page, 'My boards')).toHaveText(['Target'])
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await propertiesButton(page).click()
		await expect(propertiesTitle(page)).toHaveValue('Target')
		await page.context().close()
	})
})

test.describe('An owner duplicates a board', () => {
	test("Duplicate makes a copy of the owner's own", async ({ browser }) => {
		const a = owner(7)
		const b = await onDocuments(browser, server, owner(8))
		const target = await boardTitled(b, 'Target')
		expect(
			(await callServer(b, 'POST', `/board/${target}/owners`, { email: a.email })).status,
		).toBe(200)
		await b.goto(boardPage(server, target))
		await b.waitForFunction(() => window.__e2e?.ready === true)
		await make(b, 'postIt', { x: 300, y: 300 })
		expect(
			(await callServer(b, 'PUT', `/board/${target}/links/guest`, { pages: ['page-0'] })).status,
		).toBe(200)
		const page = await onDocuments(browser, server, a)
		await (await rowAction(page, row(page, 'Shared with me', 'Target'), 'Duplicate')).click()
		await expect(titles(page, 'My boards')).toHaveText(['Copy of Target'])
		await section(page, 'My boards').getByRole('link', { name: 'Copy of Target' }).click()
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await b.context().close()
		await page.context().close()
	})
})

test.describe('Deleting a board puts it in the trash', () => {
	test('Delete moves a board to the trash', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(9))
		await boardTitled(page, 'Plan')
		await page.reload()
		page.once('dialog', (dialog) => void dialog.accept())
		await (await rowAction(page, row(page, 'My boards', 'Plan'), 'Delete')).click()
		await expect(titles(page, 'My boards')).toHaveCount(0)
		await expect(titles(page, 'Trash')).toHaveText(['Plan'])
		await page.context().close()
	})

	test('The page explains a board in the trash', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(12))
		const name = await boardTitled(page, 'Plan')
		expect((await callServer(page, 'DELETE', `/board/${name}`)).status).toBe(204)
		let sockets = 0
		page.on('websocket', () => {
			sockets += 1
		})
		await page.goto(`${server.origin}/?board=${name}`)
		await expect(
			page.getByText('This board is in the trash. Restore it from My boards.'),
		).toBeVisible()
		const opened = sockets
		await page.waitForTimeout(3000)
		expect(sockets).toBe(opened)
		await page.context().close()
	})
})

test.describe('The trash keeps a board for a configured time', () => {
	test('Restore brings a board back', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(10))
		const name = await boardTitled(page, 'Plan')
		expect((await callServer(page, 'DELETE', `/board/${name}`)).status).toBe(204)
		await page.reload()
		await row(page, 'Trash', 'Plan').getByRole('button', { name: 'Restore' }).click()
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await expect(titles(page, 'Trash')).toHaveCount(0)
		await section(page, 'My boards').getByRole('link', { name: 'Plan' }).click()
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(page.locator('.account-screen')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe('The trash keeps a board for a configured time', () => {
	test('Delete forever removes a board', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(11))
		const name = await boardTitled(page, 'Plan')
		expect((await callServer(page, 'DELETE', `/board/${name}`)).status).toBe(204)
		await page.reload()
		page.once('dialog', (dialog) => void dialog.accept())
		await row(page, 'Trash', 'Plan').getByRole('button', { name: 'Delete forever' }).click()
		await expect(titles(page, 'Trash')).toHaveCount(0)
		await page.reload()
		await expect(page.getByTestId('documents-list')).toBeVisible()
		await expect(page.getByTestId('board-title')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe('The owner searches its boards by title', () => {
	test('Search keeps the matching boards', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(13))
		for (const title of ['Plan', 'Target', 'Planning crew']) await boardTitled(page, title)
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveCount(3)
		await page.getByRole('searchbox', { name: 'Search boards' }).fill('plan')
		await expect
			.poll(async () => (await titles(page, 'My boards').allTextContents()).sort())
			.toEqual(['Plan', 'Planning crew'])
		await page.context().close()
	})
})

test.describe('Each board of the documents page has a Share button', () => {
	test('The Share button of a board opens its Share dialog', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(14))
		await recordCopies(page.context())
		const name = await boardTitled(page, 'Plan')
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await renamePage(page, await pageAt(page, 0), 'Today')
		await createPage(page, 'Target')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Target'])
		await page.goto(documentsPage(server))
		await (await rowAction(page, row(page, 'My boards', 'Plan'), 'Share')).click()
		const dialog = shareDialog(page)
		await expect(dialog).toBeVisible()
		await expect(dialog.getByRole('checkbox', { name: 'Today' })).toBeChecked()
		await expect(dialog.getByRole('checkbox', { name: 'Target' })).not.toBeChecked()
		await expect(ownersSection(page)).toBeVisible()
		await dialog.getByRole('button', { name: 'Copy link' }).click()
		await expect.poll(() => lastCopy(page)).toMatch(/\?board=.*&guest=/)
		await page.context().close()
	})
})

test.describe('An online board leads back to the documents page', () => {
	test('My boards leaves the board for the documents page', async ({ browser }) => {
		const a = owner(15)
		const page = await onDocuments(browser, server, a)
		const name = await boardTitled(page, 'Plan')
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await page.getByRole('button', { name: `Account: ${a.name}` }).click()
		await page.getByRole('link', { name: 'My boards' }).click()
		await expect(page).toHaveURL(/\/documents$/)
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.context().close()
	})
})

test.describe('Managing documents is not an undo step', () => {
	test('Undo after a rename undoes the gesture before', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(16))
		const name = await boardTitled(page, 'Plan')
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await make(page, 'postIt', { x: 300, y: 300 })
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		const list = await page.context().newPage()
		await list.goto(documentsPage(server))
		await (await rowAction(list, row(list, 'My boards', 'Plan'), 'Rename')).click()
		const field = section(list, 'My boards').getByRole('textbox')
		await field.fill('Target')
		await field.press('Enter')
		await expect(titles(list, 'My boards')).toHaveText(['Target'])
		const title = async () => {
			await propertiesButton(page).click()
			const value = await propertiesTitle(page).inputValue()
			await propertiesCancel(page).click()
			return value
		}
		await expect.poll(title).toBe('Target')
		await page.bringToFront()
		await undo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		expect(await title()).toBe('Target')
		await redo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		expect(await title()).toBe('Target')
		await page.context().close()
	})
	test('Undo after a move undoes the gesture before', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(19))
		const name = await boardTitled(page, 'Plan')
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await make(page, 'postIt', { x: 300, y: 300 })
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		const list = await page.context().newPage()
		await list.goto(documentsPage(server))
		// New folder "Clients", Plan moved into it, then "Clients" renamed "Customers".
		await section(list, 'My boards')
			.getByRole('button', { name: 'New folder', exact: true })
			.click()
		const naming = list.getByRole('dialog', { name: 'New folder' })
		await naming.getByRole('textbox', { name: 'Folder name' }).fill('Clients')
		await naming.getByRole('button', { name: 'Create', exact: true }).click()
		await (await rowAction(list, row(list, 'My boards', 'Plan'), 'Move to')).click()
		const moving = list.getByRole('dialog', { name: 'Move Plan to' })
		await moving.getByRole('radio', { name: 'Clients', exact: true }).check()
		await moving.getByRole('button', { name: 'Move', exact: true }).click()
		const clients = section(list, 'My boards').getByRole('group', { name: 'Clients', exact: true })
		await expect(clients.getByTestId('board-title')).toHaveText(['Plan'])
		await section(list, 'My boards')
			.getByRole('button', { name: 'More actions for folder Clients', exact: true })
			.click()
		await list.getByRole('menuitem', { name: 'Rename', exact: true }).click()
		const renaming = list.getByRole('dialog', { name: 'Rename folder' })
		await renaming.getByRole('textbox', { name: 'Folder name' }).fill('Customers')
		await renaming.getByRole('textbox', { name: 'Folder name' }).press('Enter')
		const customers = section(list, 'My boards').getByRole('group', {
			name: 'Customers',
			exact: true,
		})
		await expect(customers.getByTestId('board-title')).toHaveText(['Plan'])
		const title = async () => {
			await propertiesButton(page).click()
			const value = await propertiesTitle(page).inputValue()
			await propertiesCancel(page).click()
			return value
		}
		await page.bringToFront()
		expect(await title()).toBe('Plan')
		await undo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		expect(await title()).toBe('Plan')
		await redo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		expect(await title()).toBe('Plan')
		await list.reload()
		await expect(customers.getByTestId('board-title')).toHaveText(['Plan'])
		await page.context().close()
	})
})

test.describe('The documents page is named in both languages', () => {
	/** The texts of the page and of the Delete confirmations in `locale`, for the board "Plan". */
	async function readsIn(
		browser: import('@playwright/test').Browser,
		who: TestOwner,
		locale: string,
		w: Record<string, string>,
	) {
		const page = await onDocuments(browser, server, who, locale)
		await boardTitled(page, 'Plan')
		await page.reload()
		await expect(page.getByText(w.banner ?? '')).toBeVisible()
		for (const name of [w.mine, w.shared, w.trash]) {
			await expect(section(page, name ?? '')).toBeVisible()
		}
		await expect(page.getByRole('searchbox', { name: w.search })).toBeVisible()
		await expect(page.getByRole('button', { name: w.new, exact: true })).toBeVisible()
		const plan = row(page, w.mine ?? '', 'Plan')
		// The actions are the items of the More menu of the row.
		await expect(await rowAction(page, plan, w.rename ?? '')).toBeVisible()
		for (const item of [w.duplicate, w.share, w.delete]) {
			await expect(plan.getByRole('menuitem', { name: item, exact: true })).toBeVisible()
		}
		const asked: string[] = []
		page.on('dialog', (dialog) => {
			asked.push(dialog.message())
			void dialog.accept()
		})
		await plan.getByRole('menuitem', { name: w.delete, exact: true }).click()
		const trashed = row(page, w.trash ?? '', 'Plan')
		await expect(trashed.getByRole('button', { name: w.restore })).toBeVisible()
		await trashed.getByRole('button', { name: w.forever }).click()
		await expect(titles(page, w.trash ?? '')).toHaveCount(0)
		expect(asked).toEqual([w.deleteConfirm, w.foreverConfirm])
		await page.context().close()
	}

	test('The documents page is written in English', async ({ browser }) => {
		await readsIn(browser, owner(17), 'en-US', {
			banner: 'This server has no backup policy. Remember to export your important boards locally.',
			mine: 'My boards',
			shared: 'Shared with me',
			trash: 'Trash',
			search: 'Search boards',
			new: 'New board',
			rename: 'Rename',
			duplicate: 'Duplicate',
			share: 'Share',
			delete: 'Delete',
			deleteConfirm: 'Move this board to the trash?',
			restore: 'Restore',
			forever: 'Delete forever',
			foreverConfirm: 'Delete this board forever? This cannot be undone.',
		})
	})

	test('The documents page is written in French', async ({ browser }) => {
		await readsIn(browser, owner(18), 'fr-FR', {
			banner:
				"Ce serveur ne fait pas l'objet d'une politique de sauvegarde. Pensez à exporter vos boards importants en local.",
			mine: 'Mes tableaux',
			shared: 'Partagés avec moi',
			trash: 'Corbeille',
			search: 'Rechercher un tableau',
			new: 'Nouveau tableau',
			rename: 'Renommer',
			duplicate: 'Dupliquer',
			share: 'Partager',
			delete: 'Supprimer',
			deleteConfirm: 'Mettre ce tableau à la corbeille ?',
			restore: 'Restaurer',
			forever: 'Supprimer définitivement',
			foreverConfirm: 'Supprimer définitivement ce tableau ? Cette action est irréversible.',
		})
	})

	test('An untitled board and a copy are named in both languages', async ({ browser }) => {
		for (const [i, locale, mine, untitled, copy, duplicate] of [
			[19, 'en-US', 'My boards', 'Untitled board', 'Copy of Untitled board', 'Duplicate'],
			[
				20,
				'fr-FR',
				'Mes tableaux',
				'Tableau sans titre',
				'Copie de Tableau sans titre',
				'Dupliquer',
			],
		] as const) {
			const page = await onDocuments(browser, server, owner(i), locale)
			await page
				.getByRole('button', {
					name: locale === 'en-US' ? 'New board' : 'Nouveau tableau',
					exact: true,
				})
				.click()
			await expect(page.getByTestId('board')).toBeVisible()
			await page.goto(documentsPage(server))
			await (await rowAction(page, row(page, mine, untitled), duplicate)).click()
			await expect
				.poll(async () => (await titles(page, mine).allTextContents()).sort())
				.toEqual([copy, untitled].sort())
			await page.context().close()
		}
	})

	test('The screen of a board in the trash is written in both languages', async ({ browser }) => {
		for (const [i, locale, text] of [
			[21, 'en-US', 'This board is in the trash. Restore it from My boards.'],
			[22, 'fr-FR', 'Ce tableau est dans la corbeille. Restaurez-le depuis Mes tableaux.'],
		] as const) {
			const page = await onDocuments(browser, server, owner(i), locale)
			const name = await boardTitled(page, 'Plan')
			expect((await callServer(page, 'DELETE', `/board/${name}`)).status).toBe(204)
			await page.goto(`${server.origin}/?board=${name}`)
			await expect(page.getByText(text)).toBeVisible()
			await page.context().close()
		}
	})

	test('The My boards entry follows the language', async ({ browser }) => {
		const a = owner(23)
		const page = await onDocuments(browser, server, a)
		const name = await boardTitled(page, 'Plan')
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await chooseLanguage(page, 'fr')
		await page.getByRole('button', { name: `Compte : ${a.name}` }).click()
		await expect(page.getByRole('link', { name: 'Mes tableaux' })).toBeVisible()
		await page.context().close()
	})
})

test.describe("The documents page lists the owner's personal templates", () => {
	test('The Templates card lists the personal templates', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(30))
		await templateTitled(page, 'Crews')
		await page.waitForTimeout(20)
		await templateTitled(page, 'Flow')
		await page.waitForTimeout(20)
		expect((await callServer(page, 'POST', '/templates')).status).toBe(200)
		await page.reload()
		const regions = page.getByTestId('documents-list').getByRole('region')
		await expect(regions).toHaveCount(4)
		expect(
			await regions.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
		).toEqual(['My boards', 'Shared with me', 'Templates', 'Trash'])
		await expect(templateTitles(page)).toHaveText(['Untitled template', 'Flow', 'Crews'])
		const rows = section(page, 'Templates').getByRole('listitem')
		await expect(rows).toHaveCount(3)
		for (const title of ['Untitled template', 'Flow', 'Crews']) {
			const line = rows.filter({ has: page.getByText(title, { exact: true }) })
			await expect(line).toContainText(today())
			await expect(line.getByRole('button', { name: `More actions for ${title}` })).toBeVisible()
		}
		await page.context().close()
	})

	test('Pressing a template opens it in the template editor', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(33))
		const id = await templateTitled(page, 'Crews', [
			{ id: 'n', kind: 'postIt', x: 300, y: 200, w: 200, h: 200 },
		])
		await page.reload()
		await section(page, 'Templates').getByRole('link', { name: 'Crews' }).click()
		await expect(page).toHaveURL(new RegExp(`\\?template=${id}$`))
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await expect(templateName(page)).toHaveText('Crews')
		await page.context().close()
	})

	test('The Templates card holds no catalogue template', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(31))
		expect((await callServer(page, 'GET', '/catalogue')).status).toBe(200)
		const card = section(page, 'Templates')
		await expect(card).toContainText('No templates yet.')
		await expect(templateTitles(page)).toHaveCount(0)
		await expect(card).not.toContainText('Teams')
		await expect(card).not.toContainText('team-start')
		await page.context().close()
	})
})

test.describe('New template creates and opens a personal template', () => {
	test('New template opens an empty template and lists it', async ({ browser }) => {
		const who = owner(34)
		const page = await onDocuments(browser, server, who)
		await section(page, 'Templates').getByRole('button', { name: 'New template' }).click()
		await expect(page).toHaveURL(/\?template=[A-Za-z0-9_-]{22}$/)
		await expect(templateName(page)).toHaveText('Untitled template')
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(page.locator('[data-shape-id]')).toHaveCount(0)
		await page.getByRole('button', { name: `Account: ${who.name}` }).click()
		await page.getByRole('link', { name: 'My boards' }).click()
		await expect(page).toHaveURL(/\/documents$/)
		await expect(templateTitles(page)).toHaveText(['Untitled template'])
		await page.context().close()
	})

	test('A template beyond the cap is explained', async ({ browser }) => {
		const capped = await startSignedIn(fake, [owner(32).email], ['max_personal_templates = 1'])
		try {
			const page = await onDocuments(browser, capped, owner(32))
			await templateTitled(page, 'Crews')
			await page.reload()
			await expect(templateTitles(page)).toHaveText(['Crews'])
			await section(page, 'Templates').getByRole('button', { name: 'New template' }).click()
			await expect(
				section(page, 'Templates').getByText(
					'The template could not be created: you have reached the number of templates this server allows.',
				),
			).toBeVisible()
			await expect(page).toHaveURL(/\/documents$/)
			await expect(templateTitles(page)).toHaveText(['Crews'])
			await page.context().close()
		} finally {
			await capped.stop()
		}
	})
})

/** The More button of the template row titled `title`. */
function templateMore(page: import('@playwright/test').Page, title: string) {
	return templateRow(page, title).getByRole('button', { name: `More actions for ${title}` })
}

/** The dialog that confirms the deletion of a template. */
function templateDeletion(page: import('@playwright/test').Page, name = 'Delete this template?') {
	return page.getByRole('dialog', { name })
}

test.describe('Each template row groups its actions in a More menu', () => {
	test('The More menu of a template lists its actions', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(40))
		await templateTitled(page, 'Crews')
		await page.reload()
		await templateMore(page, 'Crews').click()
		const menu = page.getByRole('menu', { name: 'More actions for Crews' })
		await expect(menu).toBeVisible()
		const items = await menu
			.locator('[role="menuitem"], [role="separator"]')
			.evaluateAll((nodes) =>
				nodes.map((n) => (n.getAttribute('role') === 'separator' ? '—' : (n.textContent ?? ''))),
			)
		expect(items).toEqual(['Rename', 'Duplicate', '—', 'Delete'])
		await page.context().close()
	})

	test('The template More menu works from the keyboard', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(41))
		await templateTitled(page, 'Crews')
		await page.reload()
		const more = templateMore(page, 'Crews')
		await more.focus()
		await page.keyboard.press('Enter')
		await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
		await page.keyboard.press('End')
		await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeFocused()
		await page.keyboard.press('Escape')
		await expect(page.getByRole('menu')).toHaveCount(0)
		await expect(more).toBeFocused()
		await page.context().close()
	})

	test('The owner renames a template', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(35))
		await templateTitled(page, 'Crews')
		await page.reload()
		await (await rowAction(page, templateRow(page, 'Crews'), 'Rename')).click()
		const field = section(page, 'Templates').getByRole('textbox')
		await field.fill('Teams')
		await field.press('Enter')
		await expect(templateTitles(page)).toHaveText(['Teams'])
		await section(page, 'Templates').getByRole('link', { name: 'Teams' }).click()
		await expect(templateName(page)).toHaveText('Teams')
		await page.context().close()
	})

	test('The owner duplicates a template', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(36))
		await templateTitled(page, 'Crews', [
			{ id: 'n', kind: 'postIt', x: 300, y: 200, w: 200, h: 200 },
		])
		await page.reload()
		await (await rowAction(page, templateRow(page, 'Crews'), 'Duplicate')).click()
		await expect(templateTitles(page)).toHaveText(['Copy of Crews', 'Crews'])
		await section(page, 'Templates').getByRole('link', { name: 'Copy of Crews' }).click()
		await expect(templateName(page)).toHaveText('Copy of Crews')
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await page.context().close()
	})
})

test.describe('Deleting a template asks for confirmation and is final', () => {
	test('Cancel keeps the template', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(37))
		await templateTitled(page, 'Crews')
		await page.reload()
		await (await rowAction(page, templateRow(page, 'Crews'), 'Delete')).click()
		const dialog = templateDeletion(page)
		await expect(dialog).toBeVisible()
		await expect(dialog).toContainText('“Crews” will be deleted for good. This cannot be undone.')
		await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
		await dialog.getByRole('button', { name: 'Cancel' }).click()
		await expect(dialog).toHaveCount(0)
		await expect(templateTitles(page)).toHaveText(['Crews'])
		await expect(templateMore(page, 'Crews')).toBeFocused()
		await page.context().close()
	})

	test('Confirming deletes the template for good', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(38))
		await templateTitled(page, 'Crews')
		await page.reload()
		await (await rowAction(page, templateRow(page, 'Crews'), 'Delete')).click()
		await templateDeletion(page).getByRole('button', { name: 'Delete', exact: true }).click()
		await expect(templateTitles(page)).toHaveCount(0)
		await page.reload()
		await expect(templateTitles(page)).toHaveCount(0)
		await expect(section(page, 'Templates')).toContainText('No templates yet.')
		await expect(titles(page, 'Trash')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe('The Templates card speaks the language of the browser', () => {
	test('The Templates card speaks French', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(39), 'fr-FR')
		await templateTitled(page, 'Crews')
		await page.reload()
		const card = section(page, 'Modèles')
		await expect(card.getByRole('heading', { name: 'Modèles' })).toBeVisible()
		await expect(card.getByRole('button', { name: 'Nouveau modèle' })).toBeVisible()
		await card.getByRole('button', { name: "Plus d'actions pour Crews" }).click()
		await expect(page.getByRole('menuitem')).toHaveText(['Renommer', 'Dupliquer', 'Supprimer'])
		await page.getByRole('menuitem', { name: 'Supprimer' }).click()
		const dialog = templateDeletion(page, 'Supprimer ce modèle ?')
		await expect(dialog.getByRole('heading')).toHaveText('Supprimer ce modèle ?')
		await expect(dialog).toContainText(
			'« Crews » sera supprimé définitivement. Cette action est irréversible.',
		)
		await page.context().close()
	})
})
