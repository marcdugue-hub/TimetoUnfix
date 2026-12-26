import { readFile } from 'node:fs/promises'
import { connect, type Socket } from 'node:net'
import { type Browser, expect, type Page, test } from '@playwright/test'
import { unzipSync } from 'fflate'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import {
	boardTitled,
	documentsPage,
	onDocuments,
	row,
	rowAction,
	section,
	titles,
} from './helpers/documents'
import { seed } from './helpers/editor'
import { exportDialog, exportShortcut } from './helpers/export'
import {
	buildTtufxV2,
	manifestOf,
	openFile,
	readTtufx,
	type SavedFile,
	saveFile,
	sha256,
} from './helpers/files'
import { postIt } from './helpers/fixtures'
import { make, pressEscape, redo, undo } from './helpers/gestures'
import { images, importImages, pictureOf, png200x100 } from './helpers/images'
import { joinAs, linkAddress, makeLink, openLink, ownerOn } from './helpers/links'
import type { TestOwner } from './helpers/owners'
import { ADA } from './helpers/owners'
import { uniqueBoard } from './helpers/participants'
import { openProperties, propertiesApply, propertiesTitle } from './helpers/properties'

/**
 * `online-import-export`: a `.ttufx` file becomes an online board of its owner, and an online
 * board goes back to a file (specs `documents-page`, `document-file`, `export`, `i18n`). The fake
 * provider and a server of their own for each worker, the page served by it.
 */

