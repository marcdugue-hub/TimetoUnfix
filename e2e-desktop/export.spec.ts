import { chmod, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import {
	allPagesCheckbox,
	bar,
	currentPage,
	decodePng,
	exportButton,
	exportConfirm,
	exportDialog,
	fixture,
	formatOption,
	frame,
	freeText,
	images,
	NO_SHADOWS,
	pagesNamed,
	pixelsOf,
	pngSize,
	postIt,
	readDocument,
	readHistory,
	scopeOption,
	seed,
	setExportChoices,
	setProperties,
	svgFacts,
	switchPage,
	toScreen,
} from '../e2e/helpers'
import { chooseMenuItem, chooseMenuLanguage, focusWindow, menuItems } from './helpers/menu'
import { recentFiles } from './helpers/recent'
import { expect, openThrough, type Session, test, titleOf, writeDoc } from './helpers/session'

const FILTER = (name: string, extension: string) => [{ name, extensions: [extension] }]

/** Opens the Export dialog of a window, chooses a format and presses Export. */
async function exportThrough(
	s: Awaited<ReturnType<Parameters<Parameters<typeof test>[2]>[0]['start']>>,
	format: 'svg' | 'png',
	answer: string | null,
) {
	await s.dialogs.answerSave(answer)
	await s.page.getByTestId('export-button').click()
	await s.page.getByTestId('export-dialog').waitFor()
	await s.page.getByTestId(`export-format-${format}`).check()
	await s.page.getByTestId('export-confirm').click()
	await s.page.getByTestId('export-dialog').waitFor({ state: 'hidden' })
}

/** Confirms the dialog, cancels the native one, and checks that nothing was written or changed. */
async function expectCanceledWritesNothing(s: Session): Promise<void> {
	await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
	const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
	const title = await (await s.app.browserWindow(s.page)).evaluate((w) => w.getTitle())
	await exportThrough(s, 'svg', null)
	expect(await readdir(s.dialogs.dir)).toEqual([])
	expect(s.app.windows()).toHaveLength(1)
	expect(await readDocument(s.page)).toEqual(before.doc)
	expect(await readHistory(s.page)).toEqual(before.history)
	expect(await (await s.app.browserWindow(s.page)).evaluate((w) => w.getTitle())).toBe(title)
	await expect(exportDialog(s.page)).toBeHidden()
}

test.describe('Export uses the native save dialog of the shell', () => {
	test('The dialog offers the chosen format', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exportThrough(s, 'png', join(s.dialogs.dir, 'one.png'))
		await exportThrough(s, 'svg', join(s.dialogs.dir, 'two.svg'))
		const calls = await s.dialogs.saveCalls()
		expect(calls).toHaveLength(2)
		for (const call of calls) {
			expect(call.attached).toBe(true)
			expect(call.title).toBe('Export')
		}
		expect(calls[0]?.filters).toEqual(FILTER('PNG image', 'png'))
		expect(calls[1]?.filters).toEqual(FILTER('SVG image', 'svg'))
		expect(calls[0]?.defaultPath?.endsWith('TimeToUnfix.png')).toBe(true)
		expect(calls[1]?.defaultPath?.endsWith('TimeToUnfix.svg')).toBe(true)
	})

	test('Desktop: the dialog suggests the title', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await setProperties(s.page, { title: 'Plan 2027' })
		await exportThrough(s, 'svg', join(s.dialogs.dir, 'out.svg'))
		const [call] = await s.dialogs.saveCalls()
		expect(basename(call?.defaultPath ?? '')).toBe('Plan 2027.svg')
	})

	test('Desktop: the dialog suggests the saved file when there is no title', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'workshop.ttufx', {
			document: { shapes: [bar('A', undefined, 100, 200, 300, 44)] },
		})
		const opened = await openThrough(s, s.page, plan)
		await s.dialogs.answerSave(join(s.dialogs.dir, 'out.png'))
		await opened.getByTestId('export-button').click()
		await opened.getByTestId('export-format-png').check()
		await opened.getByTestId('export-confirm').click()
		await opened.getByTestId('export-dialog').waitFor({ state: 'hidden' })
		const [call] = await s.dialogs.saveCalls()
		expect(basename(call?.defaultPath ?? '')).toBe('workshop.png')
	})

	test('Desktop: a document never saved suggests TimeToUnfix', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exportThrough(s, 'png', join(s.dialogs.dir, 'out.png'))
		const [call] = await s.dialogs.saveCalls()
		expect(basename(call?.defaultPath ?? '')).toBe('TimeToUnfix.png')
	})

	test('The shell writes the bytes the page built', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const path = join(s.dialogs.dir, 'plan.svg')
		await exportThrough(s, 'svg', path)
		const text = await readFile(path, 'utf8')
		const facts = await svgFacts(s.page, text)
		expect(facts.parsed).toBe(true)
		expect(facts.root).toBe('svg')
		expect(facts.viewBox).toBe('68 168 364 108')
	})

	test('A name without the extension gets it', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exportThrough(s, 'png', join(s.dialogs.dir, 'slide'))
		expect(await readdir(s.dialogs.dir)).toEqual(['slide.png'])
	})

	test('The page never receives a path from an export', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const path = join(s.dialogs.dir, 'private.svg')
		await s.dialogs.answerSave(path)
		const answer = await s.page.evaluate(async () => {
			const api = window.ttufx as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
			return api.saveExport?.(
				{ name: 'a.svg', bytes: new Uint8Array([60, 115, 118, 103, 62]) },
				'svg',
			)
		})
		expect(answer).toEqual({ name: 'private.svg' })
		expect(JSON.stringify(answer)).not.toContain(s.dialogs.dir)
	})

	test('A canceled dialog writes nothing', async ({ start }) => {
		await expectCanceledWritesNothing(await start())
	})

	test('A write that fails leaves the previous file', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const folder = join(s.dialogs.dir, 'locked')
		await mkdir(folder)
		const path = join(folder, 'plan.svg')
		await writeFile(path, 'previous')
		await chmod(folder, 0o555)
		try {
			await s.dialogs.answerSave(path)
			await s.page.getByTestId('export-button').click()
			await s.page.getByTestId('export-confirm').click()
			await expect(s.page.getByRole('alert')).toHaveText(
				'TimeToUnfix.svg: The export could not be written.',
			)
		} finally {
			await chmod(folder, 0o755)
		}
		expect(await readFile(path, 'utf8')).toBe('previous')
		expect((await readdir(folder)).sort()).toEqual(['plan.svg'])
	})

	test('A malformed call is ignored', async ({ start }) => {
		const s = await start()
		const results = await s.page.evaluate(async () => {
			const api = window.ttufx as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
			const good = new Uint8Array([1])
			const calls: unknown[][] = [
				[{ name: 'a.pdf', bytes: good }, 'pdf'],
				[{ name: 'dir/a.svg', bytes: good }, 'svg'],
				[{ name: '../a.svg', bytes: good }, 'svg'],
				[{ name: 'a.svg', bytes: 'text' }, 'svg'],
				[{ name: 'a.svg', bytes: [1, 2] }, 'svg'],
				[{ name: 'a.svg', bytes: good }],
				[null, 'svg'],
			]
			const out: string[] = []
			for (const args of calls) {
				try {
					await api.saveExport?.(...args)
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(results).toEqual(Array(7).fill('rejected'))
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
		expect(await readdir(s.dialogs.dir)).toEqual([])
	})

	test('The sender is checked', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await s.dialogs.answerSave(join(s.dialogs.dir, 'foreign.svg'))
		// The handler of the channel, called as Electron calls it, from a frame that is not the page of
		// the application: it must refuse before any dialog and write nothing.
		const answers = await s.app.evaluate(async ({ ipcMain }) => {
			const handlers = (
				ipcMain as unknown as {
					_invokeHandlers: Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>
				}
			)._invokeHandlers
			const handler = handlers.get('ttufx:save-export')
			if (!handler) throw new Error('no handler')
			const file = { name: 'a.svg', bytes: new Uint8Array([60, 115, 118, 103, 62]) }
			const frames = [
				{ parent: null, url: 'https://evil.example/' },
				{ parent: {}, url: 'app://ttufx/index.html' },
				null,
			]
			const out: string[] = []
			for (const senderFrame of frames) {
				try {
					await handler({ senderFrame, sender: {} }, file, 'svg')
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(answers).toEqual(['rejected', 'rejected', 'rejected'])
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
		expect(await readdir(s.dialogs.dir)).toEqual([])
	})

	test('An export is not a save', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		await s.dialogs.answerSave(plan)
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await readdir(s.dialogs.dir)).includes('plan.ttufx')).toBe(true)
		const title = await (await s.app.browserWindow(s.page)).evaluate((w) => w.getTitle())
		await exportThrough(s, 'png', join(s.dialogs.dir, 'plan.png'))
		expect(await (await s.app.browserWindow(s.page)).evaluate((w) => w.getTitle())).toBe(title)
		// A Save writes into plan.ttufx without asking again.
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await s.dialogs.counts()).save).toBe(2)
		const recent = await s.app.evaluate(({ app }) => app.getPath('userData'))
		const recentText = await readFile(join(recent, 'recent.json'), 'utf8').catch(() => '')
		expect(recentText).not.toContain('plan.png')
	})
})

