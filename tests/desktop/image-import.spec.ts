import { truncate, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileAlert, fixture, images, pictureOf, readDocument, readHistory } from '../e2e/helpers'
import { windowOpenedBy } from './helpers/app'
import { expect, test } from './helpers/session'

const IMAGE_FILTER = [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'svg'] }]

/** Writes the three fixture images in the folder of the test and returns their paths. */
async function writeFixtures(dir: string) {
	const paths = {
		png: join(dir, 'red.png'),
		jpeg: join(dir, 'blue.jpg'),
		svg: join(dir, 'green.svg'),
	}
	await writeFile(paths.png, fixture('red-200x100.png'))
	await writeFile(paths.jpeg, fixture('blue-300x200.jpg'))
	await writeFile(paths.svg, fixture('green-120x80.svg'))
	return paths
}

test.describe('The Import image button opens a chooser for images', () => {
	test('Desktop: The button opens the native dialog', async ({ start }) => {
		const s = await start()
		const paths = await writeFixtures(s.dialogs.dir)
		await s.dialogs.answerOpen([paths.png])
		// The button lives in the Facilitation tools group of the palette, not in the File group.
		await expect(s.page.getByTestId('file-group').getByTestId('palette-import-image')).toHaveCount(
			0,
		)
		await s.page
			.getByTestId('palette-group-facilitation')
			.getByTestId('palette-import-image')
			.click()
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		const [call] = await s.dialogs.openCalls()
		expect(call?.attached).toBe(true)
		await expect.poll(async () => (await images(s.page)).length).toBe(1)
	})
})

test.describe('Import image uses the native open dialog of the shell', () => {
	test('The dialog offers images and several files', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerOpen(null)
		await s.page.getByTestId('palette-import-image').click()
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		const [call] = await s.dialogs.openCalls()
		expect(call?.attached).toBe(true)
		expect(call?.filters).toEqual(IMAGE_FILTER)
		expect(call?.properties).toContain('multiSelections')
		expect(call?.title).toBe('Import image')
	})

	test('The chosen files become images', async ({ start }) => {
		const s = await start()
		const other = await windowOpenedBy(s.app, () => s.page.getByTestId('new-button').click())
		const paths = await writeFixtures(s.dialogs.dir)
		await s.dialogs.answerOpen([paths.png, paths.jpeg])
		await s.page.getByTestId('palette-import-image').click()
		await expect.poll(async () => (await images(s.page)).length).toBe(2)
		const found = await images(s.page)
		expect(found.map((i) => [i.w, i.h])).toEqual([
			[200, 100],
			[300, 200],
		])
		for (const image of found)
			await expect(pictureOf(s.page, image.id)).toHaveAttribute('data-state', 'loaded')
		// The other application, with its own windows, is unchanged.
		expect(await images(other)).toEqual([])
	})

	test('A canceled dialog changes nothing', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerOpen(null)
		const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
		await s.page.getByTestId('palette-import-image').click()
		await expect.poll(() => s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
		expect(await fileAlert(s.page)).toBeNull()
	})

	test('The page never receives a path', async ({ start }) => {
		const s = await start()
		const paths = await writeFixtures(s.dialogs.dir)
		await s.dialogs.answerOpen([paths.png])
		// What the page is given by the shell, read as the page reads it.
		const given = await s.page.evaluate(async () => {
			const answer = await window.ttufx?.openImages()
			return JSON.stringify(
				(answer ?? []).map((f) => ({ ...f, bytes: f.bytes ? f.bytes.byteLength : null })),
			)
		})
		const parsed = JSON.parse(given) as { name: string; bytes: number }[]
		expect(parsed).toEqual([{ name: 'red.png', bytes: fixture('red-200x100.png').length }])
		expect(given).not.toContain(s.dialogs.dir)
		expect(given).not.toMatch(/[\\/]/)
	})

	test('A file over 20 MiB is not read into the page', async ({ start }) => {
		const s = await start()
		const big = join(s.dialogs.dir, 'big.png')
		await writeFile(big, '')
		await truncate(big, 20 * 1024 * 1024 + 1)
		await s.dialogs.answerOpen([big])
		await s.page.getByTestId('palette-import-image').click()
		await expect(s.page.getByTestId('file-alert')).toHaveText(
			'big.png: The file is too large (over 20 MB).',
		)
		expect(await images(s.page)).toEqual([])
		await s.dialogs.answerOpen([big])
		const given = await s.page.evaluate(async () => {
			const answer = await window.ttufx?.openImages()
			return (answer ?? []).map((f) => ({ name: f.name, bytes: f.bytes, reason: f.reason }))
		})
		expect(given).toEqual([{ name: 'big.png', bytes: null, reason: 'tooLarge' }])
	})

	test('A file that cannot be read is reported', async ({ start }) => {
		const s = await start()
		const paths = await writeFixtures(s.dialogs.dir)
		await s.dialogs.answerOpen([join(s.dialogs.dir, 'gone.png'), paths.png])
		await s.page.getByTestId('palette-import-image').click()
		await expect.poll(async () => (await images(s.page)).length).toBe(1)
		await expect(s.page.getByTestId('file-alert')).toHaveText(
			'gone.png: This file is not a supported image.',
		)
	})

	test('A malformed call is ignored', async ({ start }) => {
		const s = await start()
		const paths = await writeFixtures(s.dialogs.dir)
		await s.dialogs.answerOpen([paths.png])
		const outcome = await s.page.evaluate(async () => {
			try {
				const call = window.ttufx?.openImages as unknown as (...args: unknown[]) => Promise<unknown>
				await call('/etc/passwd', { path: '/etc' })
				return 'answered'
			} catch {
				return 'refused'
			}
		})
		expect(outcome).toBe('refused')
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
	})
})