/** Whitelisted owners, one per test, so that each test sees only its own boards. */
const OWNERS: readonly string[] = Array.from(
	{ length: 30 },
	(_, i) => `import-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA.email, ...OWNERS])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/**
 * A `.ttufx` saved by a local page of the server (no board), as the desktop app saves it: titled
 * `title`, a locked Post-it on the first of two pages, and a PNG taken in when `image` is set.
 */
async function savedLocally(
	browser: Browser,
	title: string,
	{ image = false }: { image?: boolean } = {},
): Promise<SavedFile> {
	const context = await browser.newContext({ locale: 'en-US' })
	const page = await context.newPage()
	await page.goto(`${server.origin}/?e2e=1`)
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await seed(page, { shapes: [{ ...postIt('P', 100, 100), locked: true }] })
	await page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		const first = hook.pages().current
		hook.createPage('Page 2')
		hook.switchPage(first)
	})
	if (image) {
		await importImages(page, [png200x100()])
		await expect.poll(async () => (await images(page)).length).toBe(1)
	}
	await openProperties(page)
	await propertiesTitle(page).fill(title)
	await propertiesApply(page).click()
	const saved = await saveFile(page)
	await context.close()
	return saved
}

/** Chooses `bytes` named `name` through the Import a board button of the documents page. */
async function chooseImport(page: Page, bytes: Uint8Array, name: string): Promise<void> {
	const chooser = page.waitForEvent('filechooser')
	await page.getByRole('button', { name: 'Import a board' }).click()
	await (await chooser).setFiles({
		name,
		mimeType: 'application/octet-stream',
		buffer: Buffer.from(bytes),
	})
}

test.describe('An owner imports a .ttufx file as a new board', () => {
	test('Import a board lists the imported board', async ({ browser }) => {
		const file = await savedLocally(browser, 'Plan')
		expect(readTtufx(file.bytes).manifest.title).toBe('Plan')
		const page = await onDocuments(browser, server, owner(0))
		await expect(titles(page, 'My boards')).toHaveCount(0)
		await chooseImport(page, file.bytes, file.name)
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		const href = await section(page, 'My boards')
			.getByRole('link', { name: 'Plan' })
			.getAttribute('href')
		const name = new URLSearchParams((href ?? '').split('?')[1] ?? '').get('board') ?? ''
		expect(name).toMatch(/^[A-Za-z0-9_-]{22}$/)
		const roles = welcomeRoles(page)
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect.poll(() => roles).toEqual(['owner'])
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		const shapes = await page.evaluate(() => window.__e2e?.readDocument().shapes ?? [])
		expect(shapes.map((s) => [s.kind, s.locked])).toEqual([['postIt', true]])
		await page.goto(documentsPage(server))
		await page.context().close()
	})
})

/** The requests of `page` to the import route, counted. */
function watchImports(page: Page): string[] {
	const seen: string[] = []
	page.on('request', (request) => {
		if (new URL(request.url()).pathname === '/documents/import') seen.push(request.url())
	})
	return seen
}

test.describe('An owner imports a .ttufx file as a new board', () => {
	test('A refused file is explained and not sent', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(1))
		await boardTitled(page, 'Kept')
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveText(['Kept'])
		const imports = watchImports(page)
		await chooseImport(page, new TextEncoder().encode('just some notes'), 'notes.ttufx')
		await expect(
			page.getByText('notes.ttufx could not be imported: it is not a valid TimeToUnfix file.'),
		).toBeVisible()
		expect(imports).toEqual([])
		await expect(titles(page, 'My boards')).toHaveText(['Kept'])
		await page.context().close()
	})
})

/** Imports `file` on the documents page of `page` and waits until "My boards" lists `title`. */
async function imported(page: Page, file: SavedFile, title: string): Promise<void> {
	await chooseImport(page, file.bytes, file.name)
	await expect(section(page, 'My boards').getByRole('link', { name: title })).toBeVisible()
}

/** Presses Download on the board titled `title` of "My boards" and captures the file. */
async function download(page: Page, title: string): Promise<SavedFile> {
	const downloaded = page.waitForEvent('download')
	await (await rowAction(page, row(page, 'My boards', title), 'Download')).click()
	const d = await downloaded
	return { name: d.suggestedFilename(), bytes: new Uint8Array(await readFile(await d.path())) }
}

test.describe('An owner downloads a board as a .ttufx file from the documents page', () => {
	test('Download saves the board as a file', async ({ browser }) => {
		const file = await savedLocally(browser, 'Plan', { image: true })
		const page = await onDocuments(browser, server, owner(2))
		await imported(page, file, 'Plan')
		const saved = await download(page, 'Plan')
		expect(saved.name).toBe('Plan.ttufx')
		const content = readTtufx(saved.bytes)
		const shapes = content.document.shapes
		expect(shapes.filter((s) => s.kind === 'postIt').map((s) => s.locked)).toEqual([true])
		const ids = shapes.filter((s) => s.kind === 'image').map((s) => s.asset)
		expect(ids).toHaveLength(1)
		expect(Object.keys(content.assets).map((name) => name.split('.')[0])).toEqual(ids)
		await page.context().close()
	})
})

/** A signed-in owner on a new board holding one Post-it: the page, the board and the Post-it. */
async function boardWithPostIt(browser: Browser, title: string) {
	const board = uniqueBoard(title)
	const { page } = await ownerOn(browser, server, board)
	const id = await make(page, 'postIt', { x: 400, y: 300 })
	await pressEscape(page)
	return { owner: page, board, id }
}

/** The ids of the shapes `page` draws, or `null` before its board is drawn. */
async function shownIds(page: Page): Promise<string[] | null> {
	try {
		return (
			(await page.evaluate(() => window.__e2e?.readDocument().shapes ?? null))?.map((s) => s.id) ??
			null
		)
	} catch {
		return null
	}
}

/**
 * Presses the Save shortcut on `page` and answers whether the page kept the browser from its own
 * dialog (the key's default prevented), after a pause for a download that would have started.
 */
async function pressSave(page: Page, downloads: string[]): Promise<boolean> {
	await page.evaluate(() => {
		window.addEventListener('keydown', (e) => {
			if (e.key.toLowerCase() === 's') {
				;(window as unknown as { __savePrevented?: boolean }).__savePrevented = e.defaultPrevented
			}
		})
	})
	const mac = await page.evaluate(() => navigator.platform.startsWith('Mac'))
	await page.keyboard.press(`${mac ? 'Meta' : 'Control'}+s`)
	// Time for a download the shortcut would have started.
	await page.waitForTimeout(500)
	expect(downloads).toEqual([])
	return page.evaluate(
		() => (window as unknown as { __savePrevented?: boolean }).__savePrevented === true,
	)
}

/** The names of the files `page` downloads from now on. */
function watchDownloads(page: Page): string[] {
	const seen: string[] = []
	page.on('download', (d) => seen.push(d.suggestedFilename()))
	return seen
}

test.describe('Saving an online board is reserved to its owners', () => {
	for (const kind of ['guest', 'reader'] as const) {
		test(`A ${kind} of a link cannot save the board`, async ({ browser }) => {
			const { owner, board, id } = await boardWithPostIt(browser, `${kind} save`)
			const token = await makeLink(owner, board, kind)
			const { page } = await openLink(browser, linkAddress(server, board, kind, token))
			if (kind === 'guest') await joinAs(page, 'Ada')
			await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
			const downloads = watchDownloads(page)
			await expect(page.getByTestId('save-button')).toBeDisabled()
			await expect(page.getByTestId('save-as-button')).toBeDisabled()
			expect(await pressSave(page, downloads)).toBe(true)
			await page.context().close()
			await owner.context().close()
		})
	}
})

test.describe('A participant who joined by a link never saves the board as a file', () => {
	test('A guest of a link gets neither an export nor a file', async ({ browser }) => {
		const { owner, board, id } = await boardWithPostIt(browser, 'guest file')
		const token = await makeLink(owner, board, 'guest')
		const { page } = await openLink(browser, linkAddress(server, board, 'guest', token))
		await joinAs(page, 'Ada')
		await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
		const downloads = watchDownloads(page)
		await exportShortcut(page)
		// Time for a dialog the shortcut would have opened.
		await page.waitForTimeout(500)
		await expect(exportDialog(page)).toHaveCount(0)
		expect(await pressSave(page, downloads)).toBe(true)
		await page.context().close()
		await owner.context().close()
	})
})

/** The name of the board titled `title` of "My boards", read from its link. */
async function boardNamed(page: Page, title: string): Promise<string> {
	const href = await section(page, 'My boards')
		.getByRole('link', { name: title })
		.getAttribute('href')
	return new URLSearchParams((href ?? '').split('?')[1] ?? '').get('board') ?? ''
}

/** Opens the board `name` as its signed-in owner on `page`, once its pictures are loaded. */
async function openOwned(page: Page, name: string, pictures: number): Promise<void> {
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, name))
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await expect.poll(() => roles).toEqual(['owner'])
	await expect.poll(async () => (await images(page)).length).toBe(pictures)
	for (const shape of await images(page)) {
		await expect(pictureOf(page, shape.id)).toHaveAttribute('data-state', 'loaded', {
			timeout: 10_000,
		})
	}
}

test.describe('Saving an online board is reserved to its owners', () => {
	test('An owner saves an online board with its images', async ({ browser }) => {
		const file = await savedLocally(browser, 'Plan', { image: true })
		const page = await onDocuments(browser, server, owner(3))
		await imported(page, file, 'Plan')
		const name = await boardNamed(page, 'Plan')
		await openOwned(page, name, 1)
		const added = await make(page, 'postIt', { x: 700, y: 400 })
		await pressEscape(page)
		const saved = await saveFile(page)
		expect(saved.name).toBe('Plan.ttufx')
		const content = readTtufx(saved.bytes)
		const postIts = content.document.shapes.filter((s) => s.kind === 'postIt')
		expect(postIts.map((s) => [s.id, s.locked ?? false])).toEqual([
			['P', true],
			[added, false],
		])
		const ids = content.document.shapes.filter((s) => s.kind === 'image').map((s) => s.asset)
		expect(Object.keys(content.assets).map((entry) => entry.split('.')[0])).toEqual(ids)
		// Saving is no step: the last gesture is still the one undone.
		await undo(page)
		await expect.poll(async () => (await shownIds(page))?.includes(added)).toBe(false)
		await redo(page)
		await expect.poll(async () => (await shownIds(page))?.includes(added)).toBe(true)
		await page.context().close()
	})
})

test.describe('Saving an online board is reserved to its owners', () => {
	test('Save waits for an image still loading', async ({ browser }) => {
		const file = await savedLocally(browser, 'Plan', { image: true })
		const page = await onDocuments(browser, server, owner(4))
		await imported(page, file, 'Plan')
		const name = await boardNamed(page, 'Plan')
		// The download of every picture is held back for 2 seconds.
		await page.route('**/media/*', async (route) => {
			await new Promise((resolve) => setTimeout(resolve, 2000))
			await route.continue()
		})
		const roles = welcomeRoles(page)
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect.poll(() => roles).toEqual(['owner'])
		const [image] = await images(page)
		expect(image).toBeDefined()
		// The picture is not there yet: its placeholder is drawn.
		await expect(
			page.locator(`[data-shape-id="${image?.id}"] [data-part="picture-missing"]`),
		).toHaveCount(1)
		const saved = await saveFile(page)
		expect(saved.name).toBe('Plan.ttufx')
		const content = readTtufx(saved.bytes)
		expect(Object.keys(content.assets).map((entry) => entry.split('.')[0])).toEqual([image?.asset])
		await page.context().close()
	})
})

test.describe('Saving an online board is reserved to its owners', () => {
	test('An image still missing after the wait refuses the save', async ({ browser }) => {
		test.setTimeout(60_000)
		const file = await savedLocally(browser, 'Plan', { image: true })
		const page = await onDocuments(browser, server, owner(5))
		await imported(page, file, 'Plan')
		const name = await boardNamed(page, 'Plan')
		// The pictures never arrive within the wait of the save.
		await page.route('**/media/*', async (route) => {
			await new Promise((resolve) => setTimeout(resolve, 20_000))
			await route.abort().catch(() => {})
		})
		const roles = welcomeRoles(page)
		await page.goto(boardPage(server, name))
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect.poll(() => roles).toEqual(['owner'])
		const downloads = watchDownloads(page)
		await page.getByTestId('save-button').click()
		await expect(page.getByTestId('file-alert')).toHaveText(
			'Images are still loading. Try again in a moment.',
			{ timeout: 15_000 },
		)
		expect(downloads).toEqual([])
		await page.context().close()
	})
})

/** The `document.json` and the asset entries of an archive, by name, as raw bytes. */
function contentEntries(bytes: Uint8Array): Record<string, Uint8Array> {
	const entries = unzipSync(bytes)
	return Object.fromEntries(
		Object.entries(entries).filter(
			([name]) => name === 'document.json' || name.startsWith('assets/'),
		),
	)
}

test.describe('A board survives a round trip through the server', () => {
	test('Import then export gives the same document and assets', async ({ browser }) => {
		const file = await savedLocally(browser, 'Plan', { image: true })
		const original = contentEntries(file.bytes)
		expect(Object.keys(original).sort()).toHaveLength(2)
		const page = await onDocuments(browser, server, owner(6))
		await imported(page, { name: 'plan.ttufx', bytes: file.bytes }, 'Plan')
		const name = await boardNamed(page, 'Plan')
		await openOwned(page, name, 1)
		const fromBoard = await saveFile(page)
		await page.goto(documentsPage(server))
		await expect(titles(page, 'My boards')).toHaveText(['Plan'])
		const fromList = await download(page, 'Plan')
		for (const saved of [fromBoard, fromList]) {
			const entries = contentEntries(saved.bytes)
			expect(Object.keys(entries).sort()).toEqual(Object.keys(original).sort())
			for (const [entry, bytes] of Object.entries(original)) {
				expect(Buffer.from(entries[entry] ?? []).equals(Buffer.from(bytes)), entry).toBe(true)
			}
		}
		const local = await browser.newContext({ locale: 'en-US' })
		const opener = await local.newPage()
		await opener.goto(`${server.origin}/?e2e=1`)
		await opener.waitForFunction(() => window.__e2e?.ready === true)
		const opened = await openFile(opener, fromList.bytes, fromList.name)
		const shapes = await opened.evaluate(() => window.__e2e?.readDocument().shapes ?? [])
		expect(shapes.filter((s) => s.kind === 'postIt').map((s) => s.locked)).toEqual([true])
		await local.close()
		await page.context().close()
	})
})

/** The words of the import and the download in one language. */
const WORDS = {
	en: {
		mine: 'My boards',
		import: 'Import a board',
		download: 'Download',
		refused: (file: string, reason: string) => `${file} could not be imported: ${reason}`,
		invalid: 'it is not a valid TimeToUnfix file.',
		tooNew: 'it was made by a newer version of TimeToUnfix.',
		quota: 'your storage quota is full.',
		badImage: 'one of its images is not accepted.',
		tooLarge: 'it is too large.',
		failed: 'the server could not take it.',
	},
	fr: {
		mine: 'Mes tableaux',
		import: 'Importer un tableau',
		download: 'Télécharger',
		refused: (file: string, reason: string) => `${file} n'a pas pu être importé : ${reason}`,
		invalid: "ce n'est pas un fichier TimeToUnfix valide.",
		tooNew: 'il a été créé par une version plus récente de TimeToUnfix.',
		quota: 'votre quota de stockage est plein.',
		badImage: "une de ses images n'est pas acceptée.",
		tooLarge: 'il est trop volumineux.',
		failed: "le serveur n'a pas pu le recevoir.",
	},
} as const