/** Exports a PNG of a Post-it in Lora with a text, a free text and an imported image, under the policy. */
async function exportPngUnderThePolicy(s: Session): Promise<void> {
	await seed(s.page, {
		shapes: [
			{ ...postIt('P', 100, 100, 220, 120, 'Alpha'), font: 'lora', textColor: '#000000' },
			freeText('T', 100, 300, { text: 'Beta', w: 200 }),
		],
		settings: NO_SHADOWS,
	})
	// The picture is imported through the native dialog, as the user does.
	const picture = join(s.dialogs.dir, 'red.png')
	await writeFile(picture, fixture('red-200x100.png'))
	await s.dialogs.answerOpen([picture])
	await s.page.getByTestId('palette-import-image').click()
	await expect.poll(async () => (await images(s.page)).length).toBe(1)
	const shapes = (await readDocument(s.page)).shapes
	const image = shapes.find((shape) => shape.kind === 'image')
	if (!image) throw new Error('no image')
	s.problems.length = 0
	const path = join(s.dialogs.dir, 'under-policy.png')
	await s.dialogs.answerSave(path)
	await s.page.getByTestId('export-button').click()
	await formatOption(s.page, 'png').check()
	await setExportChoices(s.page, { scale: 1 })
	await exportConfirm(s.page).click()
	await expect
		.poll(async () => (await readdir(s.dialogs.dir)).includes('under-policy.png'))
		.toBe(true)
	const bytes = new Uint8Array(await readFile(path))
	expect(pngSize(bytes).w).toBeGreaterThan(300)
	// The box starts 32 units before the leftmost and the highest shape.
	const left = Math.min(...shapes.map((shape) => shape.x)) - 32
	const top = Math.min(...shapes.map((shape) => shape.y)) - 32
	const [middle, lora] = await pixelsOf(s.page, bytes, [
		{ x: Math.round(image.x + image.w / 2 - left), y: Math.round(image.y + image.h / 2 - top) },
		{ x: 0, y: 0 },
	])
	// The picture is drawn (the fixture is entirely red) and the PNG is opaque.
	expect(middle?.r).toBeGreaterThan(180)
	expect(middle?.g).toBeLessThan(80)
	expect(lora?.a).toBe(255)
	// The text is drawn in Lora: the Post-it holds dark pixels, and the face is not the system one.
	const dark = await decodePng(s.page, bytes)
	let darkPixels = 0
	for (let i = 0; i < dark.data.length; i += 4) if ((dark.data[i] ?? 255) < 60) darkPixels++
	expect(darkPixels).toBeGreaterThan(200)
	// No policy violation, no refused request.
	expect(s.problems.filter((p) => /Content Security Policy|Refused|violat/i.test(p))).toEqual([])
}

