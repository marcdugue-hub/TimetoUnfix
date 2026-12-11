import { resolve } from 'node:path'
import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signIn,
	signInWith,
	startFake,
	startSignedIn,
} from '../helpers/auth'
import { onDocuments } from '../helpers/documents'
import { ADA, openShare, signedInOn } from '../helpers/owners'
import { uniqueBoard } from '../helpers/participants'
import { capture, type Look } from './capture'

/**
 * The online screens of `npm run screenshots` (change `provider-assets-and-screenshots`, design
 * D5): the fake provider and two signed-in servers, the second with the example theme of
 * `deploy/theme/`; one test per screen and look, titled `<name> [default]` or `<name> [themed]`.
 */

/** The second owner, for the board of another owner. */
const GRACE = { email: 'grace@example.test', name: 'Grace' }

let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	const owners = [ADA.email, GRACE.email]
	plain = await startSignedIn(fake, owners)
	themed = await startSignedIn(fake, owners, [
		`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`,
	])
})

test.afterAll(async () => {
	await themed?.stop()
	await plain?.stop()
	await fake?.stop()
})

/** The server of `look`. */
function serverOf(look: Look): SignedInServer {
	return look === 'themed' ? themed : plain
}

/** A new page in a context of its own (the viewport and locale of the screens config). */
async function freshPage(browser: Browser): Promise<Page> {
	const context = await browser.newContext()
	return context.newPage()
}

for (const look of ['default', 'themed'] as const) {
	test(`sign-in [${look}]`, async ({ browser }) => {
		const page = await freshPage(browser)
		await page.goto(boardPage(serverOf(look), uniqueBoard('screen sign-in')))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await capture(page, 'sign-in', look)
		await page.context().close()
	})

	test(`owner-screen [${look}]`, async ({ browser }) => {
		const server = serverOf(look)
		const board = uniqueBoard('screen owner')
		const first = await signedInOn(browser, server, board, ADA)
		await first.page.context().close()
		const page = await freshPage(browser)
		await page.goto(boardPage(server, board))
		await signIn(page, 'Google', GRACE.email, { name: GRACE.name })
		await expect(page.getByText('This board belongs to another owner.')).toBeVisible()
		await capture(page, 'owner-screen', look)
		await page.context().close()
	})

	test(`documents [${look}]`, async ({ browser }) => {
		const page = await onDocuments(browser, serverOf(look), ADA)
		await capture(page, 'documents', look)
		await page.context().close()
	})

	test(`share-dialog [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen share'), ADA)
		await openShare(page)
		await capture(page, 'share-dialog', look)
		await page.context().close()
	})

	test(`account-menu [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen menu'), ADA)
		await page
			.getByRole('list', { name: 'Participants' })
			.getByRole('listitem', { name: 'Ada (you)' })
			.getByRole('button', { name: 'Account: Ada' })
			.click()
		await expect(page.getByRole('textbox', { name: 'Display name' })).toBeVisible()
		await capture(page, 'account-menu', look)
		await page.context().close()
	})

	test(`privacy [${look}]`, async ({ browser }) => {
		const page = await freshPage(browser)
		await page.goto(`${serverOf(look).origin}/privacy`)
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		await capture(page, 'privacy', look)
		await page.context().close()
	})
}
