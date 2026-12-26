import { type Browser, expect, type Locator, type Page } from '@playwright/test'
import { confirmAtProvider, type SignedInServer, signInWith } from './auth'
import type { TestOwner } from './owners'

/**
 * The documents page (change `documents-page`, design D12): an owner signed in on the documents
 * page of a server in a browser of its own, the sections of the page, and the server's routes
 * called with the owner's session from the page.
 */

/** The address of the documents page of `server`. */
export function documentsPage(server: SignedInServer): string {
	return `${server.origin}/documents`
}

/** `owner` signed in on the documents page of `server` in a browser of its own. */
export async function onDocuments(
	browser: Browser,
	server: SignedInServer,
	owner: TestOwner,
	locale = 'en-US',
	givenName?: string,
): Promise<Page> {
	const context = await browser.newContext({ locale })
	const page = await context.newPage()
	await page.goto(documentsPage(server))
	// The sign-in screen speaks the browser's language.
	const link = locale.startsWith('fr')
		? page.getByRole('link', { name: 'Se connecter avec Google' })
		: signInWith(page, 'Google')
	await link.click()
	// The given name names the default folder (change `board-folders`); left out, no claim.
	await confirmAtProvider(page, owner.email, { name: owner.name, givenName })
	await expect(page.getByTestId('documents-list')).toBeVisible()
	return page
}

/** The section of the documents page named `name` (a region). */
export function section(page: Page, name: string) {
	return page.getByRole('region', { name })
}

/** The titles of the boards of the section `name`, in order. */
export function titles(page: Page, name: string) {
	return section(page, name).getByTestId('board-title')
}

/** The row of the board titled `title` in the section `name`. */
export function row(page: Page, name: string, title: string) {
	return section(page, name)
		.getByRole('listitem')
		.filter({ has: page.getByTestId('board-title').getByText(title, { exact: true }) })
}

/**
 * Opens the More menu of the board row `line` (change `documents-row-more-menu`) and returns the
 * menu item named `name`: "presses X on a board" is `(await rowAction(page, line, 'X')).click()`.
 */
export async function rowAction(page: Page, line: Locator, name: string): Promise<Locator> {
	await line.getByRole('button', { name: /^(More actions for|Plus d'actions pour) / }).click()
	return page.getByRole('menuitem', { name, exact: true })
}

/** A call of the server from `page` with the owner's session and CSRF token. */
export async function callServer(
	page: Page,
	method: string,
	path: string,
	body?: unknown,
): Promise<{ status: number; json: unknown }> {
	return page.evaluate(
		async ({ method, path, body }) => {
			const session = await (await fetch('/auth/session', { cache: 'no-store' })).json()
			const answer = await fetch(path, {
				method,
				credentials: 'same-origin',
				headers: { 'X-CSRF-Token': session.csrf, 'Content-Type': 'application/json' },
				body: body === undefined ? undefined : JSON.stringify(body),
			})
			const text = await answer.text()
			return { status: answer.status, json: text ? JSON.parse(text) : null }
		},
		{ method, path, body },
	)
}

/** Creates a board of the owner of `page` titled `title` through the server: its name. */
export async function boardTitled(page: Page, title: string): Promise<string> {
	const created = await callServer(page, 'POST', '/documents')
	expect(created.status).toBe(200)
	const name = (created.json as { name: string }).name
	expect((await callServer(page, 'PUT', `/board/${name}/title`, { title })).status).toBe(200)
	return name
}