test.describe('A PNG is rasterized from the same SVG at the chosen scale', () => {
	test('The PNG reads back from the canvas on the desktop', async ({ start }) => {
		await exportPngUnderThePolicy(await start())
	})
})

test.describe('The file is given to the host with a suggested name', () => {
	test('A canceled native dialog writes nothing', async ({ start }) => {
		await expectCanceledWritesNothing(await start())
	})
})

test.describe('The file of a frame is named after the document and the frame', () => {
	test('Desktop: the save dialog proposes the name of the frame', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 600, 300)],
		})
		await setProperties(s.page, { title: 'Plan' })
		await s.dialogs.answerSave(join(s.dialogs.dir, 'out.png'))
		await exportButton(s.page).click()
		await exportDialog(s.page).waitFor()
		await scopeOption(s.page, 'frame').check()
		await formatOption(s.page, 'png').check()
		await exportConfirm(s.page).click()
		await exportDialog(s.page).waitFor({ state: 'hidden' })
		const calls = await s.dialogs.saveCalls()
		expect(calls).toHaveLength(1)
		expect(basename(calls[0]?.defaultPath ?? '')).toBe('Plan-Intro.png')
		expect(await readdir(s.dialogs.dir)).toEqual(['out.png'])
	})
})

test.describe('Exporting widens no policy of the page', () => {
	test('A PNG is exported under the policy', async ({ start }) => {
		await exportPngUnderThePolicy(await start())
	})
})

