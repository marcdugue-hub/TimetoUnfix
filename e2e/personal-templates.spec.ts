import { randomBytes } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { expect, type Page, test } from '@playwright/test'
import {
	type Fake,
	type SignedInServer,
	signInWith,
	startFake,
	startSignedIn,
} from './helpers/auth'
import {
	copiedText,
	copyShortcut,
	pasteText,
	saveShortcut,
	watchClipboard,
} from './helpers/clipboard'
import { documentsPage, onDocuments, section } from './helpers/documents'
import { readShapes } from './helpers/editor'
import { buildTtufxV2, readTtufx, sha256, type TtufxPage } from './helpers/files'
import { base, connector, postIt } from './helpers/fixtures'
import { frame } from './helpers/frames'
import { make, pressEscape, redo, selectAllShortcut, undo } from './helpers/gestures'
import { importImages, pngChunk, pngOf } from './helpers/images'
import type { TestOwner } from './helpers/owners'
import {
	currentPage,
	openPageList,
	pageActions,
	pageActionsMenu,
	renamePage,
} from './helpers/pages'
import {
	boardFromFile,
	listTemplates,
	openOwnBoard,
	openTemplate,
	templateBytes,
	templateFromFile,
	templateLabel,
	templateName,
	templatePage,
	templateStatus,
	templateTitled,
	templateTitles,
} from './helpers/templates'

/**
 * `personal-page-templates`: the personal templates of a signed-in owner (specs
 * `personal-templates`, `document-file`). The fake provider and a server of their own for each
 * worker, the page served by it; every owner in a browser of its own.
 */

