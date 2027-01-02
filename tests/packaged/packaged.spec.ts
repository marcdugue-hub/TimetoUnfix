import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Page, test } from '@playwright/test'
import pkg from '../../package.json' with { type: 'json' }
import { stubDialogs } from '../desktop/helpers/dialogs'
import {
	graphicalSession,
	NO_GRAPHICAL_SESSION_REASON,
	systemBundlePath,
	systemName,
} from '../desktop/helpers/os'
import { readPdf } from '../desktop/helpers/pdf'
import { titleOf } from '../desktop/helpers/session'
import { readTtufx } from '../e2e/helpers/files'
import { editorReady, launchPackaged, packagedExecutable } from './helpers/app'

/**
 * Places a Fully Integrated Base on the board the way a user does (choose the tile, click the
 * board) and waits for it to appear. A new board is not empty, so the count before is read first.
 */
async function placeShape(page: Page): Promise<number> {
	const shapes = page.locator('[data-shape-id]')
	const before = await shapes.count()
	await page.getByTestId('palette-baseStronglyAligned').click()
	await page.getByTestId('board').click({ position: { x: 520, y: 330 } })
	await expect(shapes).toHaveCount(before + 1)
	return before + 1
}

test.describe('The packaged app is the editor', () => {
	test('The package starts with its core', async () => {
		const { app, page, problems } = await launchPackaged()
		try {
			await editorReady(page)
			expect(app.windows()).toHaveLength(1)
			await expect(page.getByTestId('board')).toBeVisible()
			await placeShape(page)
			expect(problems).toEqual([])
		} finally {
			await app.close()
		}
	})

	test('Nothing is loaded from the network', async () => {
		const { app, page, requests } = await launchPackaged()
		try {
			await editorReady(page)
			await placeShape(page)
			expect(requests.length).toBeGreaterThan(0)
			expect(requests.filter((u) => !u.startsWith('app://ttufx/'))).toEqual([])
			// The core itself came out of the package, through the application protocol.
			expect(requests.some((u) => u.endsWith('.wasm'))).toBe(true)
		} finally {
			await app.close()
		}
	})

	test('Save writes a file from the package', async () => {
		const { app, page } = await launchPackaged()
		const dialogs = await stubDialogs(app)
		try {
			await editorReady(page)
			const total = await placeShape(page)
			const path = join(dialogs.dir, 'plan.ttufx')
			await dialogs.answerSave(path)
			await page.getByRole('button', { name: 'Save', exact: true }).click()
			await expect
				.poll(async () => {
					try {
						return (await readTtufx(new Uint8Array(await readFile(path)))).document.shapes.length
					} catch {
						return null
					}
				})
				.toBe(total)
			const saved = readTtufx(new Uint8Array(await readFile(path)))
			expect(saved.manifest.format).toBe('ttufx')
			expect(saved.names).toContain('document.json')
			// The file can be readable before the shell clears the modified flag.
			// Quitting in that interval opens an unanswered save prompt.
			await expect.poll(() => titleOf(app, page)).toBe('plan.ttufx - TimeToUnfix')
		} finally {
			await app.close()
			await dialogs.dispose()
		}
	})

	test('The package names itself', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			const identity = await app.evaluate(({ app: a }) => ({
				name: a.getName(),
				version: a.getVersion(),
				packaged: a.isPackaged,
			}))
			expect(identity).toEqual({ name: 'TimeToUnfix', version: pkg.version, packaged: true })
		} finally {
			await app.close()
		}
	})
})

// The old product name, in two pieces so that no file holds it (tooling/scripts/old-name.test.ts).
const OLD_NAME = ['unFIX', 'board'].join(' ').toLowerCase()