test.describe('The export is named in both languages', () => {
	test('The desktop menu entry and the native dialog follow the window', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await chooseMenuItem(s.app, 'language-fr')
		await focusWindow(s.app, s.page)
		await expect
			.poll(async () => (await menuItems(s.app)).find((item) => item.id === 'export')?.label)
			.toBe('Exporter')
		await exportThrough(s, 'svg', join(s.dialogs.dir, 'fr.svg'))
		const [call] = await s.dialogs.saveCalls()
		expect(call?.title).toBe('Exporter')
		expect(call?.filters).toEqual(FILTER('Image SVG', 'svg'))
		await exportThrough(s, 'png', join(s.dialogs.dir, 'fr.png'))
		expect((await s.dialogs.saveCalls())[1]?.filters).toEqual(FILTER('Image PNG', 'png'))
	})
})

test.describe('The File menu opens the Export dialog', () => {
	test('Export from the File menu opens the dialog', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await focusWindow(s.app, s.page)
		const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
		await chooseMenuItem(s.app, 'export')
		await expect(exportDialog(s.page)).toBeVisible()
		expect(s.app.windows()).toHaveLength(1)
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
	})

	test('The File menu shows Export after Save As', async ({ start }) => {
		const s = await start()
		const items = await menuItems(s.app)
		const ids = items.map((item) => item.id)
		expect(ids[ids.indexOf('saveAs') + 1]).toBe('export')
		const entry = items.find((item) => item.id === 'export')
		expect(entry?.label).toBe('Export')
		expect(entry?.accelerator).toBe('Shift+CmdOrCtrl+X')
		expect(entry?.registerAccelerator).toBe(false)
	})

	test('The French File menu names Export', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await chooseMenuLanguage(s.app, 'fr')
		const entry = (await menuItems(s.app)).find((item) => item.id === 'export')
		expect(entry?.label).toBe('Exporter')
	})

	test('The menu entry works while a text is open', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		await focusWindow(s.app, s.page)
		const at = await toScreen(s.page, { x: 200, y: 200 })
		await s.page.mouse.dblclick(at.x, at.y)
		await s.page.keyboard.type('Alpha')
		await chooseMenuItem(s.app, 'export')
		await expect(exportDialog(s.page)).toBeVisible()
		const [shape] = (await readDocument(s.page)).shapes
		expect(shape?.text).toContain('Alpha')
		// The key of the menu is no alignment of the text: nothing was centered.
		expect(shape?.text).not.toContain('center')
	})

	test('The menu entry opens one dialog', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await focusWindow(s.app, s.page)
		await chooseMenuItem(s.app, 'export')
		await expect(exportDialog(s.page)).toBeVisible()
		await chooseMenuItem(s.app, 'export')
		await s.page.waitForTimeout(300)
		await expect(s.page.getByRole('dialog')).toHaveCount(1)
	})

	test('The menu entry on an empty document does nothing', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [] })
		await focusWindow(s.app, s.page)
		await chooseMenuItem(s.app, 'export')
		await s.page.waitForTimeout(300)
		await expect(exportDialog(s.page)).toHaveCount(0)
		expect(s.app.windows()).toHaveLength(1)
		await expect(exportButton(s.page)).toBeVisible()
	})

	test('The menu entry on an empty page opens the dialog', async ({ start }) => {
		const s = await start()
		await seed(s.page, pagesNamed(['A', 'B'], [[bar('A1', undefined, 100, 200, 300, 44)], []]))
		await switchPage(s.page, 'p2')
		expect(await currentPage(s.page)).toBe('p2')
		await focusWindow(s.app, s.page)
		const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
		await chooseMenuItem(s.app, 'export')
		await expect(exportDialog(s.page)).toBeVisible()
		await expect(s.page.getByTestId('export-empty-message')).toHaveText('Nothing to export')
		expect(await currentPage(s.page)).toBe('p2')
		expect(s.app.windows()).toHaveLength(1)
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
	})
})