/** Whitelisted owners, one or two per test, so that each test sees only its own templates. */
const OWNERS: readonly string[] = Array.from(
	{ length: 40 },
	(_, i) => `tpl-owner-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [...OWNERS])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** A one-page file of a page named `name` holding `shapes`, in `language` when given. */
function fileOf(pages: TtufxPage[], rest: Record<string, unknown> = {}, assets = {}): Uint8Array {
	return buildTtufxV2(pages, { nextId: 100, ...rest }, { assets })
}

/** `who` signed in, on its own online board made of `pages`. */
async function onOwnBoard(
	browser: import('@playwright/test').Browser,
	who: TestOwner,
	pages: TtufxPage[],
	rest: Record<string, unknown> = {},
	assets: Record<string, Uint8Array> = {},
	on: SignedInServer = server,
	locale = 'en-US',
): Promise<Page> {
	const page = await onDocuments(browser, on, who, locale)
	const name = await boardFromFile(page, fileOf(pages, rest, assets))
	await openOwnBoard(page, on, name)
	return page
}

/** Chooses Export as template in the menu of actions of the page row `name`. */
async function exportAsTemplate(page: Page, name: string, label = 'Export as template') {
	await openPageList(page)
	await pageActions(page, name).click()
	await expect(pageActionsMenu(page)).toBeVisible()
	await pageActionsMenu(page).getByRole('menuitem', { name: label, exact: true }).click()
}

test.describe('Export as template makes a personal template of a page', () => {
	test('Export as template adds the page to the templates', async ({ browser }) => {
		const page = await onOwnBoard(browser, owner(0), [
			{ id: 'p1', name: 'Crews', shapes: [base('b', 100, 100), postIt('n', 400, 100)] },
		])
		await exportAsTemplate(page, 'Crews')
		await expect(page.getByText('“Crews” was exported to your templates.')).toBeVisible()
		await expect(page.locator('[data-kind="base"]')).toHaveCount(1)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		expect((await listTemplates(page)).map((t) => t.title)).toEqual(['Crews'])
		await page.context().close()
	})

	test('A refused export is explained', async ({ browser }) => {
		const capped = await startSignedIn(fake, [owner(1).email], ['max_personal_templates = 1'])
		try {
			const page = await onOwnBoard(
				browser,
				owner(1),
				[{ id: 'p1', name: 'Crews', shapes: [postIt('n', 100, 100)] }],
				{},
				{},
				capped,
			)
			await templateFromFile(page, fileOf([{ id: 'p1', name: 'Other', shapes: [] }], {}, {}))
			await exportAsTemplate(page, 'Crews')
			await expect(
				page.getByText(
					'The page could not be exported as a template: you have reached the number of templates this server allows.',
				),
			).toBeVisible()
			expect(await listTemplates(page)).toHaveLength(1)
			await page.context().close()
		} finally {
			await capped.stop()
		}
	})

	test('Export as template is not an undo step', async ({ browser }) => {
		const page = await onOwnBoard(browser, owner(2), [{ id: 'p1', name: 'Crews', shapes: [] }])
		await make(page, 'postIt', { x: 400, y: 300 })
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await exportAsTemplate(page, 'Crews')
		await expect(page.getByText('“Crews” was exported to your templates.')).toBeVisible()
		await page.keyboard.press('Escape')
		await page.getByTestId('board').click({ position: { x: 20, y: 400 } })
		await undo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		await redo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		const [made] = await listTemplates(page)
		const file = readTtufx(await templateBytes(page, made?.id ?? ''))
		expect(file.document.pages?.[0]?.shapes?.map((s) => s.kind)).toEqual(['postIt'])
		await page.context().close()
	})
})

test.describe('A page exported as a template is a self-contained one-page file', () => {
	test('The exported file holds the page and the images it shows', async ({ browser }) => {
		const first = new Uint8Array(pngOf(20, 10))
		const second = new Uint8Array(pngOf(30, 10, [], [30, 30, 200]))
		const one = sha256(first)
		const two = sha256(second)
		const crews: TtufxPage = {
			id: 'p1',
			name: 'Crews',
			shapes: [
				base('b', 100, 100, 300, 300),
				{ ...postIt('m', 500, 100), group: 'g' },
				{ ...postIt('n', 800, 100), group: 'g' },
				connector('k', { shape: 'm', anchor: 'right' }, { shape: 'n', anchor: 'left' }),
				{ id: 'i', kind: 'image', x: 100, y: 500, w: 200, h: 100, asset: one },
			],
			groups: [{ id: 'g' }],
		}
		const other: TtufxPage = {
			id: 'p2',
			name: 'Other',
			shapes: [{ id: 'j', kind: 'image', x: 0, y: 0, w: 300, h: 100, asset: two }],
		}
		const page = await onOwnBoard(
			browser,
			owner(3),
			[crews, other],
			{
				assets: [
					{ id: one, mime: 'image/png', size: first.length },
					{ id: two, mime: 'image/png', size: second.length },
				],
			},
			{ [`${one}.png`]: first, [`${two}.png`]: second },
		)
		await exportAsTemplate(page, 'Crews')
		await expect(page.getByText('“Crews” was exported to your templates.')).toBeVisible()
		const [made] = await listTemplates(page)
		const file = readTtufx(await templateBytes(page, made?.id ?? ''))
		const pages = file.document.pages ?? []
		expect(pages.map((p) => p.name)).toEqual(['Crews'])
		const shapes = pages[0]?.shapes ?? []
		const at = (id: string) => shapes.find((s) => s.id === id)
		expect(shapes.map((s) => s.id).sort()).toEqual(['b', 'i', 'k', 'm', 'n'])
		for (const id of ['b', 'm', 'n', 'i']) {
			const source = crews.shapes.find((s) => s.id === id)
			expect([at(id)?.x, at(id)?.y]).toEqual([source?.x, source?.y])
		}
		expect([at('m')?.group, at('n')?.group]).toEqual(['g', 'g'])
		expect(pages[0]?.groups?.map((g) => g.id)).toEqual(['g'])
		expect([at('k')?.connector?.from.shape, at('k')?.connector?.to.shape]).toEqual(['m', 'n'])
		expect(Object.keys(file.assets)).toEqual([`${one}.png`])
		await page.context().close()
	})
})

test.describe('The template editor opens a personal template on its one page', () => {
	test('New template opens an empty single-page editor', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(4))
		await section(page, 'Templates').getByRole('button', { name: 'New template' }).click()
		await expect(page).toHaveURL(/\?template=[A-Za-z0-9_-]{22}$/)
		await expect(templateName(page)).toHaveText('Untitled template')
		await expect(templateLabel(page)).toHaveText('Template')
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(page.locator('[data-shape-id]')).toHaveCount(0)
		await expect(page.getByTestId('page-control')).toHaveCount(0)
		await page.context().close()
	})

	test('The template editor offers no pages, sharing or presentation', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(5))
		await templateTitled(page, 'Crews', [postIt('n', 300, 200)])
		await page.reload()
		await section(page, 'Templates').getByRole('link', { name: 'Crews' }).click()
		await expect(templateName(page)).toHaveText('Crews')
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		for (const id of [
			'page-control',
			'share-button',
			'presentation-button',
			'palette-frame',
			'lead-button',
			'new-button',
			'open-button',
			'save-as-button',
			'properties-button',
		])
			await expect(page.getByTestId(id), id).toHaveCount(0)
		for (const id of ['palette-postIt', 'palette-text', 'palette-group-shapes'])
			await expect(page.getByTestId(id), id).toBeVisible()
		await page.context().close()
	})

	test('The New and Open shortcuts do nothing in the template editor', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(18))
		const id = await templateTitled(page, 'Crews')
		await openTemplate(page, server, id)
		await expect(templateName(page)).toHaveText('Crews')
		let choosers = 0
		let windows = 0
		page.on('filechooser', () => {
			choosers += 1
		})
		page.context().on('page', () => {
			windows += 1
		})
		await page.getByTestId('board').click({ position: { x: 400, y: 300 } })
		await page.keyboard.press('ControlOrMeta+o')
		await page.keyboard.press('ControlOrMeta+n')
		await page.waitForTimeout(1000)
		expect(choosers, 'no file chooser').toBe(0)
		expect(windows, 'no new window').toBe(0)
		await expect(page.getByText('blocked', { exact: false }), 'no blocked window').toHaveCount(0)
		await expect(templateName(page)).toHaveText('Crews')
		await expect(page).toHaveURL(new RegExp(`template=${id}`))
		await page.context().close()
	})

	test('A template of another owner does not open', async ({ browser }) => {
		const a = await onDocuments(browser, server, owner(6))
		const id = await templateTitled(a, 'Crews', [postIt('n', 300, 200)])
		const c = await onDocuments(browser, server, owner(7))
		await c.goto(templatePage(server, id))
		await expect(c.getByText('This template cannot be opened.')).toBeVisible()
		await expect(c.getByRole('link', { name: 'My boards' })).toBeVisible()
		await expect(c.getByTestId('board')).not.toBeVisible()
		await expect(c.locator('[data-kind="postIt"]')).toHaveCount(0)
		await a.context().close()
		await c.context().close()
	})

	test('A visitor without a session is asked to sign in to open a template', async ({
		browser,
	}) => {
		const a = await onDocuments(browser, server, owner(8))
		const id = await templateTitled(a, 'Crews', [postIt('n', 300, 200)])
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		await page.goto(templatePage(server, id))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(page.getByTestId('board')).not.toBeVisible()
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		await context.close()
		await a.context().close()
	})
})

test.describe('A personal template is a copy independent of its source', () => {
	test('Changing the board after an export leaves the template unchanged', async ({ browser }) => {
		const page = await onOwnBoard(browser, owner(9), [
			{ id: 'p1', name: 'Crews', shapes: [postIt('n', 300, 200)] },
		])
		await exportAsTemplate(page, 'Crews')
		await expect(page.getByText('“Crews” was exported to your templates.')).toBeVisible()
		await page.keyboard.press('Escape')
		await make(page, 'postIt', { x: 700, y: 300 })
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(2)
		await renamePage(page, await currentPage(page), 'Teams')
		await page.goto(documentsPage(server))
		await expect(templateTitles(page)).toHaveText(['Crews'])
		await section(page, 'Templates').getByRole('link', { name: 'Crews' }).click()
		await expect(templateName(page)).toHaveText('Crews')
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await page.context().close()
	})
})

/** A PNG of `side` by `side` random pixels: it does not compress, about `3 × side²` bytes. */
function noisyPng(side: number): Buffer {
	const header = Buffer.alloc(13)
	header.writeUInt32BE(side, 0)
	header.writeUInt32BE(side, 4)
	header.set([8, 2, 0, 0, 0], 8)
	const rows = Array.from({ length: side }, () =>
		Buffer.concat([Buffer.from([0]), randomBytes(side * 3)]),
	)
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		pngChunk('IHDR', header),
		pngChunk('IDAT', deflateSync(Buffer.concat(rows))),
		pngChunk('IEND', Buffer.alloc(0)),
	])
}

/** Waits until the template editor saved a change: "Saving…", then "Saved". */
async function savedAfterChange(page: Page): Promise<void> {
	await expect(templateStatus(page)).toHaveText('Saving…')
	await expect(templateStatus(page)).toHaveText('Saved')
}

/** Reloads the template editor and waits for its hook. */
async function reopen(page: Page): Promise<void> {
	await page.reload()
	await page.waitForFunction(() => window.__e2e?.ready === true)
}

test.describe('The template editor saves each change', () => {
	test('A change is saved to the template', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(10))
		const id = await templateTitled(page, '')
		const [before] = await listTemplates(page)
		await openTemplate(page, server, id)
		await make(page, 'postIt', { x: 400, y: 300 })
		await savedAfterChange(page)
		await reopen(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		const [after] = await listTemplates(page)
		expect(after?.updated).toBeGreaterThan(before?.updated ?? Number.POSITIVE_INFINITY)
		await page.context().close()
	})

	test('A refused save is shown', async ({ browser }) => {
		const capped = await startSignedIn(
			fake,
			[owner(11).email],
			['max_personal_template_bytes = 20000'],
		)
		try {
			const page = await onDocuments(browser, capped, owner(11))
			const id = await templateTitled(page, '')
			await openTemplate(page, capped, id)
			const picture = noisyPng(120)
			expect(picture.length).toBeGreaterThan(40_000)
			await importImages(page, [{ name: 'noise.png', mimeType: 'image/png', buffer: picture }])
			await expect(templateStatus(page)).toHaveText('Not saved')
			await expect(
				page.getByText(
					'The template could not be saved: the template is larger than this server allows.',
				),
			).toBeVisible()
			await page.context().close()
		} finally {
			await capped.stop()
		}
	})

	test('Undo in the template editor is saved', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(12))
		const id = await templateTitled(page, '')
		await openTemplate(page, server, id)
		await make(page, 'postIt', { x: 400, y: 300 })
		await savedAfterChange(page)
		// The new Post-it opens its text: Escape closes it, so that the shortcut reaches the board.
		await pressEscape(page)
		await undo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		await savedAfterChange(page)
		// The redo would put it back as one step; undone again before the reload.
		await redo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await undo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		await savedAfterChange(page)
		await reopen(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		await page.context().close()
	})

	test('The Save shortcut saves the template at once', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(13))
		const id = await templateTitled(page, '')
		await openTemplate(page, server, id)
		let downloads = 0
		page.on('download', () => {
			downloads += 1
		})
		await make(page, 'postIt', { x: 400, y: 300 })
		await saveShortcut(page)
		// At once: well before the second of the autosave.
		await expect(templateStatus(page)).toHaveText('Saved', { timeout: 700 })
		expect(downloads).toBe(0)
		await reopen(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await page.context().close()
	})
})

test.describe('The template editor keeps one page and no frame', () => {
	test('A pasted frame is left out in the template editor', async ({ browser }) => {
		const page = await onOwnBoard(browser, owner(14), [
			{
				id: 'p1',
				name: 'Crews',
				shapes: [
					frame({ id: 'f', x: 0, y: 0, w: 400, h: 300, name: 'Intro' }),
					postIt('n', 500, 50),
				],
			},
		])
		await watchClipboard(page)
		await page.getByTestId('board').click({ position: { x: 900, y: 600 } })
		await selectAllShortcut(page)
		await copyShortcut(page)
		const copied = await copiedText(page)
		expect(copied).toContain('"frame"')
		const id = await templateTitled(page, '')
		await openTemplate(page, server, id)
		await pasteText(page, copied ?? '')
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		expect((await readShapes(page)).map((shape) => shape.kind)).toEqual(['postIt'])
		await expect(page.locator('[data-part="frame"]')).toHaveCount(0)
		await undo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(0)
		await redo(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		await expect(templateStatus(page)).toHaveText('Saved')
		await reopen(page)
		await expect(page.locator('[data-kind="postIt"]')).toHaveCount(1)
		expect((await readShapes(page)).map((shape) => shape.kind)).toEqual(['postIt'])
		await expect(page.locator('[data-part="frame"]')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe("The template editor speaks the browser's language and wears the server theme", () => {
	test('The template editor speaks French in a French browser', async ({ browser }) => {
		const page = await onDocuments(browser, server, owner(15), 'fr-FR')
		const id = await templateTitled(page, '')
		await openTemplate(page, server, id)
		await expect(templateName(page)).toHaveText('Modèle sans titre')
		await expect(templateLabel(page)).toHaveText('Modèle')
		await make(page, 'postIt', { x: 400, y: 300 })
		await expect(templateStatus(page)).toHaveText('Enregistré')
		await page.context().close()
	})

	test('The template screens wear the theme of their server', async ({ browser }) => {
		const theme = mkdtempSync(join(tmpdir(), 'ttufx-e2e-template-theme-'))
		writeFileSync(join(theme, 'theme.css'), ':root { --ttufx-color-surface: #102030; }')
		writeFileSync(
			join(theme, 'logo.svg'),
			'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#336699"/></svg>',
		)
		writeFileSync(
			join(theme, 'theme.json'),
			JSON.stringify({ logo: 'logo.svg', logoAlt: 'Example organisation' }),
		)
		const themed = await startSignedIn(
			fake,
			[owner(16).email, owner(17).email],
			[`theme_dir = ${JSON.stringify(theme)}`],
		)
		try {
			const a = await onDocuments(browser, themed, owner(16))
			const id = await templateTitled(a, 'Crews')
			const c = await onDocuments(browser, themed, owner(17))
			await c.goto(templatePage(themed, id))
			const screen = c.getByTestId('template-screen')
			await expect(screen.getByText('This template cannot be opened.')).toBeVisible()
			const card = screen.locator('.account-screen-card')
			await expect
				.poll(() => card.evaluate((element) => getComputedStyle(element).backgroundColor))
				.toBe('rgb(16, 32, 48)')
			const image = screen.getByRole('img', { name: 'Example organisation' })
			await expect(image).toHaveAttribute('src', '/theme/logo.svg')
			const title = screen.getByRole('heading', { level: 1 })
			const [logoBox, titleBox] = await Promise.all([image.boundingBox(), title.boundingBox()])
			expect(logoBox && titleBox && logoBox.y + logoBox.height <= titleBox.y).toBe(true)
			await a.context().close()
			await c.context().close()
		} finally {
			await themed.stop()
		}
	})
})