test.describe('The package carries the product name', () => {
	test('The executable has the product name', () => {
		// `TimeToUnfix`, `TimeToUnfix.exe`, or the AppImage `TimeToUnfix-<version>-linux-x86_64.AppImage`.
		const file = basename(packagedExecutable())
		const isAppImage = file.endsWith('.AppImage')
		if (isAppImage) expect(file.startsWith('TimeToUnfix-')).toBe(true)
		else expect(file.replace(/\.exe$/, '')).toBe('TimeToUnfix')
		expect(file.toLowerCase()).not.toContain(OLD_NAME)
	})

	test('macOS: the system names the packaged app TimeToUnfix', async () => {
		test.skip(process.platform !== 'darwin', 'the system names a bundle on macOS only')
		test.skip(!graphicalSession(), NO_GRAPHICAL_SESSION_REASON)
		const { app } = await launchPackaged()
		try {
			const pid = app.process().pid as number
			await expect
				.poll(() => systemBundlePath(pid), { timeout: 10_000 })
				.toMatch(/\/TimeToUnfix\.app$/)
			await expect.poll(() => systemName(pid), { timeout: 10_000 }).toBe('TimeToUnfix')
		} finally {
			await app.close()
		}
	})
})

test.describe('The packaged app declares its document type', () => {
	test('The macOS app declares its document type', async () => {
		test.skip(
			process.platform !== 'darwin',
			'only the macOS bundle carries the declaration in a file',
		)
		// `Contents/Info.plist` next to the executable: `<app>/Contents/MacOS/<app>`.
		const plist = join(dirname(packagedExecutable()), '..', 'Info.plist')
		// The property list is binary: its strings are ASCII bytes inside it, so the declaration is
		// read as text, with no property-list parser (spec `desktop-packaging`).
		const text = await readFile(plist, 'latin1')
		expect(text).toContain('ttufx')
		expect(text).toContain('TimeToUnfix document')
		// The bundle itself is named after the product (`plutil -p` reads the binary list).
		const listed = execFileSync('plutil', ['-p', plist], { encoding: 'utf8' })
		expect(listed).toMatch(/"CFBundleName" => "TimeToUnfix"/)
		// The role of the type is that of an editor of the document.
		expect(text).toContain('Editor')
	})
})

test.describe('A packaged build has no test hook and no developer tools', () => {
	test('The test launch setting is ignored', async () => {
		const { app, page } = await launchPackaged({ testSetting: true })
		try {
			await editorReady(page)
			expect(await page.evaluate(() => window.__e2e)).toBeUndefined()
			expect(page.url()).not.toContain('e2e')
		} finally {
			await app.close()
		}
	})

	test('No developer tools menu', async () => {
		const { app, page } = await launchPackaged({ testSetting: true })
		try {
			await editorReady(page)
			const items = await app.evaluate(({ Menu }) => {
				type Item = { id?: string; role?: string; label: string; submenu?: { items: Item[] } }
				const out: { id: string; role: string; label: string }[] = []
				const walk = (list: Item[]) => {
					for (const i of list) {
						out.push({ id: i.id ?? '', role: i.role ?? '', label: i.label })
						if (i.submenu) walk(i.submenu.items)
					}
				}
				walk((Menu.getApplicationMenu()?.items ?? []) as unknown as Item[])
				return out
			})
			expect(items.length).toBeGreaterThan(0)
			expect(items.filter((i) => i.id === 'devtools' || /devtools/i.test(i.role))).toEqual([])
			// The View menu exists since `language-menu` (it holds the Language submenu): it must hold
			// no developer command of the default Electron menu.
			expect(
				items.filter((i) => ['reload', 'forceReload', 'toggleDevTools'].includes(i.role)),
			).toEqual([])
		} finally {
			await app.close()
		}
	})
})

/** The policy of the packaged app as it was before the cards: no source was added for them. */
const POLICY_BEFORE_THE_CARDS = [
	"default-src 'none'",
	"script-src 'self' 'wasm-unsafe-eval'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' blob:",
	"font-src 'self'",
	"connect-src 'self'",
	"object-src 'none'",
	"base-uri 'none'",
	"form-action 'none'",
	"frame-ancestors 'none'",
].join('; ')

/** The addresses of the pictures the page asked for (`.png` files of the build). */
const pictureRequests = (requests: string[]) =>
	requests.filter((u) => u.includes('/assets/') && u.endsWith('.png'))

