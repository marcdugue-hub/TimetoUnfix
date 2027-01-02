import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { toScreen } from './helpers'
import { boardPage, type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { boardTitled, onDocuments, rowAction } from './helpers/documents'
import { buildTtufxV2, sha256 } from './helpers/files'
import { joinAs, linkAddress, makeLink, OWNER, openLink, ownerOn } from './helpers/links'
import { openPageList, pageActionsMenu, pageListMenu } from './helpers/pages'
import { uniqueBoard } from './helpers/participants'
import { chooseLanguage } from './helpers/properties'

/**
 * The catalogue of page templates of a server (change `server-template-catalogue`, spec
 * `page-templates`): a signed-in server of its own whose `templates_dir` is a temporary folder
 * holding one one-page template built here; the catalogue is read from the page with `fetch` and
 * the CSRF token of `/auth/session`, as the consumption change will.
 */
let fake: Fake
let server: SignedInServer

/** The one-page template `team-start.ttufx` of the folder. */
const TEMPLATE = buildTtufxV2(
	[
		{
			id: 'page-1',
			name: 'Teams',
			shapes: [{ id: 'P', kind: 'postIt', x: 100, y: 100, w: 120, h: 120 }],
		},
	],
	{ nextId: 1 },
)

test.beforeAll(async () => {
	fake = await startFake()
	const templates = mkdtempSync(join(tmpdir(), 'ttufx-e2e-templates-'))
	writeFileSync(join(templates, 'team-start.ttufx'), TEMPLATE)
	server = await startSignedIn(fake, [OWNER], [`templates_dir = ${JSON.stringify(templates)}`])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

interface Read {
	status: number
	body: string
}

/** `GET path` from `page`, with the CSRF token of its session when it has one. */
async function read(page: Page, path: string): Promise<Read> {
	return page.evaluate(async (p) => {
		const session = await fetch('/auth/session', { credentials: 'same-origin' })
		const csrf = session.ok ? String((await session.json()).csrf ?? '') : ''
		const headers: Record<string, string> = csrf ? { 'X-CSRF-Token': csrf } : {}
		const answer = await fetch(p, { credentials: 'same-origin', headers })
		const bytes = new Uint8Array(await answer.arrayBuffer())
		return {
			status: answer.status,
			body: Array.from(bytes, (b) => String.fromCharCode(b)).join(''),
		}
	}, path)
}

const bytesOf = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0))

test.describe('Only signed-in owners read the catalogue', () => {
	test("A signed-in owner's page reads the catalogue", async ({ browser }) => {
		const { page } = await ownerOn(browser, server, uniqueBoard('catalogue owner'))
		const listing = await read(page, '/catalogue')
		expect(listing.status).toBe(200)
		expect(JSON.parse(listing.body).templates).toEqual([
			{
				id: 'team-start',
				title: null,
				page: 'Teams',
				elements: 1,
				images: 0,
				sha256: sha256(TEMPLATE),
			},
		])
		const file = await read(page, '/catalogue/team-start')
		expect(file.status).toBe(200)
		expect(sha256(bytesOf(file.body))).toBe(sha256(TEMPLATE))
		await page.context().close()
	})

	test('A guest or a reader page cannot read the catalogue', async ({ browser }) => {
		const board = uniqueBoard('catalogue visitors')
		const { page: owner } = await ownerOn(browser, server, board)
		const guestToken = await makeLink(owner, board, 'guest')
		const readerToken = await makeLink(owner, board, 'reader')

		const guest = await openLink(browser, linkAddress(server, board, 'guest', guestToken))
		await joinAs(guest.page, 'Ada')
		await expect.poll(() => guest.roles).toEqual(['guest'])
		const reader = await openLink(browser, linkAddress(server, board, 'reader', readerToken))
		await expect.poll(() => reader.roles).toEqual(['reader'])

		for (const visitor of [guest.page, reader.page]) {
			for (const path of ['/catalogue', '/catalogue/team-start']) {
				const answer = await read(visitor, path)
				expect(answer.status, path).toBe(403)
				expect(answer.body, path).not.toContain('team-start')
			}
		}
		await guest.page.context().close()
		await reader.page.context().close()
		await owner.context().close()
	})
})

/** A label that would name a publishing action, in English or in French. */
const PUBLISHING = /publish|publier|publication|catalog/i

/** The names of the actions inside `scope`: each button or menu item's text, label and title. */
async function actionNames(scope: import('@playwright/test').Locator): Promise<string[]> {
	return scope
		.locator('button, [role="menuitem"], [role="menuitemradio"], a')
		.evaluateAll((els) =>
			els.map((el) =>
				[el.textContent, el.getAttribute('aria-label'), el.getAttribute('title')]
					.filter((part) => part && part.trim().length > 0)
					.join(' / '),
			),
		)
}

/** Every action of the owner's interface in `locale`, by place, with a word each place must hold. */
async function ownerActions(
	browser: import('@playwright/test').Browser,
	locale: string,
	words: { rowAction: string; pageAction: string; boardMenu: string },
): Promise<Record<string, string[]>> {
	const page = await onDocuments(browser, server, { email: OWNER, name: 'Ada' }, locale)
	const name = await boardTitled(page, 'Plan')
	await page.reload()
	const rows = page.getByTestId('documents-list')
	// The actions of a board row are the items of its More menu: open it before reading the names.
	await expect(
		await rowAction(page, rows.getByRole('listitem').first(), words.rowAction),
	).toBeVisible()
	const found: Record<string, string[]> = { documents: await actionNames(rows) }

	await page.goto(boardPage(server, name))
	await page.waitForFunction(() => window.__e2e?.ready === true)
	// The board speaks the language of its document, chosen in its properties, never the browser's.
	if (locale.startsWith('fr')) await chooseLanguage(page, 'fr')
	const fileGroup = page.getByTestId('file-group')
	await expect(fileGroup).toBeVisible()
	found.fileGroup = await actionNames(fileGroup)

	await openPageList(page)
	await pageListMenu(page).getByTestId('page-actions').first().click()
	await expect(pageActionsMenu(page).getByText(words.pageAction, { exact: true })).toBeVisible()
	found.pageMenu = await actionNames(pageActionsMenu(page))
	await page.keyboard.press('Escape')
	await page.keyboard.press('Escape')

	const empty = await toScreen(page, { x: 900, y: 600 })
	await page.mouse.click(empty.x, empty.y, { button: 'right' })
	const menu = page.getByTestId('context-menu')
	await expect(menu.getByText(words.boardMenu, { exact: true })).toBeVisible()
	found.boardMenu = await actionNames(menu)
	await page.context().close()
	return found
}

/** The actions of `found` whose name reads as publishing. */
function publishing(found: Record<string, string[]>): string[] {
	return Object.entries(found).flatMap(([place, names]) =>
		names.filter((n) => PUBLISHING.test(n)).map((n) => `${place}: ${n}`),
	)
}

test.describe('Nothing publishes to the catalogue', () => {
	test('The owner interface has no publishing action', async ({ browser }) => {
		const english = await ownerActions(browser, 'en-US', {
			rowAction: 'Rename',
			pageAction: 'Rename',
			boardMenu: 'Select all',
		})
		for (const names of Object.values(english)) expect(names.length).toBeGreaterThan(0)
		expect(publishing(english)).toEqual([])
		const french = await ownerActions(browser, 'fr-FR', {
			rowAction: 'Renommer',
			pageAction: 'Renommer',
			boardMenu: 'Tout sélectionner',
		})
		for (const names of Object.values(french)) expect(names.length).toBeGreaterThan(0)
		expect(publishing(french)).toEqual([])
	})
})
