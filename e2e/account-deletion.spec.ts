import { expect, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { boardTitled, onDocuments, titles } from './helpers/documents'
import type { TestOwner } from './helpers/owners'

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

test.beforeAll(async () => {
	fake = await startFake()
	// The first address is the admin's; no test deletes it.
	server = await startSignedIn(fake, ['deleting-admin@example.test', ...OWNERS])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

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
			'Your account and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone.',
		)
		await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
		await dialog.getByRole('button', { name: 'Cancel' }).click()
		await expect(dialog).toHaveCount(0)
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.context().close()
	})
})