test.describe('The package carries the official cards', () => {
	test('A card is added in the packaged app', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			await page.getByTestId('palette-cards').click()
			await expect(page.getByTestId('cards-dialog')).toBeVisible()
			await page.getByTestId('card-crew-types-001').click()
			const banner = page.locator('[data-part="card-banner-text"]')
			await expect(banner).toHaveCount(1)
			await expect(banner).toHaveText('Official unFIX card · © M3K · CC BY-NC-SA')
			await expect(page.locator('[data-part="picture"]')).toHaveAttribute('data-state', 'loaded')
			await expect(page.getByTestId('cards-dialog')).toBeVisible()
		} finally {
			await app.close()
		}
	})

	test('The card files come from the application protocol', async () => {
		const { app, page, problems, requests } = await launchPackaged()
		try {
			await editorReady(page)
			await page.getByTestId('palette-cards').click()
			await page.getByTestId('card-crew-types-001').click()
			await expect(page.locator('[data-part="card-banner-text"]')).toHaveCount(1)
			const pictures = pictureRequests(requests)
			expect(pictures.length).toBeGreaterThan(0)
			expect(pictures.filter((u) => !u.startsWith('app://ttufx/'))).toEqual([])
			expect(
				requests.filter((u) => !u.startsWith('app://ttufx/') && !u.startsWith('blob:')),
			).toEqual([])
			expect(problems).toEqual([])
		} finally {
			await app.close()
		}
	})

	test('A French document adds a French card in the packaged app', async () => {
		// A French host: the host chooses nothing, the user chooses Français in the Properties dialog.
		const { app, page } = await launchPackaged({ lang: 'fr-FR' })
		try {
			await editorReady(page)
			await page.getByTestId('properties-button').click()
			await page.getByTestId('properties-language').selectOption('fr')
			await page.getByTestId('properties-apply').click()
			await expect(page.getByTestId('properties-dialog')).toBeHidden()
			await page.getByTestId('palette-cards').click()
			const thumb = page.getByTestId('card-crew-types-001')
			await expect(thumb.locator('img')).toHaveAttribute('src', /.+/)
			const digestOf = (address: string) =>
				page.evaluate(async (src) => {
					const bytes = await (await fetch(src)).arrayBuffer()
					const hash = await crypto.subtle.digest('SHA-256', bytes)
					return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
				}, address)
			const sha = (language: 'en' | 'fr') =>
				createHash('sha256')
					.update(
						readFileSync(
							fileURLToPath(
								new URL(
									`../../assets/cards/${language}/crew-types/001-value-stream-crew.png`,
									import.meta.url,
								),
							),
						),
					)
					.digest('hex')
			expect(sha('fr')).not.toBe(sha('en'))
			// The picture the thumbnail shows, and so the card added, is the French file.
			expect(await digestOf((await thumb.locator('img').getAttribute('src')) ?? '')).toBe(sha('fr'))
			await thumb.click()
			await expect(page.locator('[data-part="card-banner-text"]')).toHaveText(
				'Carte officielle unFIX · © M3K · CC BY-NC-SA',
			)
		} finally {
			await app.close()
		}
	})

	test('The cards are not loaded at start', async () => {
		const { app, page, requests } = await launchPackaged()
		try {
			await editorReady(page)
			await placeShape(page)
			expect(pictureRequests(requests)).toEqual([])
			expect(requests.some((u) => u.includes('/cards/'))).toBe(false)
		} finally {
			await app.close()
		}
	})

	test('The policy is unchanged', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			const policy = await page.evaluate(async () =>
				(await fetch('/')).headers.get('content-security-policy'),
			)
			expect(policy).toBe(POLICY_BEFORE_THE_CARDS)
		} finally {
			await app.close()
		}
	})
})