test.describe('The page may show images from its own blobs and from nowhere else', () => {
	test('An imported picture is drawn under the policy', async ({ start }) => {
		const s = await start()
		const paths = await writeFixtures(s.dialogs.dir)
		await s.page.evaluate(() => {
			const seen: string[] = []
			;(window as unknown as { violations: string[] }).violations = seen
			document.addEventListener('securitypolicyviolation', (e) =>
				seen.push(`${e.violatedDirective} ${e.blockedURI}`),
			)
		})
		await s.dialogs.answerOpen([paths.png, paths.svg])
		await s.page.getByTestId('palette-import-image').click()
		await expect.poll(async () => (await images(s.page)).length).toBe(2)
		for (const image of await images(s.page))
			await expect(pictureOf(s.page, image.id)).toHaveAttribute('data-state', 'loaded')
		const violations = await s.page.evaluate(
			() => (window as unknown as { violations: string[] }).violations,
		)
		expect(violations).toEqual([])
		expect(s.problems.filter((p) => /Content Security Policy|violat/i.test(p))).toEqual([])
	})

	test('Other image sources stay blocked', async ({ start }) => {
		const s = await start()
		const result = await s.page.evaluate(
			() =>
				new Promise<{ outcomes: Record<string, string>; violations: string[] }>((resolve) => {
					const violations: string[] = []
					document.addEventListener('securitypolicyviolation', (e) =>
						violations.push(`${e.violatedDirective} ${e.blockedURI}`),
					)
					const sources: Record<string, string> = {
						web: 'https://example.com/a.png',
						data: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',
						file: 'file:///etc/hosts.png',
					}
					const outcomes: Record<string, string> = {}
					for (const [name, src] of Object.entries(sources)) {
						const img = new Image()
						img.onload = () => {
							outcomes[name] = 'load'
						}
						img.onerror = () => {
							outcomes[name] = 'error'
						}
						img.src = src
					}
					setTimeout(() => resolve({ outcomes, violations }), 1500)
				}),
		)
		expect(result.outcomes).toEqual({ web: 'error', data: 'error', file: 'error' })
		// The policy reports the web and the data address. A file address from a page of the
		// application protocol is refused by Chromium before the policy is consulted, so it fails
		// to load without a report.
		expect(result.violations.map((v) => v.split(' ')[0])).toEqual(['img-src', 'img-src'])
		expect(result.violations.join(' ')).toContain('example.com')
		expect(result.violations.join(' ')).toContain('data')
	})

	test('The policy is widened for images only', async ({ start }) => {
		const s = await start()
		const policy = await s.page.evaluate(async () => {
			const response = await fetch(location.href)
			return response.headers.get('content-security-policy')
		})
		const directives = new Map(
			(policy ?? '').split(';').map((d) => {
				const [name = '', ...values] = d.trim().split(/\s+/)
				return [name, values] as const
			}),
		)
		expect(directives.get('img-src')).toEqual(["'self'", 'blob:'])
		expect(directives.get('default-src')).toEqual(["'none'"])
		expect(directives.get('script-src')).toEqual(["'self'", "'wasm-unsafe-eval'"])
		expect(directives.get('connect-src')).toEqual(["'self'"])
		expect(directives.get('font-src')).toEqual(["'self'"])
	})
})
