import { type Browser, expect, type Locator, type Page, test } from '@playwright/test'
import {
	type Fake,
	type SignedInServer,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { boardTitled, callServer, onDocuments, row, section, titles } from './helpers/documents'
import { shareDialog } from './helpers/links'
import type { TestOwner } from './helpers/owners'

/**
 * The More menu of the board rows of the documents page (change `documents-row-more-menu`): the
 * fake provider and a signed-in server of their own, whitelisted owners of their own (one or two
 * per test, so that each test sees only its own boards), a window of 1280 by 800 pixels.
 */
const OWNERS: readonly string[] = Array.from(
	{ length: 24 },
	(_, i) => `more-menu-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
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

/** `who` on the documents page in a window of 1280 by 800, after `prepare` ran on it, reloaded. */
async function openPage(
	browser: Browser,
	who: TestOwner,
	prepare: (page: Page) => Promise<void> = async () => {},
	locale = 'en-US',
): Promise<Page> {
	const page = await onDocuments(browser, server, who, locale)
	await page.setViewportSize({ width: 1280, height: 800 })
	await prepare(page)
	await page.reload()
	await expect(page.getByTestId('documents-list')).toBeVisible()
	return page
}

/** The More button of the row of `title` in `name`, named after the board. */
function more(page: Page, name: string, title: string): Locator {
	return row(page, name, title).getByRole('button', { name: `More actions for ${title}` })
}

/** The menu of the board titled `title`. */
function menuOf(page: Page, title: string): Locator {
	return page.getByRole('menu', { name: `More actions for ${title}` })
}

/** The words of the menu `menu` in order, a separator as `-`. */
function drawn(menu: Locator): Promise<string[]> {
	return menu.evaluate((element) =>
		Array.from(element.children).map((child) =>
			child.getAttribute('role') === 'separator' ? '-' : (child.textContent ?? '').trim(),
		),
	)
}

const ACTIONS = ['Rename', 'Duplicate', 'Share', 'Versions', 'Download', '-', 'Delete']

/** The items of the menu of a row of "My boards": Move to after Download (change `board-folders`). */
const MINE_ACTIONS = [
	'Rename',
	'Duplicate',
	'Share',
	'Versions',
	'Download',
	'Move to',
	'-',
	'Delete',
]

test.describe('Each board row groups its secondary actions in a More menu', () => {
	test('The More menu lists the actions of the row in two groups', async ({ browser }) => {
		const page = await openPage(browser, owner(0), async (p) => {
			await boardTitled(p, 'Plan')
		})
		const button = more(page, 'My boards', 'Plan')
		await expect(button).toHaveAttribute('aria-expanded', 'false')
		await button.click()
		await expect(button).toHaveAttribute('aria-expanded', 'true')
		await expect(button).toHaveAttribute('aria-haspopup', 'menu')
		await expect(menuOf(page, 'Plan')).toBeVisible()
		expect(await drawn(menuOf(page, 'Plan'))).toEqual(MINE_ACTIONS)
		await page.context().close()
	})

	test('Choosing an item runs its action and closes the menu', async ({ browser }) => {
		const page = await openPage(browser, owner(1), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await more(page, 'My boards', 'Plan').click()
		await menuOf(page, 'Plan').getByRole('menuitem', { name: 'Rename', exact: true }).click()
		await expect(page.getByRole('menu')).toHaveCount(0)
		const field = section(page, 'My boards').getByRole('textbox')
		await field.fill('Target')
		await field.press('Enter')
		await expect(titles(page, 'My boards')).toHaveText(['Target'])
		await expect(page.getByRole('menu')).toHaveCount(0)
		await page.context().close()
	})

	test('A board shared with the owner offers the same menu', async ({ browser }) => {
		const a = owner(2)
		const b = await onDocuments(browser, server, owner(3))
		const target = await boardTitled(b, 'Target')
		expect(
			(await callServer(b, 'POST', `/board/${target}/owners`, { email: a.email })).status,
		).toBe(200)
		const page = await openPage(browser, a)
		await expect(titles(page, 'Shared with me')).toHaveText(['Target'])
		await more(page, 'Shared with me', 'Target').click()
		expect(await drawn(menuOf(page, 'Target'))).toEqual(ACTIONS)
		await b.context().close()
		await page.context().close()
	})

	test('The title still opens the board and the Trash keeps its buttons', async ({ browser }) => {
		const page = await openPage(browser, owner(4), async (p) => {
			await boardTitled(p, 'Plan')
			const old = await boardTitled(p, 'Old')
			expect((await callServer(p, 'DELETE', `/board/${old}`)).status).toBe(204)
		})
		// The boards of My boards have a More button; the Trash rows keep their two buttons.
		await expect(more(page, 'My boards', 'Plan')).toBeVisible()
		const old = row(page, 'Trash', 'Old')
		await expect(old.getByRole('button')).toHaveText(['Restore', 'Delete forever'])
		await expect(old.getByRole('button', { name: /More/ })).toHaveCount(0)
		const roles = welcomeRoles(page)
		await section(page, 'My boards').getByRole('link', { name: 'Plan' }).click()
		await expect(page).toHaveURL(/\?board=/)
		await expect(page.getByTestId('board')).toBeVisible()
		await expect.poll(() => roles).toEqual(['owner'])
		await page.context().close()
	})

	test('Delete keeps its confirmation', async ({ browser }) => {
		const page = await openPage(browser, owner(5), async (p) => {
			await boardTitled(p, 'Plan')
		})
		let accept = false
		const asked: string[] = []
		page.on('dialog', (dialog) => {
			asked.push(dialog.message())
			void (accept ? dialog.accept() : dialog.dismiss())
		})
		await more(page, 'My boards', 'Plan').click()
		await menuOf(page, 'Plan').getByRole('menuitem', { name: 'Delete', exact: true }).click()
		await expect.poll(() => asked.length).toBe(1)
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await expect(more(page, 'My boards', 'Plan')).toBeFocused()
		accept = true
		await more(page, 'My boards', 'Plan').click()
		await menuOf(page, 'Plan').getByRole('menuitem', { name: 'Delete', exact: true }).click()
		await expect(titles(page, 'My boards')).toHaveCount(0)
		await expect(titles(page, 'Trash')).toHaveText(['Plan'])
		expect(asked).toHaveLength(2)
		await page.context().close()
	})
})

test.describe('The actions of a board row are named as before', () => {
	test('The six actions are menu items with their names', async ({ browser }) => {
		const page = await openPage(browser, owner(6), async (p) => {
			await boardTitled(p, 'Plan')
		})
		const plan = row(page, 'My boards', 'Plan')
		await more(page, 'My boards', 'Plan').click()
		const names = ['Rename', 'Duplicate', 'Share', 'Versions', 'Download', 'Move to', 'Delete']
		await expect(plan.getByRole('menuitem')).toHaveText(names)
		for (const name of names) {
			await expect(plan.getByRole('menuitem', { name, exact: true })).toHaveCount(1)
			await expect(plan.getByRole('button', { name, exact: true })).toHaveCount(0)
		}
		await page.context().close()
	})
})

test.describe('The More menu is operated from the keyboard', () => {
	test('Only one menu is open', async ({ browser }) => {
		const page = await openPage(browser, owner(7), async (p) => {
			await boardTitled(p, 'Plan')
			await boardTitled(p, 'Target')
		})
		await more(page, 'My boards', 'Plan').click()
		await expect(menuOf(page, 'Plan')).toBeVisible()
		await more(page, 'My boards', 'Target').click()
		await expect(menuOf(page, 'Target')).toBeVisible()
		await expect(menuOf(page, 'Plan')).toHaveCount(0)
		await expect(page.getByRole('menu')).toHaveCount(1)
		await page.context().close()
	})

	test('The menu opens from the keyboard and the arrows move in it', async ({ browser }) => {
		const page = await openPage(browser, owner(8), async (p) => {
			await boardTitled(p, 'Plan')
		})
		const menu = menuOf(page, 'Plan')
		const item = (name: string) => menu.getByRole('menuitem', { name, exact: true })
		await more(page, 'My boards', 'Plan').focus()
		await page.keyboard.press('Enter')
		await expect(item('Rename')).toBeFocused()
		await page.keyboard.press('ArrowDown')
		await page.keyboard.press('ArrowDown')
		await expect(item('Share')).toBeFocused()
		await page.keyboard.press('End')
		await expect(item('Delete')).toBeFocused()
		await page.keyboard.press('ArrowDown')
		await expect(item('Rename')).toBeFocused()
		await page.keyboard.press('ArrowUp')
		await expect(item('Delete')).toBeFocused()
		await page.keyboard.press('Home')
		await expect(item('Rename')).toBeFocused()
		await page.context().close()
	})

	test('Down Arrow on More opens the menu', async ({ browser }) => {
		const page = await openPage(browser, owner(9), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await more(page, 'My boards', 'Plan').focus()
		await page.keyboard.press('ArrowDown')
		await expect(menuOf(page, 'Plan').getByRole('menuitem', { name: 'Rename' })).toBeFocused()
		await page.context().close()
	})

	test('Escape closes the menu and gives the focus back', async ({ browser }) => {
		const page = await openPage(browser, owner(10), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await more(page, 'My boards', 'Plan').click()
		await expect(menuOf(page, 'Plan')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(page.getByRole('menu')).toHaveCount(0)
		await expect(more(page, 'My boards', 'Plan')).toBeFocused()
		await expect(page.getByRole('dialog')).toHaveCount(0)
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.context().close()
	})

	test('A press outside closes the menu', async ({ browser }) => {
		const page = await openPage(browser, owner(11), async (p) => {
			await boardTitled(p, 'Plan')
			await boardTitled(p, 'Target')
		})
		await more(page, 'My boards', 'Plan').click()
		await expect(menuOf(page, 'Plan')).toBeVisible()
		await page.getByRole('searchbox').click()
		await expect(page.getByRole('menu')).toHaveCount(0)
		await expect(page.getByRole('dialog')).toHaveCount(0)
		await expect(titles(page, 'My boards')).toHaveCount(2)
		await page.context().close()
	})

	test('Enter chooses the focused item', async ({ browser }) => {
		const page = await openPage(browser, owner(12), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await more(page, 'My boards', 'Plan').focus()
		await page.keyboard.press('Enter')
		for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown')
		await expect(menuOf(page, 'Plan').getByRole('menuitem', { name: 'Download' })).toBeFocused()
		const downloaded = page.waitForEvent('download')
		await page.keyboard.press('Enter')
		expect((await downloaded).suggestedFilename()).toBe('Plan.ttufx')
		await expect(page.getByRole('menu')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe('A Versions dialog returns the focus to its More button', () => {
	test('The focus returns to More when the Versions dialog closes', async ({ browser }) => {
		const page = await openPage(browser, owner(13), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await more(page, 'My boards', 'Plan').click()
		await menuOf(page, 'Plan').getByRole('menuitem', { name: 'Versions', exact: true }).click()
		const dialog = page.getByTestId('versions-dialog')
		await expect(dialog).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await expect(more(page, 'My boards', 'Plan')).toBeFocused()
		await page.context().close()
	})
})

test.describe('The Share dialog of a board row returns the focus to its More button', () => {
	test('The focus returns to More when the Share dialog closes', async ({ browser }) => {
		const page = await openPage(browser, owner(14), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await more(page, 'My boards', 'Plan').click()
		await menuOf(page, 'Plan').getByRole('menuitem', { name: 'Share', exact: true }).click()
		const dialog = shareDialog(page)
		await expect(dialog).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await expect(more(page, 'My boards', 'Plan')).toBeFocused()
		await page.context().close()
	})
})

test.describe('The More menu is written in the language of the browser', () => {
	test('The menu speaks French in a French browser', async ({ browser }) => {
		const page = await openPage(
			browser,
			owner(15),
			async (p) => {
				await boardTitled(p, 'Plan')
			},
			'fr-FR',
		)
		const button = row(page, 'Mes tableaux', 'Plan').getByRole('button', {
			name: "Plus d'actions pour Plan",
		})
		await expect(button).toHaveText('Plus')
		await button.click()
		const menu = page.getByRole('menu', { name: "Plus d'actions pour Plan" })
		await expect(menu).toBeVisible()
		expect(await drawn(menu)).toEqual([
			'Renommer',
			'Dupliquer',
			'Partager',
			'Versions',
			'Télécharger',
			'Déplacer vers',
			'-',
			'Supprimer',
		])
		await page.context().close()
	})
})
