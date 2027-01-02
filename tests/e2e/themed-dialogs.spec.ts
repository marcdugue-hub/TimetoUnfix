import { expect, type Locator, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { onDocuments } from './helpers/documents'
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

/** `locator` shows the focus ring of the default theme. */
async function expectFocusRing(locator: Locator): Promise<void> {
	expect(await computed(locator, 'outline-style')).toBe('solid')
	expect(await computed(locator, 'outline-width')).toBe('2px')
	expect(await computed(locator, 'outline-color')).toBe('rgb(11, 87, 208)')
}

/** Presses Tab on the page of `target` until `target` has the focus (at most `limit` times). */
async function tabTo(target: Locator, limit = 40): Promise<void> {
	const page = target.page()
	for (let i = 0; i < limit; i++) {
		if (await target.evaluate((element) => element === document.activeElement)) return
		await page.keyboard.press('Tab')
	}
	await expect(target).toBeFocused()
}

/** Opens the account menu of `page` by its trigger, the avatar of the owner in the top bar. */
async function openAccountMenu(page: Page): Promise<void> {
	await page
		.getByRole('list', { name: 'Participants' })
		.getByRole('listitem', { name: `${OWNER.name} (you)` })
		.getByRole('button', { name: `Account: ${OWNER.name}` })
		.click()
	await expect(page.getByRole('textbox', { name: 'Display name' })).toBeVisible()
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

	test('A button of the Share dialog focused from the keyboard shows the focus ring', async ({
		browser,
	}) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('themed share focus'), OWNER)
		await openShare(page)
		const copy = page.getByRole('dialog').getByRole('button', { name: 'Copy link', exact: true })
		await expect(copy).toBeEnabled()
		await tabTo(copy)
		await expectFocusRing(copy)
		await page.context().close()
	})
})

test.describe('The account menu wears the tokens', () => {
	test('The name field and My boards of the account menu use the tokens', async ({ browser }) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('themed menu field'), OWNER)
		await openAccountMenu(page)
		await expectFieldTokens(page.getByRole('textbox', { name: 'Display name' }))
		const boards = page.getByRole('link', { name: 'My boards', exact: true })
		expect(await computed(boards, 'color')).toBe('rgb(11, 87, 208)')
		await page.context().close()
	})

	test('Sign out focused from the keyboard shows the focus ring', async ({ browser }) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('themed menu focus'), OWNER)
		await openAccountMenu(page)
		await expect(page.getByRole('textbox', { name: 'Display name' })).toBeFocused()
		const boards = page.getByRole('link', { name: 'My boards', exact: true })
		const signOut = page.getByRole('button', { name: 'Sign out', exact: true })
		await page.keyboard.press('Tab')
		await expect(boards).toBeFocused()
		await expectFocusRing(boards)
		await page.keyboard.press('Tab')
		await expect(signOut).toBeFocused()
		await expectFocusRing(signOut)
		await page.context().close()
	})
})

test.describe('The Privacy link shows the focus ring', () => {
	test('The Privacy link of the documents page focused from the keyboard shows the focus ring', async ({
		browser,
	}) => {
		const page = await onDocuments(browser, server, OWNER)
		const privacy = page.getByRole('link', { name: 'Privacy', exact: true })
		await expect(privacy).toBeVisible()
		await tabTo(privacy)
		await expectFocusRing(privacy)
		await page.context().close()
	})
})