/** Chooses `bytes` named `name` through the import button named `label`. */
async function importAs(page: Page, label: string, bytes: Uint8Array, name: string) {
	const chooser = page.waitForEvent('filechooser')
	await page.getByRole('button', { name: label }).click()
	await (await chooser).setFiles({
		name,
		mimeType: 'application/octet-stream',
		buffer: Buffer.from(bytes),
	})
}

/** A PNG of one chunk of pixels carrying a `tEXt` chunk, which the image pipeline removes. */
function pngWithText(): Uint8Array {
	const chunk = (type: string, data: Buffer) => {
		const length = Buffer.alloc(4)
		length.writeUInt32BE(data.length)
		return Buffer.concat([length, Buffer.from(type, 'latin1'), data, Buffer.from([1, 2, 3, 4])])
	}
	const ihdr = Buffer.alloc(13)
	ihdr.writeUInt32BE(2, 0)
	ihdr.writeUInt32BE(1, 4)
	ihdr.set([8, 2, 0, 0, 0], 8)
	return new Uint8Array(
		Buffer.concat([
			Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
			chunk('IHDR', ihdr),
			chunk('tEXt', Buffer.from('Comment\0kept by no pipeline', 'latin1')),
			chunk('IDAT', Buffer.from([1, 2, 3])),
			chunk('IEND', Buffer.alloc(0)),
		]),
	)
}

