import { readdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { expect, test } from '@playwright/test'
import { editorReady, launchPackaged } from './helpers/app'

test.describe('The package carries the license notices', () => {
	test('Electron and Chromium notices are in the package', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			const where = await app.evaluate(() => ({
				exe: process.execPath,
				resources: process.resourcesPath,
				platform: process.platform,
			}))
			// Next to the executable; inside the application bundle on macOS (Contents/Resources).
			const dir = where.platform === 'darwin' ? where.resources : dirname(where.exe)
			const files = await readdir(dir)
			expect(files).toContain('LICENSE.electron.txt')
			expect(files).toContain('LICENSES.chromium.html')
		} finally {
			await app.close()
		}
	})

	test('Project and artwork notices are in the package', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			const resources = await app.evaluate(() => process.resourcesPath)
			const files = await readdir(resources)
			expect(files).toContain('LICENSE-MIT')
			expect(files).toContain('LICENSE-APACHE')
			// The notice of the artwork travels inside the page, which serves it as plain text.
			const served = await page.evaluate(async () => {
				const r = await fetch('/THIRD_PARTY_NOTICES')
				return { type: r.headers.get('content-type'), text: await r.text() }
			})
			expect(served.type).toBe('text/plain')
			expect(served.text).toContain('Fluent Emoji')
		} finally {
			await app.close()
		}
	})

	// The font families the package ships, declared once: each needs its SIL OFL notice.
	const BUNDLED_FONTS = ['Inter', 'Lora', 'Caveat', 'JetBrains Mono', 'Roboto', 'Selawik']

	test('The font notices are in the package', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			// Every @font-face of the loaded stylesheets, loaded yet or not.
			const declared = await page.evaluate(() => {
				const families = new Set<string>()
				for (const face of document.fonts) families.add(face.family.replace(/^["']|["']$/g, ''))
				return [...families].sort()
			})
			expect(declared).toEqual([...BUNDLED_FONTS].sort())
			const text = await page.evaluate(async () => {
				const r = await fetch('/THIRD_PARTY_NOTICES')
				return r.text()
			})
			for (const family of BUNDLED_FONTS) {
				expect(text).toContain(family)
			}
			// One SIL Open Font License notice per bundled font.
			expect(text.match(/SIL OPEN FONT LICENSE Version 1\.1/g)).toHaveLength(BUNDLED_FONTS.length)
		} finally {
			await app.close()
		}
	})

	test('The cards notice is in the package', async () => {
		const { app, page } = await launchPackaged()
		try {
			await editorReady(page)
			const text = await page.evaluate(async () => {
				const r = await fetch('/THIRD_PARTY_NOTICES')
				return r.text()
			})
			expect(text).toContain('Official unFIX cards')
			expect(text).toContain('M3K')
			expect(text).toContain('CC BY-NC-SA')
			expect(text).toMatch(/https:\/\/unfix\.com\//)
			expect(text).toMatch(/unchanged/)
		} finally {
			await app.close()
		}
	})
})