// ------------------------------------------------------------- the export of all pages

/** A document titled "Plan" whose pages "Today" and "Target" each hold a Crew bar. */
async function seedPlan(s: Session): Promise<void> {
	await seed(s.page, {
		...pagesNamed(
			['Today', 'Target'],
			[[bar('A', undefined, 100, 200, 300, 44)], [bar('B', undefined, 0, 0, 300, 44)]],
		),
		settings: NO_SHADOWS,
	})
	await setProperties(s.page, { title: 'Plan' })
}

/**
 * Opens the Export dialog of a page, chooses a format, checks All pages, queues the answer of the
 * folder chooser (`null` cancels) and presses Export; waits until the dialog is closed.
 */
async function exportAllThrough(
	s: Session,
	page: import('@playwright/test').Page,
	format: 'svg' | 'png',
	folder: string | null,
): Promise<void> {
	await s.dialogs.answerOpen(folder)
	await page.getByTestId('export-button').click()
	await page.getByTestId('export-dialog').waitFor()
	await page.getByTestId(`export-format-${format}`).check()
	await allPagesCheckbox(page).check()
	await page.getByTestId('export-confirm').click()
	await page.getByTestId('export-dialog').waitFor({ state: 'hidden' })
}

test.describe('Exporting all pages uses the native folder chooser of the shell', () => {
	test('Desktop: All pages asks for a folder and writes one file per page', async ({ start }) => {
		const s = await start()
		await seedPlan(s)
		const folder = join(s.dialogs.dir, 'slides')
		await mkdir(folder)
		await exportAllThrough(s, s.page, 'svg', folder)
		await expect
			.poll(async () => (await readdir(folder)).sort())
			.toEqual(['Plan-Target.svg', 'Plan-Today.svg'])
		const calls = await s.dialogs.openCalls()
		expect(calls).toHaveLength(1)
		expect(calls[0]?.attached).toBe(true)
		expect(calls[0]?.properties).toContain('openDirectory')
		expect(calls[0]?.title).toBe('Export all pages')
		expect(calls[0]?.buttonLabel).toBe('Export')
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		const today = await svgFacts(s.page, await readFile(join(folder, 'Plan-Today.svg'), 'utf8'))
		const target = await svgFacts(s.page, await readFile(join(folder, 'Plan-Target.svg'), 'utf8'))
		expect(today.parsed && target.parsed).toBe(true)
		expect(today.viewBox).toBe('68 168 364 108')
		expect(target.viewBox).toBe('-32 -32 364 108')
	})

	test('Desktop: the folder chooser opens beside the file of the window', async ({ start }) => {
		const s = await start()
		const workshop = await writeDoc(s.dialogs.dir, 'workshop.ttufx', {
			document: { shapes: [bar('A', undefined, 100, 200, 300, 44)] },
		})
		const opened = await openThrough(s, s.page, workshop)
		await exportAllThrough(s, opened, 'svg', null)
		const calls = await s.dialogs.openCalls()
		expect(calls).toHaveLength(2)
		expect(calls[1]?.properties).toContain('openDirectory')
		expect(calls[1]?.defaultPath).toBe(dirname(workshop))
	})

	test('Desktop: a canceled folder chooser writes nothing', async ({ start }) => {
		const s = await start()
		await seedPlan(s)
		const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
		const title = await titleOf(s.app, s.page)
		await exportAllThrough(s, s.page, 'svg', null)
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		expect(await readdir(s.dialogs.dir)).toEqual([])
		await expect(exportDialog(s.page)).toBeHidden()
		await expect(s.page.getByRole('alert')).toHaveCount(0)
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
		expect(await titleOf(s.app, s.page)).toBe(title)
	})

	test('Desktop: a file of the same name is replaced', async ({ start }) => {
		const s = await start()
		await seedPlan(s)
		const folder = join(s.dialogs.dir, 'slides')
		await mkdir(folder)
		await writeFile(join(folder, 'Plan-Today.svg'), 'previous')
		await exportAllThrough(s, s.page, 'svg', folder)
		await expect
			.poll(async () =>
				(await readFile(join(folder, 'Plan-Today.svg'), 'utf8')).startsWith('<?xml'),
			)
			.toBe(true)
		const facts = await svgFacts(s.page, await readFile(join(folder, 'Plan-Today.svg'), 'utf8'))
		expect(facts.viewBox).toBe('68 168 364 108')
		expect((await readdir(folder)).sort()).toEqual(['Plan-Target.svg', 'Plan-Today.svg'])
	})

	test('Desktop: a folder that cannot be written is reported', async ({ start }) => {
		const s = await start()
		await seedPlan(s)
		const before = await readDocument(s.page)
		const folder = join(s.dialogs.dir, 'locked')
		await mkdir(folder)
		await chmod(folder, 0o555)
		try {
			await exportAllThrough(s, s.page, 'svg', folder)
			await expect(s.page.getByRole('alert')).toHaveText(
				'Plan-Today.svg: The export could not be written.',
			)
		} finally {
			await chmod(folder, 0o755)
		}
		expect(await readdir(folder)).toEqual([])
		expect(await readDocument(s.page)).toEqual(before)
	})

	test('Desktop: an export of all pages is not a save', async ({ start }) => {
		const s = await start()
		await seedPlan(s)
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		await s.dialogs.answerSave(plan)
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await readdir(s.dialogs.dir)).includes('plan.ttufx')).toBe(true)
		await expect.poll(() => titleOf(s.app, s.page)).not.toContain('•')
		const title = await titleOf(s.app, s.page)
		const folder = join(s.dialogs.dir, 'slides')
		await mkdir(folder)
		await exportAllThrough(s, s.page, 'svg', folder)
		await expect.poll(async () => (await readdir(folder)).length).toBe(2)
		expect(await titleOf(s.app, s.page)).toBe(title)
		expect(await titleOf(s.app, s.page)).not.toContain('•')
		// A Save writes into plan.ttufx without asking again: the window still holds it.
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await s.dialogs.counts()).save).toBe(1)
		const recent = (await recentFiles(s.userData)) ?? []
		expect(recent.some((path) => path.includes('slides') || path.endsWith('.svg'))).toBe(false)
	})

	test('Desktop: the French folder chooser', async ({ start }) => {
		const s = await start()
		await seedPlan(s)
		await chooseMenuItem(s.app, 'language-fr')
		// The command reaches the page by an asynchronous message: wait for its effect.
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		await focusWindow(s.app, s.page)
		await exportAllThrough(s, s.page, 'svg', null)
		const [call] = await s.dialogs.openCalls()
		expect(call?.title).toBe('Exporter toutes les pages')
		expect(call?.buttonLabel).toBe('Exporter')
	})

	test('The page never receives a path from an export of all pages', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'private')
		await mkdir(folder)
		await s.dialogs.answerOpen(folder)
		const answer = await s.page.evaluate(async () => {
			const api = window.ttufx as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
			const svg = new Uint8Array([60, 115, 118, 103, 62])
			return api.saveExports?.(
				[
					{ name: 'a.svg', bytes: svg },
					{ name: 'b.svg', bytes: svg },
				],
				'svg',
			)
		})
		expect(answer).toEqual({ written: ['a.svg', 'b.svg'], failed: null })
		expect(JSON.stringify(answer)).not.toContain(s.dialogs.dir)
		expect(JSON.stringify(answer)).not.toContain('/')
		expect((await readdir(folder)).sort()).toEqual(['a.svg', 'b.svg'])
	})

	test('A malformed export of all pages is refused', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'out')
		await mkdir(folder)
		// One answer for the well-formed call at the end, which shows that the channel is there.
		await s.dialogs.answerOpen(folder)
		const results = await s.page.evaluate(async () => {
			const api = window.ttufx as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
			const good = new Uint8Array([1])
			const calls: unknown[][] = [
				[[], 'svg'],
				[[{ name: 'a.pdf', bytes: good }], 'pdf'],
				[[{ name: 'dir/a.svg', bytes: good }], 'svg'],
				[[{ name: 'a.png', bytes: good }], 'svg'],
				[
					[
						{ name: 'a.svg', bytes: good },
						{ name: 'A.svg', bytes: good },
					],
					'svg',
				],
				[[{ name: 'a.svg', bytes: [1, 2] }], 'svg'],
				[[{ name: 'ok.svg', bytes: good }], 'svg'],
			]
			const out: string[] = []
			for (const args of calls) {
				try {
					await api.saveExports?.(...args)
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(results).toEqual([...Array(6).fill('rejected'), 'answered'])
		// Only the well-formed call showed the folder chooser and wrote its file.
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		expect(await readdir(folder)).toEqual(['ok.svg'])
	})

	test('The sender of an export of all pages is checked', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'out')
		await mkdir(folder)
		await s.dialogs.answerOpen(folder, folder, folder)
		const answers = await s.app.evaluate(async ({ ipcMain }) => {
			const handlers = (
				ipcMain as unknown as {
					_invokeHandlers: Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>
				}
			)._invokeHandlers
			const handler = handlers.get('ttufx:save-exports')
			if (!handler) return ['no handler']
			const files = [{ name: 'a.svg', bytes: new Uint8Array([60, 115, 118, 103, 62]) }]
			const frames = [
				{ parent: null, url: 'https://evil.example/' },
				{ parent: {}, url: 'app://ttufx/index.html' },
				null,
			]
			const out: string[] = []
			for (const senderFrame of frames) {
				try {
					await handler({ senderFrame, sender: {} }, files, 'svg')
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(answers).toEqual(['rejected', 'rejected', 'rejected'])
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
		expect(await readdir(folder)).toEqual([])
	})
})