test.describe('The icon is shown where the application shows one', () => {
	test('The package holds the icon files', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			// The image a window is given, read as the application reads it: from the resources next to
			// the application, as a non-empty 1024 by 1024 image (the shell cannot be asked which icon
			// a window has, so the file it is given is what can be checked: design D6).
			const resources = await app.evaluate(() => process.resourcesPath)
			expect(existsSync(join(resources, 'icon.png')), 'icon.png in the resources').toBe(true)
			const icon = await app.evaluate(({ nativeImage }) => {
				const separator = process.platform === 'win32' ? '\\' : '/'
				const image = nativeImage.createFromPath(`${process.resourcesPath}${separator}icon.png`)
				return { empty: image.isEmpty(), size: image.getSize() }
			})
			expect(icon).toEqual({ empty: false, size: { width: 1024, height: 1024 } })
			if (process.platform === 'darwin') {
				// The bundle names its icon file, and the file is in the bundle.
				const plist = join(dirname(packagedExecutable()), '..', 'Info.plist')
				const listed = execFileSync('plutil', ['-p', plist], { encoding: 'utf8' })
				const named = /"CFBundleIconFile" => "([^"]+)"/.exec(listed)?.[1]
				expect(named, 'CFBundleIconFile').toMatch(/\.icns$/)
				expect(existsSync(join(resources, named ?? 'missing'))).toBe(true)
			}
		} finally {
			await app.close()
		}
	})

	test('The window is given the icon on Linux and Windows', async () => {
		test.skip(
			process.platform === 'darwin',
			'a macOS window has no icon: the Dock shows the one of the bundle (design D5)',
		)
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			// The shell names `<resources>/icon.png` for the windows of a package (apps/desktop/icon.ts):
			// that file is in the package and loads as a non-empty image, the one every window is given.
			const given = await app.evaluate(({ app: a, nativeImage }) => {
				const separator = process.platform === 'win32' ? '\\' : '/'
				const path = `${process.resourcesPath}${separator}icon.png`
				return { packaged: a.isPackaged, path, empty: nativeImage.createFromPath(path).isEmpty() }
			})
			expect(given.packaged).toBe(true)
			expect(existsSync(given.path), given.path).toBe(true)
			expect(given.empty).toBe(false)
		} finally {
			await app.close()
		}
	})

	test('The favicon comes from the application protocol', async () => {
		const { app, page, problems, requests } = await launchPackaged()
		try {
			await editorReady(page)
			// The page declares its favicon, at an address of the application protocol.
			const href = await page.evaluate(
				() => document.querySelector<HTMLLinkElement>('head link[rel~="icon"]')?.href ?? null,
			)
			expect(href, 'the icon link of the document').not.toBeNull()
			expect(href?.startsWith('app://ttufx/')).toBe(true)
			// Nothing the page requested is for a network address, and the policy did not change.
			expect(
				requests.filter((u) => !u.startsWith('app://ttufx/') && !u.startsWith('blob:')),
			).toEqual([])
			const policy = await page.evaluate(async () =>
				(await fetch('/')).headers.get('content-security-policy'),
			)
			expect(policy).toBe(POLICY_BEFORE_THE_CARDS)
			expect(problems).toEqual([])
		} finally {
			await app.close()
		}
	})
})

test.describe('The packaged app writes a PDF', () => {
	test('The packaged app writes a PDF of the presentation', async () => {
		const { app, page, requests } = await launchPackaged()
		const dialogs = await stubDialogs(app)
		try {
			await editorReady(page)
			// Two frames with the Frame tile, as the user draws them: the tile, then a click.
			const frames = page.locator('[data-part="frame"]')
			for (const position of [
				{ x: 200, y: 170 },
				{ x: 760, y: 470 },
			]) {
				const before = await frames.count()
				await page.getByTestId('palette-frame').click()
				await page.getByTestId('board').click({ position })
				await expect(frames).toHaveCount(before + 1)
			}
			await placeShape(page)
			const path = join(dialogs.dir, 'slides.pdf')
			await dialogs.answerSave(path)
			await page.getByTestId('export-button').click()
			await page.getByTestId('export-format-pdf').check()
			await page.getByTestId('export-scope-presentation').check()
			await page.getByTestId('export-confirm').click()
			await expect
				.poll(async () => {
					try {
						return (await readFile(path)).byteLength
					} catch {
						return 0
					}
				})
				.toBeGreaterThan(0)
			await expect(page.getByTestId('export-dialog')).toBeHidden()
			const pdf = readPdf(new Uint8Array(await readFile(path)))
			expect(pdf.header.startsWith('%PDF-')).toBe(true)
			expect(pdf.endsWithEof).toBe(true)
			expect(pdf.pages).toHaveLength(2)
			expect(requests.filter((u) => !u.startsWith('app://ttufx/'))).toEqual([])
		} finally {
			// The document is modified: closing asks Save, Don't Save or Cancel, and the stubbed
			// message box waits for its answer. Don't Save (button 1).
			await dialogs.answerMessageBox(1)
			await app.close()
			await dialogs.dispose()
		}
	})
})
