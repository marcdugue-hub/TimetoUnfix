import { expect, type Page, test } from '@playwright/test'
import { boardPage, type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { onDocuments } from './helpers/documents'
import { linkAddress, makeLink, nameField, OWNER, openLink, ownerOn } from './helpers/links'
import { uniqueBoard } from './helpers/participants'

/**
 * The privacy page (change `account-deletion-privacy`, spec `privacy`): the fake provider and a
 * server of their own for each worker, the page served by it, no address trusted; every visitor
 * in a fresh browser.
 */
let fake: Fake
/** A server stating its contact and its country. */
let server: SignedInServer
/** A server whose configuration leaves out the privacy fields. */
let bare: SignedInServer
/** A server in Germany stating no contact. */
let german: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(
		fake,
		[OWNER],
		['privacy_contact = "privacy@example.test"', 'privacy_country = "CA"'],
	)
	bare = await startSignedIn(fake, [OWNER])
	german = await startSignedIn(fake, [OWNER], ['privacy_country = "DE"'])
})

test.afterAll(async () => {
	await server?.stop()
	await bare?.stop()
	await german?.stop()
	await fake?.stop()
})

/** The address of the privacy page of `on`. */
function privacyPage(on: SignedInServer): string {
	return `${on.origin}/privacy`
}

/** The section of the privacy page titled `name`. */
function privacySection(page: Page, name: string) {
	return page.getByRole('region', { name })
}

/** The sections of the privacy page in English. */
const SECTIONS = [
	'What is stored',
	'Where',
	'How long',
	'Backups',
	'Cookies',
	'Deleting your data',
	'Contact',
] as const

test.describe('The privacy page tells what the server keeps', () => {
	test('The privacy page tells what is stored', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		await page.goto(privacyPage(server))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		for (const name of SECTIONS) {
			await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
			await expect(privacySection(page, name)).toBeVisible()
		}
		await expect(privacySection(page, 'What is stored')).toContainText('salted hash')
		await expect(privacySection(page, 'Where')).toContainText('Canada')
		await expect(privacySection(page, 'How long')).toContainText('30 days')
		await expect(privacySection(page, 'How long')).toContainText('7 days')
		await expect(privacySection(page, 'Backups')).toContainText('no backup')
		await expect(privacySection(page, 'Deleting your data')).toContainText('Delete my account')
		await expect(privacySection(page, 'Contact')).toContainText('privacy@example.test')
		await expect(page.getByTestId('board')).toHaveCount(0)
		await context.close()
	})

	test('A page without a contact says so', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		await page.goto(privacyPage(bare))
		await expect(privacySection(page, 'Contact')).toContainText('This server states no contact.')
		await expect(privacySection(page, 'Where')).toContainText('this server states no country')
		await context.close()
	})
	test('The privacy page sets no cookie', async ({ browser }) => {
		const board = uniqueBoard('privacy no cookie')
		const owner = await ownerOn(browser, server, board)
		const token = await makeLink(owner.page, board, 'guest')
		const { page } = await openLink(browser, privacyPage(server))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		await page.goto(linkAddress(server, board, 'guest', token))
		await expect(nameField(page)).toBeVisible()
		expect(await page.context().cookies()).toEqual([])
		await page.context().close()
		await owner.page.context().close()
	})
})

/** Presses the link "Privacy" of `page`: the new tab it opens, once it shows the privacy page. */
async function openPrivacyLink(page: Page, name = 'Privacy'): Promise<Page> {
	const opened = page.context().waitForEvent('page')
	await page.getByRole('link', { name, exact: true }).click()
	const tab = await opened
	await expect(tab.getByRole('heading', { level: 1, name })).toBeVisible()
	expect(new URL(tab.url()).pathname).toBe('/privacy')
	return tab
}

test.describe('The privacy page is reachable from the sign-in, documents and guest screens', () => {
	test('The sign-in screen links to the privacy page', async ({ browser }) => {
		const { page } = await openLink(browser, boardPage(server, 'a'))
		await expect(page.getByTestId('sign-in-screen')).toBeVisible()
		await openPrivacyLink(page)
		await expect(page.getByTestId('sign-in-screen')).toBeVisible()
		await page.context().close()
	})

	test('The documents page links to the privacy page', async ({ browser }) => {
		const page = await onDocuments(browser, server, { email: OWNER, name: 'Ada' })
		await openPrivacyLink(page)
		await expect(page.getByTestId('documents-list')).toBeVisible()
		await page.context().close()
	})

	test('The guest name screen links to the privacy page', async ({ browser }) => {
		const board = uniqueBoard('privacy guest link')
		const owner = await ownerOn(browser, server, board)
		const token = await makeLink(owner.page, board, 'guest')
		const { page } = await openLink(browser, linkAddress(server, board, 'guest', token))
		await expect(nameField(page)).toBeVisible()
		await openPrivacyLink(page)
		await expect(nameField(page)).toBeVisible()
		await page.context().close()
		await owner.page.context().close()
	})
	test('A local document has no privacy link', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(page.getByRole('link', { name: 'Privacy' })).toHaveCount(0)
	})
})

test.describe('The privacy page is written in both languages', () => {
	test('The privacy page is written in English', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(german), 'en-US')
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		for (const name of SECTIONS) await expect(privacySection(page, name)).toBeVisible()
		await expect(privacySection(page, 'Where')).toContainText('Germany')
		await expect(privacySection(page, 'How long')).toContainText('30 days')
		await expect(privacySection(page, 'How long')).toContainText('7 days')
		await page.context().close()
	})

	test('The privacy page is written in French', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(german), 'fr-FR')
		await expect(page.getByRole('heading', { level: 1, name: 'Confidentialité' })).toBeVisible()
		for (const name of [
			'Ce qui est conservé',
			'Où',
			'Combien de temps',
			'Sauvegardes',
			'Cookies',
			'Supprimer vos données',
			'Contact',
		]) {
			await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
			await expect(privacySection(page, name)).toBeVisible()
		}
		await expect(privacySection(page, 'Où')).toContainText('Allemagne')
		await expect(privacySection(page, 'Combien de temps')).toContainText('30 jours')
		await expect(privacySection(page, 'Combien de temps')).toContainText('7 jours')
		await expect(privacySection(page, 'Contact')).toContainText(
			"Ce serveur n'indique aucun contact.",
		)
		await page.context().close()
	})

	test('The privacy link follows the language', async ({ browser }) => {
		const { page } = await openLink(browser, boardPage(server, 'a'), 'fr-FR')
		await expect(page.getByTestId('sign-in-screen')).toBeVisible()
		await expect(page.getByRole('link', { name: 'Confidentialité', exact: true })).toBeVisible()
		await page.context().close()
	})
})