/** A version 2 file whose image the server's pipeline would change. */
function fileWithRawImage(): Uint8Array {
	const png = pngWithText()
	const id = sha256(png)
	return buildTtufxV2(
		[
			{
				id: 'page-0',
				name: 'Page 1',
				shapes: [{ id: 'i1', kind: 'image', x: 0, y: 0, w: 20, h: 10, asset: id }],
			},
		],
		{ assets: [{ id, mime: 'image/png', size: png.length }] },
		{ assets: { [`${id}.png`]: png } },
	)
}

test.describe('Import and download are named in both languages', () => {
	for (const [language, locale] of [
		['en', 'en-US'],
		['fr', 'fr-FR'],
	] as const) {
		const words = WORDS[language]
		const scenario = language === 'en' ? 'English' : 'French'
		test(`Import and download are written in ${scenario}`, async ({ browser }) => {
			const page = await onDocuments(browser, server, owner(language === 'en' ? 7 : 8), locale)
			await boardTitled(page, 'Plan')
			await page.reload()
			await expect(page.getByRole('button', { name: words.import })).toBeVisible()
			await expect(
				await rowAction(page, row(page, words.mine, 'Plan'), words.download),
			).toBeVisible()
			await importAs(page, words.import, new TextEncoder().encode('notes'), 'notes.ttufx')
			await expect(page.getByText(words.refused('notes.ttufx', words.invalid))).toBeVisible()
			await page.context().close()
		})
	}

	test('Every import refusal is named in both languages', async ({ browser }) => {
		const newer = buildTtufxV2(
			[{ id: 'page-0', name: 'Page 1', shapes: [] }],
			{},
			{
				manifest: manifestOf({ formatVersion: 99 }),
			},
		)
		const plain = await savedLocally(browser, 'Plan')
		for (const [language, locale] of [
			['en', 'en-US'],
			['fr', 'fr-FR'],
		] as const) {
			const words = WORDS[language]
			const page = await onDocuments(browser, server, owner(language === 'en' ? 9 : 10), locale)
			const shown = (file: string, reason: string) =>
				expect(page.getByRole('alert')).toHaveText(words.refused(file, reason))
			await importAs(page, words.import, newer, 'newer.ttufx')
			await shown('newer.ttufx', words.tooNew)
			await importAs(page, words.import, fileWithRawImage(), 'raw.ttufx')
			await shown('raw.ttufx', words.badImage)
			// A quota and a size beyond the server's limits, answered by the import route.
			for (const [code, status, reason] of [
				['quota-exceeded', 400, words.quota],
				['too-large', 413, words.tooLarge],
				['too-large-unpacked', 400, words.tooLarge],
				// Any other code reads the generic refusal (design D7).
				['disk-full', 507, words.failed],
			] as const) {
				await page.route('**/documents/import', (route) =>
					route.fulfill({ status, contentType: 'application/json', body: `{"code":"${code}"}` }),
				)
				await importAs(page, words.import, plain.bytes, `${code}.ttufx`)
				await shown(`${code}.ttufx`, reason)
				await page.unroute('**/documents/import')
			}
			await page.context().close()
		}
	})
})

