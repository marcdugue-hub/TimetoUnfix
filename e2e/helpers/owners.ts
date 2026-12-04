import { type Browser, expect, type Page } from '@playwright/test'
import { boardPage, type SignedInServer, signIn, welcomeRoles } from './auth'
import { shareButton, shareDialog } from './links'

/**
 * The owners of a board (change `co-owners`, design D7): owners signed in with a display name in
 * browsers of their own, the owners section of the Share dialog, and the owner list read through
 * the page's own call of the owner route.
 */

/** A whitelisted owner of the tests: its address and the name its provider gives. */
export interface TestOwner {
	email: string
	name: string
}

/** The owner of the boards of the tests. */
export const ADA: TestOwner = { email: 'ada@example.test', name: 'Ada' }

/**
 * Whitelisted addresses that each test uses once, so that each one is an address that never
 * signed in when the test adds it (the server of a worker serves several tests).
 */
export const NEWCOMERS: readonly string[] = Array.from(
	{ length: 16 },
	(_, i) => `newcomer-${i + 1}@example.test`,
)

/** An address that is not on the whitelist. */
export const OUTSIDE = 'zed@example.test'

/**
 * `owner` signed in on board `board` in a browser of its own (locale `locale`): the page and the
 * roles of its welcomes, once it joined as owner.
 */
export async function signedInOn(
	browser: Browser,
	server: SignedInServer,
	board: string,
	owner: TestOwner,
	locale = 'en-US',
): Promise<{ page: Page; roles: string[] }> {
	const context = await browser.newContext({ locale })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	await signIn(page, 'Google', owner.email, { name: owner.name })
	await expect.poll(() => roles).toEqual(['owner'])
	return { page, roles }
}

/** Opens the Share dialog of `page` (English). */
export async function openShare(page: Page): Promise<void> {
	await shareButton(page).click()
	await expect(shareDialog(page)).toBeVisible()
}

/** The owners section of the Share dialog of `page`, named `name`. */
export function ownersSection(page: Page, name = 'Owners') {
	return page.getByRole('dialog').getByRole('group', { name })
}

/**
 * The names shown on the owner rows of the owners section of `page` (each row also holds its
 * Remove button, whose text is not part of the name).
 */
export function ownerRows(page: Page, name = 'Owners') {
	return ownersSection(page, name).getByRole('listitem').getByTestId('owner-name')
}

/** Types `email` in the address field of the owners section of `page` and presses Add (English). */
export async function addOwner(page: Page, email: string): Promise<void> {
	const section = ownersSection(page)
	await section.getByRole('textbox', { name: "Owner's e-mail address" }).fill(email)
	await section.getByRole('button', { name: 'Add', exact: true }).click()
}

/** Presses the Remove button named `button` in the owners section of `page`, then Confirm. */
export async function removeOwner(page: Page, button: string): Promise<void> {
	const section = ownersSection(page)
	await section.getByRole('button', { name: button, exact: true }).click()
	await expect(page.getByText('Remove this owner from the board?')).toBeVisible()
	await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click()
}

/** The owner list of `board` read from `page` through the owner route: the names, in order. */
export async function readOwners(page: Page, board: string): Promise<(string | null)[]> {
	return page.evaluate(async (b) => {
		const session = await (await fetch('/auth/session', { credentials: 'same-origin' })).json()
		const answer = await fetch(`/board/${encodeURIComponent(b)}/owners`, {
			credentials: 'same-origin',
			headers: { 'X-CSRF-Token': session.csrf },
		})
		const body = await answer.json()
		return (body.owners as { name: string | null }[]).map((o) => o.name)
	}, board)
}
