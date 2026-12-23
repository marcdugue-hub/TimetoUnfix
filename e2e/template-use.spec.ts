import { randomBytes } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	boardPage,
	confirmAtProvider,
	type Fake,
	type SignedInServer,
	signInWith,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import {
	boardTitled,
	callServer,
	documentsPage,
	onDocuments,
	section,
	titles,
} from './helpers/documents'
import { readDocument, readShapes } from './helpers/editor'
import { buildTtufxV2, manifestOf, sha256 } from './helpers/files'
import { base, postIt } from './helpers/fixtures'
import { frame } from './helpers/frames'
import { make, redo, undo } from './helpers/gestures'
import { pictureState, pngChunk, pngOf } from './helpers/images'
import { joinAs, linkAddress, makeLink, openLink } from './helpers/links'
import type { TestOwner } from './helpers/owners'
import { currentPage, pageAt, pageNames, pageShapes, switchPage } from './helpers/pages'
import { uniqueBoard } from './helpers/participants'
import { chooseLanguage } from './helpers/properties'
import {
	boardFromFile,
	listTemplates,
	openOwnBoard,
	openTemplate,
	templateBytes,
	templateFile,
	templateFromFile,
	templateTitled,
	templateTitles,
} from './helpers/templates'

/**
 * `insert-page-template`: using the page templates of an online server (spec `page-template-use`,
 * and the scenarios of `documents-page` and `undo-redo` it adds). The fake provider and a signed-in
 * server of their own for each worker, whose `templates_dir` is a temporary folder holding the
 * catalogue template `team-start`; every owner in a browser of its own, so that each test sees only
 * its own personal templates.
 */

