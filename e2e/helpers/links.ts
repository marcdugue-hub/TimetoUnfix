import { type Browser, expect, type Page } from '@playwright/test'
import { boardPage, type SignedInServer, signIn, welcomeRoles } from './auth'
import { pageIds } from './pages'

/**
 * The guest and reader links of a board (change `guest-links`, design D10): a signed-in owner on
 * its board, a link made through the owner page's own calls of the link routes (its session and
 * CSRF token), and visitors that open the link in fresh browsers.
 */

/** The owner of the tests: the first address of the whitelist. */
export const OWNER = 'ada@example.test'

/**
 * A signed-in owner on its board `board`, in a browser of its own: the page, the roles of its
 * welcomes and every text frame it receives.
 */
export async function ownerOn(
	browser: Browser,
	server: SignedInServer,
	board: string,
	locale = 'en-US',
): Promise<{ page: Page; roles: string[]; frames: string[] }> {
	const context = await browser.newContext({ locale })
	await recordCopies(context)
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	const frames: string[] = []
	page.on('websocket', (socket) =>
		socket.on('framereceived', (frame) => {
			frames.push(String(frame.payload))
		}),
	)
	await page.goto(boardPage(server, board))
	await signIn(page, 'Google', OWNER)
	await expect.poll(() => roles).toEqual(['owner'])
	return { page, roles, frames }
}

/**
 * Makes (or sets) the link `kind` of `board` from the owner page `owner`, sharing the page ids
 * `pages` (every page of the document by default): its token.
 */
export async function makeLink(
	owner: Page,
	board: string,
	kind: 'guest' | 'reader',
	pages?: string[],
): Promise<string> {
	const shared = pages ?? (await pageIds(owner))
	return owner.evaluate(
		async ([b, k, p]) => {
			const session = await (await fetch('/auth/session', { credentials: 'same-origin' })).json()
			const answer = await fetch(`/board/${encodeURIComponent(b)}/links/${k}`, {
				method: 'PUT',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf },
				body: JSON.stringify({ pages: p }),
			})
			if (!answer.ok) throw new Error(`the link was not set: ${answer.status}`)
			return (await answer.json()).token as string
		},
		[board, kind, shared] as const,
	)
}

/** The links of `board`, read from the owner page `owner` through the link routes. */
export async function readLinks(
	owner: Page,
	board: string,
): Promise<{
	guest: { token: string; pages: string[] } | null
	reader: { token: string; pages: string[] } | null
}> {
	return owner.evaluate(async (b) => {
		const session = await (await fetch('/auth/session', { credentials: 'same-origin' })).json()
		const answer = await fetch(`/board/${encodeURIComponent(b)}/links`, {
			credentials: 'same-origin',
			headers: { 'X-CSRF-Token': session.csrf },
		})
		return answer.json()
	}, board)
}

/** The address of the link `kind` of `board` with `token`, with the test hook. */
export function linkAddress(
	server: SignedInServer,
	board: string,
	kind: 'guest' | 'reader',
	token: string,
): string {
	return `${boardPage(server, board)}&${kind}=${token}`
}

/** A visitor of a fresh browser (no cookie) that opens `address`: the page and its roles. */
export async function openLink(
	browser: Browser,
	address: string,
	locale = 'en-US',
): Promise<{ page: Page; roles: string[]; sockets: () => number }> {
	const context = await browser.newContext({ locale })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	let opened = 0
	page.on('websocket', () => {
		opened += 1
	})
	await page.goto(address)
	return { page, roles, sockets: () => opened }
}

/** The name field of the name screen, in English. */
export function nameField(page: Page) {
	return page.getByRole('textbox', { name: 'Your name' })
}

/** Types `name` in the name screen of `page` and presses Join (English). */
export async function joinAs(page: Page, name: string): Promise<void> {
	await nameField(page).fill(name)
	await page.getByRole('button', { name: 'Join', exact: true }).click()
}

declare global {
	interface Window {
		__copies?: string[]
	}
}

/**
 * Records every text the pages of `context` write with `navigator.clipboard.writeText`, the
 * write itself still made (the context may write the clipboard).
 */
export async function recordCopies(
	context: import('@playwright/test').BrowserContext,
): Promise<void> {
	await context.grantPermissions(['clipboard-read', 'clipboard-write'])
	await context.addInitScript(() => {
		window.__copies = []
		const clipboard = navigator.clipboard
		if (!clipboard) return
		const write = clipboard.writeText.bind(clipboard)
		clipboard.writeText = async (text: string) => {
			window.__copies?.push(text)
			return write(text)
		}
	})
}

/** The last text the page wrote on the clipboard, or null. */
export async function lastCopy(page: Page): Promise<string | null> {
	return page.evaluate(() => window.__copies?.at(-1) ?? null)
}

/** The Share button of the top bar (English). */
export function shareButton(page: Page) {
	return page.getByRole('button', { name: 'Share', exact: true })
}

/** The Share dialog (English). */
export function shareDialog(page: Page) {
	return page.getByRole('dialog', { name: 'Share' })
}
