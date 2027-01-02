import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { build, type PreviewServer, preview } from 'vite'
import { DECKS } from '../../apps/editor/src/app/cards/catalog'
import {
	cardPicture,
	cards,
	chooseLanguage,
	closeCards,
	openCards,
	openDeck,
	pressDeck,
	readShapes,
} from './helpers'
import { CARDS_DIR } from './helpers/cards'

/**
 * The card files in the production build (change `unfix-cards`, design D6): the build is made once,
 * into a folder of its own, and served by `vite preview`, so the tests read the real output and
 * drive the real page. The tests share the build and run one after the other.
 */
test.describe.configure({ mode: 'serial' })

let outDir = ''
let server: PreviewServer | undefined
let address = ''

test.beforeAll(async () => {
	test.setTimeout(300_000)
	outDir = mkdtempSync(join(tmpdir(), 'ttufx-cards-build-'))
	await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } })
	server = await preview({
		logLevel: 'silent',
		build: { outDir },
		preview: { port: 0, open: false },
	})
	address = server.resolvedUrls?.local[0] ?? ''
})

test.afterAll(async () => {
	await server?.close()
	if (outDir) rmSync(outDir, { recursive: true, force: true })
})

const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/** The sha256 of every card file of `assets/cards/<language>/`. */
function sourceDigests(language: 'en' | 'fr'): Set<string> {
	const found = new Set<string>()
	for (const deck of DECKS)
		for (const card of deck.cards)
			if (card[language])
				found.add(sha(readFileSync(`${CARDS_DIR}${language}/${deck.id}/${card.file}`)))
	return found
}

test.describe('The card files are loaded on demand and shipped with the application', () => {
	test('The page requests no card before the dialog opens', async ({ page }) => {
		const requested: string[] = []
		page.on('request', (request) => {
			if (new URL(request.url()).pathname.includes('/cards/')) requested.push(request.url())
		})
		await page.goto(`${address}?e2e=1`)
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await page.getByTestId('palette-baseStronglyAligned').click()
		await page.getByTestId('board').click({ position: { x: 500, y: 400 } })
		await expect.poll(async () => (await readShapes(page)).length).toBe(1)
		expect(requested).toEqual([])
		const files = readdirSync(join(outDir, 'assets')).filter((n) => n.endsWith('.png'))
		const hashed = new Set(files)
		await page.waitForTimeout(300)
		expect(
			(
				await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name))
			).filter((name) => hashed.has(name.split('/').pop() ?? '')),
		).toEqual([])
	})

	test('Adding a card requests only that card', async ({ page }) => {
		const requested = new Set<string>()
		page.on('request', (request) => {
			const path = new URL(request.url()).pathname
			if (path.endsWith('.png') && path.includes('/assets/'))
				requested.add(path.split('/').pop() ?? '')
		})
		await page.goto(`${address}?e2e=1`)
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await openCards(page)
		await page.getByTestId('card-crew-types-001').click()
		await expect.poll(async () => (await cards(page)).length).toBe(1)
		const crew = new Set(
			(DECKS[0]?.cards ?? []).map((c) => sha(readFileSync(`${CARDS_DIR}en/crew-types/${c.file}`))),
		)
		const served = new Set(
			[...requested].map((name) => sha(readFileSync(join(outDir, 'assets', name)))),
		)
		expect(served).toEqual(crew)
	})

	test('The production build holds every card', async () => {
		const files = readdirSync(join(outDir, 'assets')).filter((n) => n.endsWith('.png'))
		const built = new Set(files.map((name) => sha(readFileSync(join(outDir, 'assets', name)))))
		const english = sourceDigests('en')
		const french = sourceDigests('fr')
		expect(english.size).toBe(82)
		expect(french.size).toBe(79)
		for (const digest of [...english, ...french]) expect(built.has(digest)).toBe(true)
		expect(files).toHaveLength(161)
		// The first chunk of the page names no card file of the build (the table that does is
		// a chunk of its own, loaded when the dialog first opens).
		const html = readFileSync(join(outDir, 'index.html'), 'utf8')
		const entry = /src="\/?(assets\/[^"]+\.js)"/.exec(html)?.[1]
		expect(entry).toBeTruthy()
		const first = readFileSync(join(outDir, entry as string), 'utf8')
		for (const name of files) expect(first.includes(name), name).toBe(false)
		const chunks = readdirSync(join(outDir, 'assets')).filter((n) => n.endsWith('.js'))
		const table = chunks.filter((n) =>
			files.every((png) => readFileSync(join(outDir, 'assets', n), 'utf8').includes(png)),
		)
		expect(table).toHaveLength(1)
	})

	for (const language of ['en', 'fr'] as const) {
		test(`Every card of the build can be added in ${language === 'en' ? 'English' : 'French'}`, async ({
			page,
		}) => {
			test.setTimeout(240_000)
			await page.goto(`${address}?e2e=1`)
			await page.waitForFunction(() => window.__e2e?.ready === true)
			if (language === 'fr') await chooseLanguage(page, 'fr')
			await openCards(page)
			let total = 0
			for (const deck of DECKS) {
				await openDeck(page, deck.id)
				await pressDeck(page, deck.cards.length)
				total += deck.cards.length
			}
			await closeCards(page)
			const found = await cards(page)
			expect(found).toHaveLength(total)
			for (const card of found)
				await expect(cardPicture(page, card.id)).toHaveAttribute('data-state', 'loaded')
		})
	}
})

test.describe('The package carries the license notices (cards)', () => {
	test('The cards notice is in the package', async () => {
		const notices = readFileSync(join(outDir, 'THIRD_PARTY_NOTICES'), 'utf8')
		expect(notices).toContain('Official unFIX cards')
		expect(notices).toContain('M3K')
		expect(notices).toContain('CC BY-NC-SA')
		expect(notices).toMatch(/https:\/\/unfix\.com\//)
		expect(notices).toMatch(/unchanged/)
		// The notices of the faces and of the fonts are still there.
		expect(notices).toContain('Fluent Emoji')
		expect(notices).toContain('Inter')
	})
})
