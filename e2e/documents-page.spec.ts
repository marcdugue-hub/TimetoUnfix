import { expect, test } from '@playwright/test'
import {
	type Fake,
	type SignedInServer,
	signInWith,
	startFake,
	startSignedIn,
} from './helpers/auth'
import { documentsPage } from './helpers/documents'
import { ADA, NEWCOMERS } from './helpers/owners'

/**
 * The documents page (change `documents-page`): the fake provider and a server of their own for
 * each worker, the page served by it, no address trusted; every owner in a browser of its own.
 */
let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA.email, ...NEWCOMERS])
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
