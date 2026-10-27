import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { readTtufx } from '../e2e/helpers/files'
import { stubDialogs } from '../e2e-desktop/helpers/dialogs'
import pkg from '../package.json' with { type: 'json' }
import { editorReady, launchPackaged, packagedExecutable } from './helpers/app'

/**
 * Places a Fully Integrated Base on the board the way a user does (choose the tile, click the
 * board) and waits for it to appear. A new board is not empty, so the count before is read first.
 */
async function placeShape(page: Page): Promise<number> {
	const shapes = page.locator('[data-shape-id]')
	const before = await shapes.count()
	await page.getByTestId('palette-baseStronglyAligned').click()
	await page.getByTestId('board').click({ position: { x: 700, y: 450 } })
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
			expect(identity).toEqual({ name: 'unFIX board', version: pkg.version, packaged: true })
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
		expect(text).toContain('unFIX board document')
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
			expect(items.filter((i) => i.label === 'View')).toEqual([])
		} finally {
			await app.close()
		}
	})
})