/**
 * An import of `bytes` by the owner signed in on `page`, held open from Node (design D5): the
 * head with its cookie, its CSRF token and the page's `Origin`, then only the first half of the
 * body, over a raw connection to the page's origin. A Chromium `fetch` cannot hold a half-sent
 * body. Close the socket it returns at the end of the test.
 */
async function holdImport(page: Page, bytes: Uint8Array): Promise<Socket> {
	const csrf = await page.evaluate(async () => {
		const session = await (await fetch('/auth/session', { cache: 'no-store' })).json()
		return String(session.csrf)
	})
	const cookie = (await page.context().cookies(server.origin))
		.map((c) => `${c.name}=${c.value}`)
		.join('; ')
	const url = new URL(server.origin)
	const socket = connect({ host: url.hostname, port: Number(url.port) })
	await new Promise<void>((resolve, reject) => {
		socket.once('connect', resolve)
		socket.once('error', reject)
	})
	const head = [
		'POST /documents/import HTTP/1.1',
		`Host: ${url.host}`,
		`Content-Length: ${bytes.length}`,
		'Content-Type: application/octet-stream',
		`Cookie: ${cookie}`,
		`X-CSRF-Token: ${csrf}`,
		`Origin: ${server.origin}`,
		'',
		'',
	].join('\r\n')
	await new Promise<void>((resolve) => socket.write(head, () => resolve()))
	await new Promise<void>((resolve) =>
		socket.write(bytes.subarray(0, Math.floor(bytes.length / 2)), () => resolve()),
	)
	// Leave the server the time to take the request before the page imports.
	await page.waitForTimeout(300)
	return socket
}

