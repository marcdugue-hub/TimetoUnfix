import { expect, type Page, test } from '@playwright/test'
import { make, pressEscape, redo, undo } from './helpers'
import {
	boardPage,
	confirmAtProvider,
	type Fake,
	type SignedInServer,
	signInWith,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { boardTitled, callServer, onDocuments, section, titles } from './helpers/documents'
import type { TestOwner } from './helpers/owners'
import { placesOf } from './helpers/participants'
import { templateTitled, templateTitles } from './helpers/templates'

/** Whitelisted owners, a few per test, so that each test sees only its own boards. */
const OWNERS: readonly string[] = Array.from(
	{ length: 30 },
	(_, i) => `deleting-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

/**
 * The deletion of an account from the documents page (change `account-deletion-privacy`, spec
 * `documents-page`): the fake provider and a server of their own for each worker, the page served
 * by it, no address trusted; every owner in a browser of its own.
 */
let fake: Fake
let server: SignedInServer
/** A server whose sign-ins grow old after 2 seconds (change `privacy-reauth-retention`). */
let quick: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	// The first address is the admin's; no test deletes it.
	server = await startSignedIn(fake, ['deleting-admin@example.test', ...OWNERS])
	quick = await startSignedIn(
		fake,
		['deleting-admin@example.test', ...OWNERS],
		['reauth_seconds = 2'],
	)
})

test.afterAll(async () => {
	await server?.stop()
	await quick?.stop()
	await fake?.stop()
})

/** The name of the session cookie of the server. */
const SESSION_COOKIE = '__Host-ttufx_session'

/** A board "Plan" of `a` alone and a board "Shared" made by `a` with `b` as co-owner. */
async function planAndShared(a: Page, b: TestOwner): Promise<{ plan: string; shared: string }> {
	const plan = await boardTitled(a, 'Plan')
	const shared = await boardTitled(a, 'Shared')
	expect((await callServer(a, 'POST', `/board/${shared}/owners`, { email: b.email })).status).toBe(
		200,
	)
	return { plan, shared }
}

/** Presses Delete my account on the documents page `page`, then confirms in the dialog. */
async function deleteMyAccount(page: Page): Promise<void> {
	await page.getByRole('button', { name: 'Delete my account' }).click()
	await deleteDialog(page).getByRole('button', { name: 'Delete my account' }).click()
}

/** The confirmation dialog of the deletion. */
function deleteDialog(page: Page) {
	return page.getByRole('dialog', { name: 'Delete your account?' })
}

test.describe('An owner deletes its account from the documents page', () => {
	test('Cancel keeps the account', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(0))
		await boardTitled(page, 'Plan')
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.getByRole('button', { name: 'Delete my account' }).click()
		const dialog = deleteDialog(page)
		await expect(dialog).toBeVisible()
		await expect(dialog).toContainText(
			'Your account, your folders, your templates and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone.',
		)
		await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
		await dialog.getByRole('button', { name: 'Cancel' }).click()
		await expect(dialog).toHaveCount(0)
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.context().close()
	})

	test('The dialog names the templates', async ({ browser }) => {
		const a = await onDocuments(browser, server, owner(20))
		await section(a, 'Account').getByRole('button', { name: 'Delete my account' }).click()
		const dialog = a.getByRole('dialog', { name: 'Delete your account?' })
		await expect(dialog).toContainText(
			'Your account, your folders, your templates and every board you own alone, with its versions and images, will be deleted for good.',
		)
		await a.context().close()
	})

	test('Confirming deletes the account', async ({ browser }) => {
		const b = await onDocuments(browser, server, owner(2))
		const a = await onDocuments(browser, server, owner(1))
		await planAndShared(a, owner(2))
		await templateTitled(a, 'Crews')
		expect((await callServer(a, 'POST', '/folders', { name: 'Clients' })).status).toBe(200)
		await a.reload()
		await expect(titles(a, 'My boards')).toHaveText(['Shared', 'Plan'])
		await expect(templateTitles(a)).toHaveText(['Crews'])
		await expect(section(a, 'My boards').getByRole('group')).toHaveCount(2)
		await deleteMyAccount(a)
		await expect(a.getByTestId('sign-in-screen')).toBeVisible()
		await expect(a.getByRole('alert')).toHaveText('Your account has been deleted.')
		const cookies = await a.context().cookies()
		expect(cookies.filter((c) => c.name === SESSION_COOKIE)).toEqual([])
		await signInWith(a, 'Google').click()
		await confirmAtProvider(a, owner(1).email, { name: owner(1).name })
		await expect(a.getByTestId('documents-list')).toBeVisible()
		await expect(titles(a, 'My boards')).toHaveCount(0)
		await expect(titles(a, 'Shared with me')).toHaveCount(0)
		// No folder but the default folder.
		await expect(section(a, 'My boards').getByRole('group')).toHaveCount(1)
		await expect(
			section(a, 'My boards').getByRole('group', { name: 'Clients', exact: true }),
		).toHaveCount(0)
		await expect(section(a, 'Templates')).toContainText('No templates yet.')
		await expect(templateTitles(a)).toHaveCount(0)
		await a.context().close()
		await b.context().close()
	})
	test('Another tab of the deleted owner shows the sign-in screen', async ({ browser }) => {
		const a = await onDocuments(browser, server, owner(3))
		const plan = await boardTitled(a, 'Plan')
		const tab = await a.context().newPage()
		const roles = welcomeRoles(tab)
		await tab.goto(boardPage(server, plan))
		await expect.poll(() => roles).toEqual(['owner'])
		await expect(tab.getByTestId('board')).toBeVisible()
		await deleteMyAccount(a)
		await expect(a.getByRole('alert')).toHaveText('Your account has been deleted.')
		// The sign-in screen covers the board, as for any sign-in-required (spec `owner-auth`).
		await expect(tab.getByTestId('sign-in-screen')).toBeVisible()
		await a.context().close()
	})
	test('Deleting the account is not an undo step', async ({ browser }) => {
		const b = await onDocuments(browser, server, owner(5))
		const a = await onDocuments(browser, server, owner(4))
		const { shared } = await planAndShared(a, owner(5))
		const tab = await b.context().newPage()
		const roles = welcomeRoles(tab)
		await tab.goto(boardPage(server, shared))
		await expect.poll(() => roles).toEqual(['owner'])
		const id = await make(tab, 'postIt', { x: 400, y: 300 })
		await pressEscape(tab)
		const ids = async () => (await placesOf(tab)).map((p) => p.id)
		await expect.poll(ids).toEqual([id])
		await deleteMyAccount(a)
		await expect(a.getByRole('alert')).toHaveText('Your account has been deleted.')
		await undo(tab)
		await expect.poll(ids).toEqual([])
		await redo(tab)
		await expect.poll(ids).toEqual([id])
		await expect(tab.getByTestId('board')).toBeVisible()
		await expect(tab.getByTestId('sign-in-screen')).toHaveCount(0)
		await expect(tab.getByTestId('owner-screen')).toHaveCount(0)
		expect(roles).toEqual(['owner'])
		await a.context().close()
		await b.context().close()
	})
})

test.describe('The account deletion is written in both languages', () => {
	test('The account deletion is written in English', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(6), 'en-US')
		await expect(section(page, 'Account')).toBeVisible()
		await expect(section(page, 'Account').getByRole('heading', { name: 'Account' })).toBeVisible()
		await page.getByRole('button', { name: 'Delete my account' }).click()
		const dialog = deleteDialog(page)
		await expect(dialog.getByRole('heading', { name: 'Delete your account?' })).toBeVisible()
		await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible()
		await expect(dialog.getByRole('button', { name: 'Delete my account' })).toBeVisible()
		await page.context().close()
	})

	test('The account deletion is written in French', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(7), 'fr-FR')
		await expect(section(page, 'Compte').getByRole('heading', { name: 'Compte' })).toBeVisible()
		await page.getByRole('button', { name: 'Supprimer mon compte' }).click()
		const dialog = page.getByRole('dialog', { name: 'Supprimer votre compte ?' })
		await expect(dialog.getByRole('heading', { name: 'Supprimer votre compte ?' })).toBeVisible()
		await expect(dialog.getByRole('button', { name: 'Annuler', exact: true })).toBeVisible()
		await dialog.getByRole('button', { name: 'Supprimer mon compte' }).click()
		await expect(page.getByTestId('sign-in-screen')).toBeVisible()
		await expect(page.getByRole('alert')).toHaveText('Votre compte a été supprimé.')
		await page.context().close()
	})
})

/** The name of the session of `page`, read from the server. */
async function sessionName(page: Page): Promise<unknown> {
	return page.evaluate(async () => {
		const answer = await fetch('/auth/session', { credentials: 'same-origin' })
		return ((await answer.json()) as { name?: unknown }).name
	})
}

test.describe('An owner deletes its account from the documents page', () => {
	test('An old sign-in is confirmed at the provider before the deletion', async ({ browser }) => {
		const a = await onDocuments(browser, quick, owner(20))
		await boardTitled(a, 'Plan')
		await a.reload()
		await expect(titles(a, 'My boards')).toHaveText(['Plan'])
		// The only way to age a sign-in at the server: wait beyond `reauth_seconds`.
		await a.waitForTimeout(3000)
		await deleteMyAccount(a)
		await confirmAtProvider(a, owner(20).email)
		const dialog = deleteDialog(a)
		await expect(dialog).toBeVisible()
		await expect(titles(a, 'My boards')).toHaveText(['Plan'])
		await dialog.getByRole('button', { name: 'Delete my account' }).click()
		await expect(a.getByTestId('sign-in-screen')).toBeVisible()
		await expect(a.getByRole('alert')).toHaveText('Your account has been deleted.')
		await a.context().close()
	})

	test('A re-authentication as another account deletes nothing', async ({ browser }) => {
		const a = await onDocuments(browser, quick, owner(21))
		await boardTitled(a, 'Plan')
		await a.reload()
		await expect(titles(a, 'My boards')).toHaveText(['Plan'])
		await a.waitForTimeout(3000)
		await deleteMyAccount(a)
		await confirmAtProvider(a, owner(22).email)
		const dialog = deleteDialog(a)
		await expect(dialog).toBeVisible()
		await expect(dialog.getByRole('alert')).toHaveText(
			'Your sign-in could not be confirmed. Your account was not deleted.',
		)
		await dialog.getByRole('button', { name: 'Cancel' }).click()
		await expect(dialog).toHaveCount(0)
		await expect(titles(a, 'My boards')).toHaveText(['Plan'])
		expect(await sessionName(a)).toBe(owner(21).name)
		await a.context().close()
	})
})