/** Whitelisted owners, one per test. */
const OWNERS: readonly string[] = Array.from(
	{ length: 40 },
	(_, i) => `use-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

/** The catalogue template `team-start`: "Team start", one page "Teams" holding a Base and a Post-it. */
const TEAM_START = templateFile(
	'Team start',
	[base('base-1', 100, 100), postIt('postIt-2', 700, 100)],
	'Teams',
)

let fake: Fake
let server: SignedInServer

/** A folder of catalogue templates holding `files`. */
function catalogue(files: Record<string, Uint8Array>): string {
	const dir = mkdtempSync(join(tmpdir(), 'ttufx-e2e-template-use-'))
	for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir, name), bytes)
	return dir
}

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(
		fake,
		[...OWNERS],
		[`templates_dir = ${JSON.stringify(catalogue({ 'team-start.ttufx': TEAM_START }))}`],
	)
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** Signs `who` in from the sign-in screen of `page`, in the language of `locale`. */
async function signInAs(page: Page, who: TestOwner, locale: string): Promise<void> {
	const link = locale.startsWith('fr')
		? page.getByRole('link', { name: 'Se connecter avec Google' })
		: signInWith(page, 'Google')
	await link.click()
	await confirmAtProvider(page, who.email, { name: who.name })
	await page.waitForFunction(() => window.__e2e?.ready === true)
}

/** The owner `who` signed in on a new board of `on`, in a browser of its own: the page and board. */
async function ownerBoard(
	browser: Browser,
	who: TestOwner,
	title: string,
	{ on = server, locale = 'en-US' }: { on?: SignedInServer; locale?: string } = {},
): Promise<{ page: Page; board: string }> {
	const context = await browser.newContext({ locale, viewport: { width: 1280, height: 800 } })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	const board = uniqueBoard(title)
	await page.goto(boardPage(on, board))
	await signInAs(page, who, locale)
	await expect.poll(() => roles).toEqual(['owner'])
	return { page, board }
}

const fileGroup = (page: Page) => page.getByTestId('file-group')

/** The Templates button of the File group of `page`. */
function templatesButton(page: Page) {
	return fileGroup(page).getByRole('button', { name: 'Templates', exact: true })
}

test.describe('Only a signed-in owner of an online board is offered the Templates menu', () => {
	test('A guest and a reader have no Templates button', async ({ browser }) => {
		const { page: owned, board } = await ownerBoard(browser, owner(0), 'templates visitors')
		await expect(templatesButton(owned)).toHaveCount(1)
		const guestToken = await makeLink(owned, board, 'guest')
		const readerToken = await makeLink(owned, board, 'reader')
		const guest = await openLink(browser, linkAddress(server, board, 'guest', guestToken))
		await joinAs(guest.page, 'Bob')
		await expect.poll(() => guest.roles).toEqual(['guest'])
		const reader = await openLink(browser, linkAddress(server, board, 'reader', readerToken))
		await expect.poll(() => reader.roles).toEqual(['reader'])
		for (const visitor of [guest.page, reader.page]) {
			await expect(visitor.getByRole('button', { name: 'Templates', exact: true })).toHaveCount(0)
		}
		await guest.page.context().close()
		await reader.page.context().close()
		await owned.context().close()
	})

	test('A local document has no Templates button', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(fileGroup(page).getByRole('button', { name: 'Export', exact: true })).toHaveCount(
			1,
		)
		await expect(
			fileGroup(page).getByRole('button', { name: 'Templates', exact: true }),
		).toHaveCount(0)
	})

	test('The template editor has no Templates button', async ({ browser }) => {
		const { page } = await ownerBoard(browser, owner(1), 'templates editor')
		await expect(templatesButton(page)).toHaveCount(1)
		const id = await templateTitled(page, 'Crews', [postIt('postIt-1', 100, 100)])
		await openTemplate(page, server, id)
		await expect(fileGroup(page)).toBeVisible()
		await expect(page.getByRole('button', { name: 'Templates', exact: true })).toHaveCount(0)
		await page.context().close()
	})
})

/** Opens the Templates menu of `page`: the menu. */
async function openTemplatesMenu(page: Page, name = 'Templates') {
	await fileGroup(page).getByRole('button', { name, exact: true }).click()
	const menu = page.getByRole('menu')
	await expect(menu).toBeVisible()
	return menu
}

test.describe('The Templates menu lists the server and personal templates', () => {
	test('The Templates menu lists both sections', async ({ browser }) => {
		const { page } = await ownerBoard(browser, owner(2), 'templates both sections')
		await templateTitled(page, 'Crews', [postIt('postIt-1', 100, 100)])
		const menu = await openTemplatesMenu(page)
		const server = menu.getByRole('group', { name: 'Server templates' })
		const mine = menu.getByRole('group', { name: 'My templates' })
		await expect(server.getByRole('menuitem')).toHaveText(['Team start'])
		await expect(mine.getByRole('menuitem')).toHaveText(['Crews'])
		const headings = await menu.getByRole('heading').allTextContents()
		expect(headings).toEqual(['Server templates', 'My templates'])
		await page.context().close()
	})

	test('An empty section says so', async ({ browser }) => {
		const { page } = await ownerBoard(browser, owner(3), 'templates empty section')
		const menu = await openTemplatesMenu(page)
		await expect(
			menu.getByRole('group', { name: 'Server templates' }).getByRole('menuitem'),
		).toHaveText(['Team start'])
		const mine = menu.getByRole('group', { name: 'My templates' })
		await expect(mine).toContainText('No templates')
		await expect(mine.getByRole('menuitem')).toHaveCount(0)
		await page.context().close()
	})

	test('Escape closes the Templates menu', async ({ browser }) => {
		const { page } = await ownerBoard(browser, owner(4), 'templates escape')
		await openTemplatesMenu(page)
		await page.keyboard.press('Escape')
		await expect(page.getByRole('menu')).toHaveCount(0)
		await expect(templatesButton(page)).toBeFocused()
		expect(await pageNames(page)).toHaveLength(1)
		expect(await readShapes(page)).toEqual([])
		await page.context().close()
	})
})

/** A signed-in server of its own whose catalogue holds `team-start` and whose theme sets the surface. */
async function themedServer(): Promise<SignedInServer> {
	const theme = mkdtempSync(join(tmpdir(), 'ttufx-e2e-template-use-theme-'))
	writeFileSync(join(theme, 'theme.css'), ':root { --ttufx-color-surface: #102030; }')
	return startSignedIn(
		fake,
		[owner(30).email, owner(31).email],
		[
			`templates_dir = ${JSON.stringify(catalogue({ 'team-start.ttufx': TEAM_START }))}`,
			`theme_dir = ${JSON.stringify(theme)}`,
		],
	)
}

test.describe('The Templates menu speaks the language of the browser and wears the server theme', () => {
	test('The Templates menu speaks French', async ({ browser }) => {
		const { page } = await ownerBoard(browser, owner(5), 'templates french', { locale: 'fr-FR' })
		// The board speaks the language of its document, chosen in Properties (spec `i18n`).
		await chooseLanguage(page, 'fr')
		const menu = await openTemplatesMenu(page, 'Modèles')
		expect(await menu.getByRole('heading').allTextContents()).toEqual([
			'Modèles du serveur',
			'Mes modèles',
		])
		await expect(menu.getByRole('group', { name: 'Mes modèles' })).toContainText('Aucun modèle')
		await page.context().close()
	})

	test('The Templates menu wears the theme of its server', async ({ browser }) => {
		const themed = await themedServer()
		try {
			const { page } = await ownerBoard(browser, owner(30), 'templates theme', { on: themed })
			const menu = await openTemplatesMenu(page)
			await expect
				.poll(() => menu.evaluate((element) => getComputedStyle(element).backgroundColor))
				.toBe('rgb(16, 32, 48)')
			await page.context().close()
		} finally {
			await themed.stop()
		}
	})
})

/** The file of a board of one page "Today" holding a Post-it. */
const TODAY = buildTtufxV2(
	[{ id: 'page-today', name: 'Today', shapes: [postIt('note', 100, 400)] }],
	{
		nextId: 10,
	},
)

/** `who` signed in on a new board of its own made of `TODAY`: the page and the board. */
async function onToday(
	browser: Browser,
	who: TestOwner,
	on: SignedInServer = server,
): Promise<{ page: Page; board: string }> {
	const page = await onDocuments(browser, on, who)
	const board = await boardFromFile(page, TODAY)
	await openOwnBoard(page, on, board)
	return { page, board }
}

/** Chooses the entry `name` of the Templates menu of `page`. */
async function chooseTemplate(page: Page, name: string): Promise<void> {
	const menu = await openTemplatesMenu(page)
	await menu.getByRole('menuitem', { name, exact: true }).click()
	await expect(page.getByRole('menu')).toHaveCount(0)
}

/** The version the catalogue of `page`'s server gives. */
async function catalogueVersion(page: Page): Promise<string> {
	const answer = await callServer(page, 'GET', '/catalogue')
	expect(answer.status).toBe(200)
	return (answer.json as { version: string }).version
}

/** The kinds and places of the shapes of the page `id` of `page`, in paint order. */
async function placed(page: Page, id: string): Promise<[string, number, number][]> {
	return (await pageShapes(page, id)).map((s) => [s.kind, s.x, s.y])
}

test.describe('Choosing a template appends it as a new page', () => {
	test('A server template is appended as the current page', async ({ browser }) => {
		const { page: a, board } = await onToday(browser, owner(6))
		const b = owner(7)
		expect((await callServer(a, 'POST', `/board/${board}/owners`, { email: b.email })).status).toBe(
			200,
		)
		const other = await onDocuments(browser, server, b)
		await openOwnBoard(other, server, board)
		const before = await catalogueVersion(a)

		await chooseTemplate(a, 'Team start')

		await expect.poll(() => pageNames(a)).toEqual(['Today', 'Teams'])
		const teams = await pageAt(a, 1)
		expect(await currentPage(a)).toBe(teams)
		expect(await placed(a, teams)).toEqual([
			['base', 100, 100],
			['postIt', 700, 100],
		])
		expect(await placed(a, 'page-today')).toEqual([['postIt', 100, 400]])
		await expect(a.locator('[data-shape-id]')).toHaveCount(2)
		await expect.poll(() => pageNames(other)).toEqual(['Today', 'Teams'])
		expect(await currentPage(other)).toBe('page-today')
		expect(await catalogueVersion(a)).toBe(before)
		await a.context().close()
		await other.context().close()
	})

	test('A personal template is appended with its image', async ({ browser }) => {
		const { page } = await onToday(browser, owner(8))
		const picture = new Uint8Array(pngOf(20, 10))
		const asset = sha256(picture)
		const crews = buildTtufxV2(
			[
				{
					id: 'page-crews',
					name: 'Crews',
					shapes: [
						postIt('postIt-1', 100, 100),
						{ id: 'image-2', kind: 'image', x: 400, y: 100, w: 200, h: 100, asset },
					],
				},
			],
			{ nextId: 10, assets: [{ id: asset, mime: 'image/png', size: picture.length }] },
			{
				manifest: manifestOf({ formatVersion: 2, title: 'Crews' }),
				assets: { [`${asset}.png`]: picture },
			},
		)
		const id = await templateFromFile(page, crews)
		const bytes = sha256(await templateBytes(page, id))

		await chooseTemplate(page, 'Crews')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Crews'])
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)

		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Crews'])
		const second = await pageAt(page, 1)
		const shapes = await pageShapes(page, second)
		expect(shapes.map((s) => s.kind)).toEqual(['postIt', 'image'])
		expect(shapes[1]?.asset).toBe(asset)
		await switchPage(page, second)
		await expect.poll(() => pictureState(page, shapes[1]?.id ?? '')).toBe('loaded')
		expect(sha256(await templateBytes(page, id))).toBe(bytes)
		await page.context().close()
	})
})

test.describe('Inserting a template page is one undo step', () => {
	test('Undo removes the inserted page and redo brings it back', async ({ browser }) => {
		const { page } = await onToday(browser, owner(9))
		await chooseTemplate(page, 'Team start')
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Teams'])
		const teams = await pageAt(page, 1)
		const ids = (await pageShapes(page, teams)).map((s) => s.id)

		await undo(page)
		await expect.poll(() => pageNames(page)).toEqual(['Today'])
		expect(await currentPage(page)).toBe('page-today')

		await redo(page)
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Teams'])
		expect(await currentPage(page)).toBe(teams)
		expect((await pageShapes(page, teams)).map((s) => s.id)).toEqual(ids)
		expect(await placed(page, teams)).toEqual([
			['base', 100, 100],
			['postIt', 700, 100],
		])

		await undo(page)
		await expect.poll(() => pageNames(page)).toEqual(['Today'])
		await page.context().close()
	})
})

/** A PNG of 26 by 26 pixels of noise: about 2 000 bytes, which deflate cannot shrink. */
function noisyPng(): Uint8Array {
	const w = 26
	const header = Buffer.alloc(13)
	header.writeUInt32BE(w, 0)
	header.writeUInt32BE(w, 4)
	header.set([8, 2, 0, 0, 0], 8)
	const rows = Array.from({ length: w }, () => Buffer.concat([Buffer.alloc(1), randomBytes(w * 3)]))
	return new Uint8Array(
		Buffer.concat([
			Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
			pngChunk('IHDR', header),
			pngChunk('IDAT', deflateSync(Buffer.concat(rows))),
			pngChunk('IEND', Buffer.alloc(0)),
		]),
	)
}

test.describe('A refused insertion changes nothing and is explained', () => {
	test('A template beyond the image quota is not inserted', async ({ browser }) => {
		const picture = noisyPng()
		expect(picture.length).toBeGreaterThan(1000)
		const asset = sha256(picture)
		const pictured = buildTtufxV2(
			[
				{
					id: 'page-pictured',
					name: 'Pictured',
					shapes: [{ id: 'image-1', kind: 'image', x: 100, y: 100, w: 200, h: 200, asset }],
				},
			],
			{ nextId: 10, assets: [{ id: asset, mime: 'image/png', size: picture.length }] },
			{
				manifest: manifestOf({ formatVersion: 2, title: 'Pictured' }),
				assets: { [`${asset}.png`]: picture },
			},
		)
		// A is the first owner of the whitelist, so the admin, whose quota is `admin_quota_bytes`.
		const small = await startSignedIn(
			fake,
			[owner(32).email],
			[
				`templates_dir = ${JSON.stringify(catalogue({ 'pictured.ttufx': pictured }))}`,
				'admin_quota_bytes = 1000',
			],
		)
		try {
			const { page } = await onToday(browser, owner(32), small)
			// One undoable change before the refusal: a single undo must revert it, which it can only
			// do when the refused insertion recorded no step of its own.
			await make(page, 'postIt', { x: 600, y: 300 })
			expect(await placed(page, 'page-today')).toHaveLength(2)
			await chooseTemplate(page, 'Pictured')
			await expect(page.getByTestId('file-alert')).toHaveText(
				'The template could not be inserted: your storage quota is full.',
			)
			expect(await pageNames(page)).toEqual(['Today'])
			await undo(page)
			expect(await pageNames(page)).toEqual(['Today'])
			expect(await placed(page, 'page-today')).toEqual([['postIt', 100, 400]])
			await page.context().close()
		} finally {
			await small.stop()
		}
	})
})

/** The button New board from template of the documents page. */
function fromTemplateButton(page: Page) {
	return section(page, 'My boards').getByRole('button', {
		name: 'New board from template',
		exact: true,
	})
}

test.describe('New board from template creates a board from a template', () => {
	test('Close leaves the documents page as it was', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(10))
		await boardTitled(page, 'Plan')
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		const dialog = page.getByRole('dialog', { name: 'New board from template' })

		await fromTemplateButton(page).click()
		await expect(dialog).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(dialog).toHaveCount(0)
		await expect(fromTemplateButton(page)).toBeFocused()

		await fromTemplateButton(page).click()
		await expect(dialog).toBeVisible()
		await dialog.getByRole('button', { name: 'Close', exact: true }).click()
		await expect(dialog).toHaveCount(0)
		await expect(fromTemplateButton(page)).toBeFocused()
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		await page.context().close()
	})
})

/** The catalogue template `team-start` with a frame "Intro" around its Post-it, the Base outside. */
const TEAM_START_FRAMED = templateFile(
	'Team start',
	[
		frame({ id: 'frame-1', x: 600, y: 0, w: 640, h: 360, name: 'Intro' }),
		{ ...postIt('postIt-2', 700, 100), parent: 'frame-1' },
		base('base-3', 100, 100),
	],
	'Teams',
)

/** A signed-in server of its own whose catalogue holds the framed `team-start`. */
async function framedServer(who: TestOwner): Promise<SignedInServer> {
	return startSignedIn(
		fake,
		[who.email],
		[`templates_dir = ${JSON.stringify(catalogue({ 'team-start.ttufx': TEAM_START_FRAMED }))}`],
	)
}

/** Chooses the entry `name` of the dialog New board from template and waits for the new board. */
async function newBoardFrom(page: Page, name: string): Promise<void> {
	await fromTemplateButton(page).click()
	const dialog = page.getByRole('dialog', { name: 'New board from template' })
	await dialog.getByRole('button', { name, exact: true }).click()
	await expect(page).toHaveURL(/\?board=[A-Za-z0-9_-]{22}$/)
	await expect(page.getByTestId('board')).toBeVisible()
	// The documents page opens the board without the test hook: open it again with the hook.
	await page.goto(`${page.url()}&e2e=1`)
	await page.waitForFunction(() => window.__e2e?.ready === true)
	// Joined as a signed-in owner: the Templates button is offered.
	await expect(templatesButton(page)).toHaveCount(1)
}

test.describe('New board from template creates a board from a template', () => {
	test('A server template makes a new board', async ({ browser }) => {
		const who = owner(11)
		const framed = await framedServer(who)
		try {
			const page = await onDocuments(browser, framed, who)
			const before = await catalogueVersion(page)
			await expect(titles(page, 'My boards')).toHaveCount(0)

			await newBoardFrom(page, 'Team start')

			expect(await pageNames(page)).toEqual(['Teams'])
			const shapes = await readShapes(page)
			expect(shapes.map((s) => [s.kind, s.x, s.y])).toEqual([
				['postIt', 700, 100],
				['base', 100, 100],
			])
			expect((await readDocument(page)).presentation ?? []).toEqual([])
			await page.goto(documentsPage(framed))
			await expect(titles(page, 'My boards')).toHaveText(['Untitled board'])
			expect(await catalogueVersion(page)).toBe(before)
			await page.context().close()
		} finally {
			await framed.stop()
		}
	})

	test('A personal template makes a new board', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(12))
		const picture = new Uint8Array(pngOf(20, 10))
		const asset = sha256(picture)
		const crews = buildTtufxV2(
			[
				{
					id: 'page-crews',
					name: 'Crews',
					shapes: [
						postIt('postIt-1', 100, 100),
						{ id: 'image-2', kind: 'image', x: 400, y: 100, w: 200, h: 100, asset },
					],
				},
			],
			{ nextId: 10, assets: [{ id: asset, mime: 'image/png', size: picture.length }] },
			{
				manifest: manifestOf({ formatVersion: 2, title: 'Crews' }),
				assets: { [`${asset}.png`]: picture },
			},
		)
		const id = await templateFromFile(page, crews)
		const bytes = sha256(await templateBytes(page, id))
		await page.reload()

		await newBoardFrom(page, 'Crews')

		expect(await pageNames(page)).toEqual(['Crews'])
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['postIt', 'image'])
		await expect.poll(() => pictureState(page, shapes[1]?.id ?? '')).toBe('loaded')
		expect(sha256(await templateBytes(page, id))).toBe(bytes)
		await page.context().close()
	})

	test('A board made from a template starts with an empty history', async ({ browser }) => {
		const who = owner(13)
		const framed = await framedServer(who)
		try {
			const page = await onDocuments(browser, framed, who)
			await newBoardFrom(page, 'Team start')
			await undo(page)
			const shapes = await readShapes(page)
			expect(shapes.map((s) => s.kind)).toEqual(['postIt', 'base'])
			await page.context().close()
		} finally {
			await framed.stop()
		}
	})
})

/** Presses Copy to my templates on the row `name` of the dialog New board from template. */
async function copyToMine(page: Page, name: string) {
	await fromTemplateButton(page).click()
	const dialog = page.getByRole('dialog', { name: 'New board from template' })
	await dialog
		.getByRole('listitem')
		.filter({ has: page.getByRole('button', { name, exact: true }) })
		.getByRole('button', { name: 'Copy to my templates', exact: true })
		.click()
	return dialog
}

test.describe("A server template is copied to the owner's templates", () => {
	test('A server template is copied to my templates', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(14))
		const before = await catalogueVersion(page)
		await expect(templateTitles(page)).toHaveCount(0)

		const dialog = await copyToMine(page, 'Team start')
		await expect(dialog).toContainText('“Team start” was copied to your templates.')
		await dialog.getByRole('button', { name: 'Close', exact: true }).click()

		await expect(templateTitles(page)).toHaveText(['Team start'])
		const [copied] = await listTemplates(page)
		await openTemplate(page, server, copied?.id ?? '')
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['base', 'postIt'])
		expect(await catalogueVersion(page)).toBe(before)
		await page.context().close()
	})

	test('A copy beyond the template cap is explained', async ({ browser }) => {
		const who = owner(15)
		const capped = await startSignedIn(
			fake,
			[who.email],
			[
				`templates_dir = ${JSON.stringify(catalogue({ 'team-start.ttufx': TEAM_START }))}`,
				'max_personal_templates = 1',
			],
		)
		try {
			const page = await onDocuments(browser, capped, who)
			await templateTitled(page, 'Crews')
			await page.reload()
			await expect(templateTitles(page)).toHaveText(['Crews'])

			const dialog = await copyToMine(page, 'Team start')

			await expect(dialog).toContainText(
				'The template could not be copied: you have reached the number of templates this server allows.',
			)
			await dialog.getByRole('button', { name: 'Close', exact: true }).click()
			await expect(templateTitles(page)).toHaveText(['Crews'])
			await page.context().close()
		} finally {
			await capped.stop()
		}
	})
})

test.describe('The New board from template dialog speaks the language of the browser and wears the theme', () => {
	test('The dialog speaks French', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(16), 'fr-FR')
		await page
			.getByRole('button', { name: 'Nouveau tableau depuis un modèle', exact: true })
			.click()
		const dialog = page.getByRole('dialog', { name: 'Nouveau tableau depuis un modèle' })
		await expect(dialog.getByRole('heading', { level: 2 })).toHaveText(
			'Nouveau tableau depuis un modèle',
		)
		await expect(dialog.getByRole('heading', { level: 3 })).toHaveText([
			'Modèles du serveur',
			'Mes modèles',
		])
		await expect(dialog.getByRole('region', { name: 'Mes modèles' })).toContainText('Aucun modèle')
		await expect(
			dialog
				.getByRole('region', { name: 'Modèles du serveur' })
				.getByRole('button', { name: 'Copier dans mes modèles', exact: true }),
		).toHaveCount(1)
		await expect(dialog.getByRole('button', { name: 'Fermer', exact: true })).toHaveCount(1)
		await page.context().close()
	})

	test('The dialog wears the theme of its server', async ({ browser }) => {
		const themed = await themedServer()
		try {
			const page = await onDocuments(browser, themed, owner(31))
			await fromTemplateButton(page).click()
			const dialog = page.getByRole('dialog', { name: 'New board from template' })
			await expect
				.poll(() => dialog.evaluate((element) => getComputedStyle(element).backgroundColor))
				.toBe('rgb(16, 32, 48)')
			await page.context().close()
		} finally {
			await themed.stop()
		}
	})
})