test.describe('An owner runs one import at a time', () => {
	test('A refused import while another runs is explained', async ({ browser }) => {
		const file = await savedLocally(browser, 'Plan')
		const page = await onDocuments(browser, server, owner(11))
		await boardTitled(page, 'Kept')
		await page.reload()
		await expect(titles(page, 'My boards')).toHaveText(['Kept'])
		const held = await holdImport(page, file.bytes)
		try {
			await chooseImport(page, file.bytes, 'plan.ttufx')
			await expect(
				page.getByText(
					'plan.ttufx could not be imported: an import is already running; wait for it to finish.',
				),
			).toBeVisible()
			await expect(titles(page, 'My boards')).toHaveText(['Kept'])
		} finally {
			held.destroy()
		}
		await page.context().close()
	})
})

test.describe('The refusal of an import while another runs is named in both languages', () => {
	test('The refusal of an import while another runs is written in French', async ({ browser }) => {
		const file = await savedLocally(browser, 'Plan')
		const page = await onDocuments(browser, server, owner(12), 'fr-FR')
		const held = await holdImport(page, file.bytes)
		try {
			await importAs(page, WORDS.fr.import, file.bytes, 'plan.ttufx')
			await expect(
				page.getByText(
					"plan.ttufx n'a pas pu être importé : un import est déjà en cours ; attendez qu'il se termine.",
				),
			).toBeVisible()
		} finally {
			held.destroy()
		}
		await page.context().close()
	})
})
