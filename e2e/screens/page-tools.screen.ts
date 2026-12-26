import { resolve } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { openPageList, openToolsDialog, pageListMenu, pageNames, toolSwitch } from '../helpers'
import {
	type Fake,
	type SignedInServer,
	startFake,
	startSignedIn,
	welcomeRoles,
} from '../helpers/auth'
import { linkAddress, makeLink } from '../helpers/links'
import { ADA, signedInOn } from '../helpers/owners'
import { uniqueBoard } from '../helpers/participants'
import { chooseLanguage } from '../helpers/properties'
import { capture, type Look } from './capture'

/**
 * The screens of the Tools dialog of a page (change `page-tool-sets`, spec `review-screenshots`):
 * the fake provider and two signed-in servers, the second with the example theme of
 * `deploy/theme/`; one test per screen and look, titled `<name> [default]` or `<name> [themed]`.
 */
let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	plain = await startSignedIn(fake, [ADA.email])
	themed = await startSignedIn(
		fake,
		[ADA.email],
		[`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`],
	)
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

/** Turns one switch of the open Tools dialog off. */
async function turnOff(page: Page, family: 'unfix' | 'common' | 'diagram', column: string) {
	const control = toolSwitch(page, family, column as 'owner' | 'participants')
	await control.click()
	await expect(control).toHaveAttribute('aria-checked', 'false')
}

for (const look of ['default', 'themed'] as const) {
	for (const [name, language] of [
		['page-tools-dialog', 'en'],
		['page-tools-dialog-fr', 'fr'],
	] as const) {
		test(`${name} [${look}]`, async ({ browser }) => {
			const board = uniqueBoard(`screen ${name}`)
			const { page } = await signedInOn(browser, serverOf(look), board, ADA)
			if (language === 'fr') await chooseLanguage(page, 'fr')
			await openToolsDialog(page, 'Page 1')
			await turnOff(page, 'diagram', 'owner')
			await turnOff(page, 'common', 'participants')
			await expect(page.getByTestId('palette-group-shapes')).toHaveCount(0)
			await expect(pageListMenu(page)).toBeVisible()
			await capture(page, name, look)
			await page.context().close()
		})
	}

	for (const [name, language] of [
		['page-tools-guest', 'en'],
		['page-tools-guest-fr', 'fr'],
	] as const) {
		test(`${name} [${look}]`, async ({ browser }) => {
			const server = serverOf(look)
			const board = uniqueBoard(`screen ${name}`)
			const { page: owner } = await signedInOn(browser, server, board, ADA)
			if (language === 'fr') await chooseLanguage(owner, 'fr')
			await openToolsDialog(owner, 'Page 1')
			await turnOff(owner, 'unfix', 'participants')
			const token = await makeLink(owner, board, 'guest')
			const context = await browser.newContext({ locale: language === 'fr' ? 'fr-FR' : 'en-US' })
			const guest = await context.newPage()
			const roles = welcomeRoles(guest)
			await guest.goto(linkAddress(server, board, 'guest', token))
			await guest.getByRole('textbox').fill('Bo')
			await guest.keyboard.press('Enter')
			await expect.poll(() => roles).toEqual(['guest'])
			await guest.waitForFunction(() => window.__e2e?.ready === true)
			await expect.poll(() => pageNames(guest)).toEqual(['Page 1'])
			// The guest follows the language of the document, which the owner chose.
			await expect(guest.locator('html')).toHaveAttribute('lang', language)
			await expect(guest.getByTestId('palette-group-crew')).toHaveCount(0)
			await openPageList(guest)
			await expect(pageListMenu(guest).getByTestId('page-actions')).toHaveCount(0)
			await expect(pageListMenu(guest).getByTestId('page-create')).toHaveCount(0)
			await capture(guest, name, look)
			await context.close()
			await owner.context().close()
		})
	}
}
