import { expect, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { OWNER } from './helpers/links'

/**
 * The privacy page (change `account-deletion-privacy`, spec `privacy`): the fake provider and a
 * server of their own for each worker, the page served by it, no address trusted; every visitor
 * in a fresh browser.
 */
let fake: Fake
/** A server stating its contact and its country. */
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(
		fake,
		[OWNER],
		['privacy_contact = "privacy@example.test"', 'privacy_country = "CA"'],
	)
})

test.afterAll(async () => {
	await server?.stop()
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
})
