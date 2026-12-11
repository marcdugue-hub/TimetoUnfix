import { expect, type Locator, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { openShare, signedInOn, type TestOwner } from './helpers/owners'
import { uniqueBoard } from './helpers/participants'

/**
 * The Share dialog, the account menu and the link Privacy finished on the tokens (change
 * `themed-dialogs`, decision 0139): the fake provider and a signed-in server of their own, an
 * owner of their own. Styles are read through `getComputedStyle`, colours as `rgb()` strings.
 */
const OWNER: TestOwner = { email: 'themed-dialogs@example.test', name: 'Theo' }

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [OWNER.email])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** The computed value of the CSS property `property` of `locator`. */
function computed(locator: Locator, property: string): Promise<string> {
	return locator.evaluate(
		(element, name) => getComputedStyle(element).getPropertyValue(name),
		property,
	)
}

/** `locator` wears the field tokens of the default theme. */
async function expectFieldTokens(locator: Locator): Promise<void> {
	expect(await computed(locator, 'background-color')).toBe('rgb(255, 255, 255)')
	expect(await computed(locator, 'color')).toBe('rgb(26, 26, 26)')
	expect(await computed(locator, 'border-top-width')).toBe('1px')
	expect(await computed(locator, 'border-top-style')).toBe('solid')
	expect(await computed(locator, 'border-top-color')).toBe('rgb(138, 138, 138)')
	expect(await computed(locator, 'border-top-left-radius')).toBe('6px')
}

test.describe('The Share dialog wears the tokens', () => {
	test('The e-mail field of the Share dialog uses the field tokens', async ({ browser }) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('themed share field'), OWNER)
		await openShare(page)
		const field = page.getByRole('dialog').getByRole('textbox', { name: "Owner's e-mail address" })
		await expect(field).toBeVisible()
		await expectFieldTokens(field)
		await page.context().close()
	})
})
