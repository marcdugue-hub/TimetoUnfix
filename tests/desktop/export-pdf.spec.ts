import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { basename, join } from 'node:path'
import type { Page } from '@playwright/test'
import {
	bar,
	chooseFrameRatio,
	click,
	currentPage,
	fixture,
	frame,
	freeText,
	images,
	make,
	NO_SHADOWS,
	pagedWithBackgrounds,
	pagesNamed,
	postIt,
	readCamera,
	readDocument,
	readHistory,
	readSlides,
	seed,
	selectedIds,
	setCamera,
	setProperties,
	slideButton,
	slideRow,
	switchPage,
	undo,
} from '../e2e/helpers'
import { isFill, readPdf } from './helpers/pdf'
import { expect, openThrough, type Session, test, writeDoc } from './helpers/session'

/** An SVG page of 1280 by 720 units holding one text. */
const svgPage = (text: string, extra = '') =>
	`<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">${extra}<text x="40" y="80" font-size="48">${text}</text></svg>`

/** Calls the PDF export function of the page, as the page does, and answers its result. */
async function callExportPdf(page: Page, pages: unknown, name: unknown): Promise<unknown> {
	return page.evaluate(
		async ([p, n]) => {
			const api = window.ttufx as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
			return api.exportPdf?.(p, n)
		},
		[pages, name] as const,
	)
}

/** The facts of the PDF file at a path. */
async function pdfAt(path: string) {
	return readPdf(new Uint8Array(await readFile(path)))
}

/** The windows of the shell other than the application's: none should be left or shown. */
async function watchWindows(
	s: Session,
): Promise<() => Promise<{ created: number; shown: number }>> {
	await s.app.evaluate(({ app }) => {
		const state = { created: 0, shown: 0 }
		;(globalThis as unknown as { __ttufxWindows: typeof state }).__ttufxWindows = state
		app.on('browser-window-created', (_event, win) => {
			state.created += 1
			win.on('show', () => {
				state.shown += 1
			})
			if (win.isVisible()) state.shown += 1
		})
	})
	return () =>
		s.app.evaluate(
			() =>
				(globalThis as unknown as { __ttufxWindows: { created: number; shown: number } })
					.__ttufxWindows,
		)
}

const SHELL = 'A PDF is printed by the shell from the pages the page built'

test.describe(SHELL, () => {
	test('Desktop: the shell prints one page per page given', async ({ start }) => {
		const s = await start()
		const path = join(s.dialogs.dir, 'two.pdf')
		await s.dialogs.answerSave(path)
		const answer = await callExportPdf(
			s.page,
			[
				{ svg: svgPage('First'), width: 960, height: 540 },
				{ svg: svgPage('Second'), width: 960, height: 540 },
			],
			'two.pdf',
		)
		expect(answer).toEqual({ name: 'two.pdf' })
		const pdf = await pdfAt(path)
		expect(pdf.header.startsWith('%PDF-')).toBe(true)
		expect(pdf.endsWithEof).toBe(true)
		expect(pdf.pages).toHaveLength(2)
		for (const page of pdf.pages) {
			expect(Math.abs(page.width - 960)).toBeLessThanOrEqual(1)
			expect(Math.abs(page.height - 540)).toBeLessThanOrEqual(1)
		}
		expect(pdf.pages[0]?.text).toContain('First')
		expect(pdf.pages[0]?.text).not.toContain('Second')
		expect(pdf.pages[1]?.text).toContain('Second')
	})

	test('Desktop: a PDF name without the extension gets it', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerSave(join(s.dialogs.dir, 'slides'))
		const answer = await callExportPdf(
			s.page,
			[{ svg: svgPage('One'), width: 960, height: 540 }],
			'Plan.pdf',
		)
		expect(answer).toEqual({ name: 'slides.pdf' })
		expect(await readdir(s.dialogs.dir)).toEqual(['slides.pdf'])
	})

	test('Desktop: the page never receives a path from a PDF export', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerSave(join(s.dialogs.dir, 'private.pdf'))
		const answer = await callExportPdf(
			s.page,
			[{ svg: svgPage('One'), width: 960, height: 540 }],
			'Plan.pdf',
		)
		expect(answer).toEqual({ name: 'private.pdf' })
		expect(JSON.stringify(answer)).not.toContain(s.dialogs.dir)
		expect(await readdir(s.dialogs.dir)).toEqual(['private.pdf'])
	})

	test('Desktop: the print window loads nothing from outside', async ({ start }) => {
		const s = await start()
		const requests: string[] = []
		const server = createServer((request, response) => {
			requests.push(request.url ?? '')
			response.end('')
		})
		await new Promise<void>((listening) => server.listen(0, '127.0.0.1', listening))
		try {
			const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
			const windows = await watchWindows(s)
			const path = join(s.dialogs.dir, 'outside.pdf')
			await s.dialogs.answerSave(path)
			const extra = `<style>@import url("${origin}/sheet.css");</style><image href="${origin}/picture.png" x="0" y="0" width="100" height="100"/>`
			const answer = await callExportPdf(
				s.page,
				[{ svg: svgPage('Inside', extra), width: 960, height: 540 }],
				'Plan.pdf',
			)
			expect(answer).toEqual({ name: 'outside.pdf' })
			const pdf = await pdfAt(path)
			expect(pdf.header.startsWith('%PDF-')).toBe(true)
			expect(pdf.pages).toHaveLength(1)
			expect(requests).toEqual([])
			expect((await windows()).shown).toBe(0)
			expect(
				await s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length),
			).toBe(1)
		} finally {
			await new Promise<void>((closed) => server.close(() => closed()))
		}
	})

	test('A malformed PDF export is refused', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerSave(join(s.dialogs.dir, 'bad.pdf'))
		const page = (svg: unknown, width: unknown = 960, height: unknown = 540) => ({
			svg,
			width,
			height,
		})
		const calls: [unknown, unknown][] = [
			[[], 'Plan.pdf'],
			[[page(5)], 'Plan.pdf'],
			[[page('<svg/>', 0)], 'Plan.pdf'],
			[[page('<svg/>', -5)], 'Plan.pdf'],
			[[page('<svg/>', 20_000)], 'Plan.pdf'],
			[[page('<svg/>', 'wide')], 'Plan.pdf'],
			[[page('<svg/>')], 'folder/Plan.pdf'],
			[[page('<svg/>')], 'Plan.svg'],
		]
		const results = await s.page.evaluate(async (list) => {
			const api = window.ttufx as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
			const out: string[] = []
			for (const [pages, name] of list) {
				try {
					await api.exportPdf?.(pages, name)
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		}, calls)
		expect(results).toEqual(Array(calls.length).fill('rejected'))
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
		expect(await readdir(s.dialogs.dir)).toEqual([])
	})

	test('The sender of a PDF export is checked', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerSave(join(s.dialogs.dir, 'foreign.pdf'))
		// The handler of the channel, called as Electron calls it, from a frame that is not the page of
		// the application: it must refuse before any dialog and write nothing.
		const answers = await s.app.evaluate(async ({ ipcMain }) => {
			const handlers = (
				ipcMain as unknown as {
					_invokeHandlers: Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>
				}
			)._invokeHandlers
			const handler = handlers.get('ttufx:export-pdf')
			if (!handler) throw new Error('no handler')
			const pages = [{ svg: '<svg xmlns="http://www.w3.org/2000/svg"/>', width: 960, height: 540 }]
			const frames = [
				{ parent: null, url: 'https://evil.example/' },
				{ parent: {}, url: 'app://ttufx/index.html' },
				null,
			]
			const out: string[] = []
			for (const senderFrame of frames) {
				try {
					await handler({ senderFrame, sender: {} }, pages, 'Plan.pdf')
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
})

/** The controls of the Export dialog that this change adds or reads. */
const pdfOption = (page: Page) => page.getByTestId('export-format-pdf')
const presentationOption = (page: Page) => page.getByTestId('export-scope-presentation')
const allPages = (page: Page) => page.getByTestId('export-all-pages')

/** Opens the Export dialog with its button. */
async function openExportDialog(page: Page): Promise<void> {
	await page.getByTestId('export-button').click()
	await page.getByTestId('export-dialog').waitFor()
}

const NEEDS = 'The PDF format needs the desktop application'

test.describe(NEEDS, () => {
	test('Desktop: the PDF format is enabled', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)] })
		await openExportDialog(s.page)
		await expect(pdfOption(s.page)).toBeEnabled()
		await s.page.locator('label', { has: pdfOption(s.page) }).hover()
		// Longer than the rest of a tooltip (400 ms): none shows.
		await s.page.waitForTimeout(800)
		await expect(s.page.getByRole('tooltip')).toHaveCount(0)
		await pdfOption(s.page).check()
		await expect(pdfOption(s.page)).toBeChecked()
	})
})

const OFFERS = 'The Export dialog offers the format, the scale, the background and the grid'

test.describe(OFFERS, () => {
	test('Desktop: the PDF format offers the Presentation scope', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 1600, 200, 300, 44),
			],
		})
		await openExportDialog(s.page)
		await expect(presentationOption(s.page)).toBeDisabled()
		await pdfOption(s.page).check()
		const formats = await s.page
			.locator('input[name="export-format"]')
			.evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value))
		expect(formats).toEqual(['svg', 'png', 'pdf'])
		await expect(s.page.getByTestId('export-format')).toContainText('SVG')
		await expect(s.page.getByTestId('export-format')).toContainText('PDF')
		await expect(presentationOption(s.page)).toBeEnabled()
		await expect(s.page.getByTestId('export-scale')).toHaveCount(0)
		await expect(allPages(s.page)).not.toBeChecked()
		await expect(allPages(s.page)).toBeDisabled()
	})

	test('Desktop: another format leaves the Presentation scope', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 1600, 200, 300, 44),
			],
		})
		await openExportDialog(s.page)
		await pdfOption(s.page).check()
		await presentationOption(s.page).check()
		await expect(presentationOption(s.page)).toBeChecked()
		await s.page.getByTestId('export-format-svg').check()
		await expect(s.page.getByTestId('export-scope-page')).toBeChecked()
		await expect(presentationOption(s.page)).toBeDisabled()
	})

	test('Desktop: a document without a slide disables the Presentation scope', async ({ start }) => {
		const s = await start()
		await seed(s.page, pagesNamed(['One', 'Two'], [[bar('C', undefined, 100, 200, 300, 44)], []]))
		await openExportDialog(s.page)
		await pdfOption(s.page).check()
		await expect(presentationOption(s.page)).toBeDisabled()
	})

	test('Desktop: the PDF format disables All pages', async ({ start }) => {
		const s = await start()
		await seed(
			s.page,
			pagesNamed(
				['One', 'Two'],
				[[bar('C', undefined, 100, 200, 300, 44)], [bar('D', undefined, 100, 200, 300, 44)]],
			),
		)
		await openExportDialog(s.page)
		await allPages(s.page).check()
		await pdfOption(s.page).check()
		await expect(allPages(s.page)).not.toBeChecked()
		await expect(allPages(s.page)).toBeDisabled()
		await s.page.getByTestId('export-format-svg').check()
		await expect(allPages(s.page)).toBeEnabled()
	})
})

/** The options of a PDF export through the dialog. */
interface PdfExport {
	scope?: 'page' | 'selection' | 'frame' | 'presentation'
	background?: boolean
	/** What the native save dialog answers: a path, or null to cancel. */
	answer: string | null
}

/** Opens the Export dialog of a page, chooses PDF and the scope, and presses Export. */
async function exportPdfThrough(s: Session, page: Page, opts: PdfExport): Promise<void> {
	await s.dialogs.answerSave(opts.answer)
	await openExportDialog(page)
	await pdfOption(page).check()
	if (opts.scope) await page.getByTestId(`export-scope-${opts.scope}`).check()
	if (opts.background === false) await page.getByTestId('export-background').click()
	await page.getByTestId('export-confirm').click()
	await page.getByTestId('export-dialog').waitFor({ state: 'hidden' })
}

/** Exports a PDF through the dialog and reads the file written. */
async function exportedPdf(s: Session, opts: Omit<PdfExport, 'answer'> & { name?: string } = {}) {
	const path = join(s.dialogs.dir, opts.name ?? 'out.pdf')
	await exportPdfThrough(s, s.page, { ...opts, answer: path })
	await expect.poll(async () => (await readdir(s.dialogs.dir)).includes(basename(path))).toBe(true)
	return pdfAt(path)
}

/** A size read in the file is the expected one within one point. */
function expectSize(page: { width: number; height: number } | undefined, w: number, h: number) {
	expect(Math.abs((page?.width ?? 0) - w), `width ${page?.width} for ${w}`).toBeLessThanOrEqual(1)
	expect(Math.abs((page?.height ?? 0) - h), `height ${page?.height} for ${h}`).toBeLessThanOrEqual(
		1,
	)
}

/** The title of the window of a page. */
async function windowTitle(s: Session, page: Page = s.page): Promise<string> {
	return (await s.app.browserWindow(page)).evaluate((w) => w.getTitle())
}

const DRAWN = 'A PDF holds the pages of its scope, drawn as the SVG export draws them'

test.describe(DRAWN, () => {
	test('Desktop: a PDF of the whole drawing has one page', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [bar('C', undefined, 100, 200, 300, 44), postIt('P', 500, 100, 200, 200, 'Alpha')],
		})
		const pdf = await exportedPdf(s)
		expect(pdf.header.startsWith('%PDF-')).toBe(true)
		expect(pdf.endsWithEof).toBe(true)
		expect(pdf.pages).toHaveLength(1)
		expect(pdf.pages[0]?.text).toContain('Alpha')
	})

	test('Desktop: a PDF of the selection holds the selection only', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [postIt('A', 100, 100, 200, 200, 'Alpha'), postIt('B', 500, 100, 200, 200, 'Beta')],
		})
		await setCamera(s.page, { x: 0, y: 0, zoom: 1 })
		await click(s.page, { x: 120, y: 280 })
		expect(await selectedIds(s.page)).toEqual(['A'])
		const pdf = await exportedPdf(s, { scope: 'selection' })
		expect(pdf.pages).toHaveLength(1)
		expect(pdf.pages[0]?.text).toContain('Alpha')
		expect(pdf.pages[0]?.text).not.toContain('Beta')
	})

	test('Desktop: a PDF of a frame holds the frame only', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				postIt('I', 100, 100, 200, 200, 'Inside'),
				postIt('W', 3000, 3000, 200, 200, 'Away'),
			],
		})
		const pdf = await exportedPdf(s, { scope: 'frame' })
		expect(pdf.pages).toHaveLength(1)
		expect(pdf.pages[0]?.text).toContain('Inside')
		expect(pdf.pages[0]?.text).not.toContain('Away')
		expect(pdf.pages[0]?.text).not.toContain('Intro')
	})

	test('Desktop: the text of the drawing is searchable in the PDF', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [
				{ ...postIt('P', 100, 100, 220, 120, 'Alpha'), font: 'lora', textColor: '#000000' },
				freeText('T', 100, 300, { text: 'Beta', w: 200 }),
			],
			settings: NO_SHADOWS,
		})
		const pdf = await exportedPdf(s)
		expect(pdf.pages[0]?.text).toContain('Alpha')
		expect(pdf.pages[0]?.text).toContain('Beta')
		expect(
			pdf.fonts.some((font) => /lora/i.test(font)),
			pdf.fonts.join(', '),
		).toBe(true)
	})

	test('Desktop: the background fills the page with the color of the board', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const on = await exportedPdf(s, { name: 'on.pdf' })
		const fills = on.pages[0]?.fills ?? []
		// The board colour is the first fill, then the Crew bar draws in its own colours.
		expect(fills.length).toBeGreaterThan(1)
		expect(isFill(fills[0] ?? [0, 0, 0], '#f2f2f2'), JSON.stringify(fills)).toBe(true)
		expect(fills.slice(1).some((fill) => !isFill(fill, '#f2f2f2'))).toBe(true)
		const off = await exportedPdf(s, { name: 'off.pdf', background: false })
		expect(off.pages[0]?.fills.some((fill) => isFill(fill, '#f2f2f2'))).toBe(false)
		expect(off.pages[0]?.fills.length).toBeGreaterThan(0)
	})

	test('Desktop: a canceled save dialog writes no PDF', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)] })
		const before = { doc: await readDocument(s.page), history: await readHistory(s.page) }
		const title = await windowTitle(s)
		await exportPdfThrough(s, s.page, { answer: null })
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 1 })
		expect(await readdir(s.dialogs.dir)).toEqual([])
		await expect(s.page.getByTestId('export-dialog')).toBeHidden()
		await expect(s.page.getByRole('alert')).toHaveCount(0)
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
		expect(await windowTitle(s)).toBe(title)
	})

	test('Desktop: a PDF export is not an undo step', async ({ start }) => {
		const s = await start()
		const id = await make(s.page, 'crewBar', { x: 300, y: 300 })
		expect(await selectedIds(s.page)).toEqual([id])
		const camera = await readCamera(s.page)
		const history = await readHistory(s.page)
		const pdf = await exportedPdf(s)
		expect(pdf.pages).toHaveLength(1)
		expect(await selectedIds(s.page)).toEqual([id])
		expect(await readCamera(s.page)).toEqual(camera)
		expect(await readHistory(s.page)).toEqual(history)
		await undo(s.page)
		await expect.poll(async () => (await readDocument(s.page)).shapes.length).toBe(0)
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 1 })
		await undo(s.page)
		expect((await readDocument(s.page)).shapes).toEqual([])
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 1 })
	})
})

const SIZE = 'The pages of a PDF have the size of their scope'

test.describe(SIZE, () => {
	test('Desktop: a frame of a 16:9 document gives a page of 960 by 540 points', async ({
		start,
	}) => {
		const s = await start()
		await seed(s.page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, w: 640, h: 360 }), postIt('P', 100, 100)],
		})
		const pdf = await exportedPdf(s, { scope: 'frame' })
		expect(pdf.pages).toHaveLength(1)
		expectSize(pdf.pages[0], 960, 540)
	})

	test('Desktop: a frame of a 4:3 document gives a page of 960 by 720 points', async ({
		start,
	}) => {
		const s = await start()
		await seed(s.page, { shapes: [frame({ id: 'F', x: 0, y: 0 }), postIt('P', 100, 100)] })
		await chooseFrameRatio(s.page, '4:3')
		const shape = (await readDocument(s.page)).shapes.find((f) => f.id === 'F')
		expect((shape?.w ?? 0) / (shape?.h ?? 1)).toBeCloseTo(4 / 3, 3)
		const pdf = await exportedPdf(s, { scope: 'frame' })
		expectSize(pdf.pages[0], 960, 720)
	})

	test('Desktop: the whole drawing gives a page of its box', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const pdf = await exportedPdf(s)
		expectSize(pdf.pages[0], 273, 81)
	})

	test('Desktop: a very large drawing is scaled down to the largest page', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [postIt('W', 0, 0, 200, 200, 'West'), postIt('E', 39_800, 0, 200, 200, 'East')],
			settings: NO_SHADOWS,
		})
		const pdf = await exportedPdf(s)
		// The box of the export: 32 units of margin around the two Post-its.
		const box = { w: 39_800 + 200 + 64, h: 200 + 64 }
		expectSize(pdf.pages[0], 14_400, (box.h * 14_400) / box.w)
		expect(pdf.pages[0]?.text).toContain('West')
		expect(pdf.pages[0]?.text).toContain('East')
	})
})

const NAMED = 'The PDF file is named after the document, the frame or the presentation'

test.describe(NAMED, () => {
	test('Desktop: the PDF of the whole drawing is named after the document', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)] })
		await setProperties(s.page, { title: 'Plan' })
		await exportedPdf(s)
		const [call] = await s.dialogs.saveCalls()
		expect(basename(call?.defaultPath ?? '')).toBe('Plan.pdf')
	})

	test('Desktop: the PDF of a frame is named after the document and the frame', async ({
		start,
	}) => {
		const s = await start()
		await seed(s.page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Q1/Q2: plan?' }), postIt('P', 100, 100)],
		})
		await setProperties(s.page, { title: 'Plan' })
		await exportedPdf(s, { scope: 'frame' })
		const [call] = await s.dialogs.saveCalls()
		expect(basename(call?.defaultPath ?? '')).toBe('Plan-Q1-Q2- plan-.pdf')
	})
})

const KEPT = 'The choices of the dialog are kept in the document'

test.describe(KEPT, () => {
	test('Desktop: a PDF export keeps the recorded format', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [bar('C', undefined, 100, 200, 300, 44)],
			export: { format: 'png', scale: 4, background: true, grid: false },
		})
		await exportedPdf(s, { background: false })
		await openExportDialog(s.page)
		await expect(s.page.getByTestId('export-format-png')).toBeChecked()
		await expect(s.page.getByTestId('export-scale-4')).toBeChecked()
		await expect(s.page.getByTestId('export-background')).toHaveAttribute('aria-checked', 'false')
		expect((await readDocument(s.page)).export).toEqual({
			format: 'png',
			scale: 4,
			background: false,
			grid: false,
		})
	})

	test('Desktop: a PDF export with the values it started with records nothing', async ({
		start,
	}) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)] })
		await exportedPdf(s)
		expect((await readDocument(s.page)).export).toBeUndefined()
	})
})

test.describe(SHELL, () => {
	test('Desktop: the save dialog offers a PDF', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'workshop.ttufx', {
			document: { shapes: [bar('C', undefined, 100, 200, 300, 44)] },
		})
		const opened = await openThrough(s, s.page, plan)
		await setProperties(opened, { title: 'Plan 2027' })
		const path = join(s.dialogs.dir, 'out.pdf')
		await exportPdfThrough(s, opened, { answer: path })
		await expect.poll(async () => (await readdir(s.dialogs.dir)).includes('out.pdf')).toBe(true)
		const calls = await s.dialogs.saveCalls()
		expect(calls).toHaveLength(1)
		expect(calls[0]?.attached).toBe(true)
		expect(calls[0]?.title).toBe('Export')
		expect(calls[0]?.filters).toEqual([{ name: 'PDF document', extensions: ['pdf'] }])
		expect(calls[0]?.defaultPath).toBe(join(s.dialogs.dir, 'Plan 2027.pdf'))
	})

	test('Desktop: the French save dialog of a PDF', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)], language: 'fr' })
		await exportedPdf(s)
		const [call] = await s.dialogs.saveCalls()
		expect(call?.title).toBe('Exporter')
		expect(call?.filters).toEqual([{ name: 'Document PDF', extensions: ['pdf'] }])
	})

	test('Desktop: a PDF that cannot be written is reported', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)] })
		const before = await readDocument(s.page)
		await exportPdfThrough(s, s.page, { answer: join(s.dialogs.dir, 'missing', 'plan.pdf') })
		await expect(s.page.getByRole('alert')).toHaveText(
			'TimeToUnfix.pdf: The export could not be written.',
		)
		await expect(s.page.getByTestId('export-dialog')).toBeHidden()
		expect(await s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(
			1,
		)
		expect(await readDocument(s.page)).toEqual(before)
		expect(await readdir(s.dialogs.dir)).toEqual([])
	})

	test('Desktop: a PDF export is not a save', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [bar('C', undefined, 100, 200, 300, 44)] })
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		await s.dialogs.answerSave(plan)
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await readdir(s.dialogs.dir)).includes('plan.ttufx')).toBe(true)
		const title = await windowTitle(s)
		expect(title).toContain('plan.ttufx')
		await exportPdfThrough(s, s.page, { answer: join(s.dialogs.dir, 'plan.pdf') })
		await expect.poll(async () => (await readdir(s.dialogs.dir)).includes('plan.pdf')).toBe(true)
		expect(await windowTitle(s)).toBe(title)
		expect(title).not.toContain('•')
		// A Save writes into plan.ttufx without asking again.
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await s.dialogs.counts()).save).toBe(2)
		const userData = await s.app.evaluate(({ app }) => app.getPath('userData'))
		const recent = await readFile(join(userData, 'recent.json'), 'utf8').catch(() => '')
		expect(recent).not.toContain('plan.pdf')
	})

	test('Desktop: a PDF export reports no policy violation', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [{ ...postIt('P', 100, 100, 220, 120, 'Alpha'), font: 'lora' }],
			settings: NO_SHADOWS,
		})
		const picture = join(s.dialogs.dir, 'red.png')
		await writeFile(picture, fixture('red-200x100.png'))
		await s.dialogs.answerOpen([picture])
		await s.page.getByTestId('palette-import-image').click()
		await expect.poll(async () => (await images(s.page)).length).toBe(1)
		const policy = () =>
			s.page.evaluate(async () =>
				(await fetch(location.href)).headers.get('content-security-policy'),
			)
		const before = await policy()
		expect(before).toContain("default-src 'none'")
		s.problems.length = 0
		const pdf = await exportedPdf(s, { name: 'policy.pdf' })
		expect(pdf.header.startsWith('%PDF-')).toBe(true)
		expect(s.problems.filter((p) => /Content Security Policy|Refused|violat/i.test(p))).toEqual([])
		expect(await policy()).toBe(before)
	})
})

/** Three frames "A", "B" and "C" on one page, created in that order, holding "One", "Two", "Three". */
const THREE_FRAMES = [
	frame({ id: 'A', x: 0, y: 0, name: 'A' }),
	frame({ id: 'B', x: 2000, y: 0, name: 'B' }),
	frame({ id: 'C', x: 4000, y: 0, name: 'C' }),
	postIt('P1', 100, 100, 200, 200, 'One'),
	postIt('P2', 2100, 100, 200, 200, 'Two'),
	postIt('P3', 4100, 100, 200, 200, 'Three'),
]

/** The texts of the pages of a PDF, each reduced to which of the words it holds. */
function wordsOfPages(pdf: { pages: { text: string }[] }, words: string[]): string[][] {
	return pdf.pages.map((page) => words.filter((word) => page.text.includes(word)))
}

const SLIDES = 'The Presentation scope gives one page per slide'

test.describe(SLIDES, () => {
	test('Desktop: three slides across two pages give three pages in the order of the sequence', async ({
		start,
	}) => {
		const s = await start()
		await seed(
			s.page,
			pagesNamed(
				['First', 'Second'],
				[
					[
						frame({ id: 'A', x: 0, y: 0, name: 'A' }),
						frame({ id: 'B', x: 2000, y: 0, name: 'B' }),
						postIt('P1', 100, 100, 200, 200, 'One'),
						postIt('P2', 2100, 100, 200, 200, 'Two'),
					],
					[frame({ id: 'C', x: 0, y: 0, name: 'C' }), postIt('P3', 100, 100, 200, 200, 'Three')],
				],
			),
		)
		const pdf = await exportedPdf(s, { scope: 'presentation' })
		expect(pdf.pages).toHaveLength(3)
		for (const page of pdf.pages) expectSize(page, 960, 540)
		expect(wordsOfPages(pdf, ['One', 'Two', 'Three'])).toEqual([['One'], ['Two'], ['Three']])
	})

	test('Desktop: an empty slide gives an empty page', async ({ start }) => {
		const s = await start()
		await seed(s.page, {
			shapes: [
				frame({ id: 'A', x: 0, y: 0, name: 'A' }),
				frame({ id: 'B', x: 2000, y: 0, name: 'B' }),
				postIt('P1', 100, 100, 200, 200, 'One'),
			],
		})
		const pdf = await exportedPdf(s, { scope: 'presentation' })
		expect(pdf.pages).toHaveLength(2)
		expect(pdf.pages[0]?.text).toContain('One')
		expect(pdf.pages[1]?.text.trim()).toBe('')
		expectSize(pdf.pages[1], 960, 540)
	})

	test('Desktop: exporting the presentation changes nothing', async ({ start }) => {
		const s = await start()
		await seed(
			s.page,
			pagesNamed(
				['First', 'Second'],
				[
					[frame({ id: 'A', x: 0, y: 0, name: 'A' }), postIt('P1', 100, 100, 200, 200, 'One')],
					[frame({ id: 'B', x: 0, y: 0, name: 'B' }), bar('C', undefined, 2000, 200, 300, 44)],
				],
			),
		)
		await switchPage(s.page, 'p2')
		await setCamera(s.page, { x: 1800, y: 0, zoom: 1.5 })
		await click(s.page, { x: 2100, y: 222 })
		expect(await selectedIds(s.page)).toEqual(['C'])
		const before = {
			doc: await readDocument(s.page),
			history: await readHistory(s.page),
			camera: await readCamera(s.page),
			title: await windowTitle(s),
		}
		const pdf = await exportedPdf(s, { scope: 'presentation' })
		expect(pdf.pages).toHaveLength(2)
		await expect(s.page.getByTestId('page-control')).toContainText('Second')
		expect(await selectedIds(s.page)).toEqual(['C'])
		expect(await readCamera(s.page)).toEqual(before.camera)
		expect(await readDocument(s.page)).toEqual(before.doc)
		expect(await readHistory(s.page)).toEqual(before.history)
		expect(await windowTitle(s)).toBe(before.title)
	})
})

test.describe(NAMED, () => {
	test('Desktop: the PDF of the presentation is named after the document', async ({ start }) => {
		const s = await start()
		// A page of frames only disables the Export button (spec `export`): each frame holds a Post-it.
		const slide = [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 100, 100)]
		await seed(s.page, { shapes: slide })
		await setProperties(s.page, { title: 'Plan' })
		await exportedPdf(s, { scope: 'presentation' })
		const french = await start()
		await seed(french.page, { shapes: slide, language: 'fr' })
		await exportedPdf(french, { scope: 'presentation' })
		expect(basename((await s.dialogs.saveCalls())[0]?.defaultPath ?? '')).toBe(
			'Plan-presentation.pdf',
		)
		expect(basename((await french.dialogs.saveCalls())[0]?.defaultPath ?? '')).toBe(
			'TimeToUnfix-presentation.pdf',
		)
	})
})

const SEQUENCE = 'The sequence gives the pages of the PDF of the presentation'

test.describe(SEQUENCE, () => {
	test('Desktop: a reordered sequence is the order of the PDF', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: THREE_FRAMES })
		await s.page.getByTestId('presentation-button').click()
		await s.page.getByTestId('presentation-panel').waitFor()
		await slideButton(s.page, 'C', 'up').click()
		await slideButton(s.page, 'C', 'up').click()
		const pdf = await exportedPdf(s, { scope: 'presentation' })
		expect(wordsOfPages(pdf, ['One', 'Two', 'Three'])).toEqual([['Three'], ['One'], ['Two']])
		await expect(s.page.getByTestId('presentation-panel')).toBeVisible()
		expect((await readSlides(s.page)).map((slide) => slide.name)).toEqual(['C', 'A', 'B'])
	})

	test('Desktop: an undone reorder gives back the order of the PDF', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: THREE_FRAMES })
		await s.page.getByTestId('presentation-button').click()
		await s.page.getByTestId('presentation-panel').waitFor()
		// One gesture reorders to C, A, B: the row of C dragged above the row of A.
		const target = await slideRow(s.page, 'A').boundingBox()
		const row = await slideRow(s.page, 'C').boundingBox()
		if (!target || !row) throw new Error('no rows')
		const x = row.x + 16
		const y = row.y + row.height / 2
		await s.page.mouse.move(x, y)
		await s.page.mouse.down()
		for (let i = 1; i <= 8; i++) await s.page.mouse.move(x, y + (target.y + 2 - y) * (i / 8))
		await s.page.mouse.up()
		await expect
			.poll(async () => (await readSlides(s.page)).map((slide) => slide.name))
			.toEqual(['C', 'A', 'B'])
		await undo(s.page)
		await expect
			.poll(async () => (await readSlides(s.page)).map((slide) => slide.name))
			.toEqual(['A', 'B', 'C'])
		const pdf = await exportedPdf(s, { scope: 'presentation' })
		expect(wordsOfPages(pdf, ['One', 'Two', 'Three'])).toEqual([['One'], ['Two'], ['Three']])
	})
})

const EMPTY_PAGE = 'The Export dialog opened on an empty page exports the other pages'

test.describe(EMPTY_PAGE, () => {
	/** The message the dialog shows while its choices give no file (change `export-empty-page`). */
	const emptyMessage = (page: Page) => page.getByTestId('export-empty-message')

	test('Desktop: a PDF of the empty page exports nothing', async ({ start }) => {
		const s = await start()
		await seed(s.page, pagesNamed(['A', 'B'], [[bar('C', undefined, 100, 200, 300, 44)], []]))
		await switchPage(s.page, 'p2')
		expect(await currentPage(s.page)).toBe('p2')
		await s.dialogs.answerSave(join(s.dialogs.dir, 'out.pdf'))
		await openExportDialog(s.page)
		await pdfOption(s.page).check()
		await expect(allPages(s.page)).not.toBeChecked()
		await expect(allPages(s.page)).toBeDisabled()
		await expect(presentationOption(s.page)).toBeDisabled()
		await expect(emptyMessage(s.page)).toHaveText('Nothing to export')
		await expect(s.page.getByTestId('export-confirm')).toBeDisabled()
		await s.page.getByTestId('export-confirm').click({ force: true })
		await s.page.waitForTimeout(500)
		expect(await s.dialogs.saveCalls()).toEqual([])
		expect(await readdir(s.dialogs.dir)).toEqual([])
		await expect(s.page.getByTestId('export-dialog')).toBeVisible()
	})

	test('Desktop: the presentation is exported from an empty page', async ({ start }) => {
		const s = await start()
		await seed(
			s.page,
			pagesNamed(
				['One', 'Two'],
				[
					[
						frame({ id: 'A', x: 0, y: 0, name: 'A' }),
						frame({ id: 'B', x: 2000, y: 0, name: 'B' }),
						postIt('P1', 100, 100, 200, 200, 'One'),
						postIt('P2', 2100, 100, 200, 200, 'Two'),
					],
					[],
				],
			),
		)
		await switchPage(s.page, 'p2')
		expect(await currentPage(s.page)).toBe('p2')
		const path = join(s.dialogs.dir, 'out.pdf')
		await s.dialogs.answerSave(path)
		await openExportDialog(s.page)
		await pdfOption(s.page).check()
		await presentationOption(s.page).check()
		await expect(emptyMessage(s.page)).toHaveCount(0)
		await expect(s.page.getByTestId('export-confirm')).toBeEnabled()
		await s.page.getByTestId('export-confirm').click()
		await s.page.getByTestId('export-dialog').waitFor({ state: 'hidden' })
		await expect.poll(async () => (await readdir(s.dialogs.dir)).includes('out.pdf')).toBe(true)
		const pdf = await pdfAt(path)
		expect(pdf.pages).toHaveLength(2)
		for (const page of pdf.pages) expectSize(page, 960, 540)
		expect(wordsOfPages(pdf, ['One', 'Two'])).toEqual([['One'], ['Two']])
		expect(await currentPage(s.page)).toBe('p2')
	})
})

const PAGE_COLOR = 'The Background of a file is the background color of its page'

test.describe(PAGE_COLOR, () => {
	test('Desktop: a PDF is filled with the color of its page', async ({ start }) => {
		const s = await start()
		await seed(
			s.page,
			pagedWithBackgrounds([bar('C', undefined, 100, 200, 300, 44)], [], ['#d6edfe'], {
				settings: NO_SHADOWS,
			}),
		)
		const pdf = await exportedPdf(s)
		const fills = pdf.pages[0]?.fills ?? []
		// The page colour is the first fill, before the Crew bar draws in its own colours.
		expect(fills.length).toBeGreaterThan(1)
		expect(isFill(fills[0] ?? [0, 0, 0], '#d6edfe'), JSON.stringify(fills)).toBe(true)
		expect(fills.some((fill) => isFill(fill, '#f2f2f2'))).toBe(false)
	})

	test('Desktop: each slide of the presentation PDF takes the color of its page', async ({
		start,
	}) => {
		const s = await start()
		const doc = pagesNamed(
			['First', 'Second'],
			[
				[frame({ id: 'A', x: 0, y: 0, name: 'A' }), postIt('P1', 100, 100, 200, 200, 'One')],
				[frame({ id: 'B', x: 0, y: 0, name: 'B' }), postIt('P2', 100, 100, 200, 200, 'Two')],
			],
		)
		await seed(s.page, {
			...doc,
			pages: (doc.pages ?? []).map((p, i) => (i === 0 ? { ...p, background: '#ffe2df' } : p)),
			presentation: ['B', 'A'],
			settings: NO_SHADOWS,
		})
		const pdf = await exportedPdf(s, { scope: 'presentation' })
		expect(pdf.pages).toHaveLength(2)
		expect(wordsOfPages(pdf, ['One', 'Two'])).toEqual([['Two'], ['One']])
		const first = pdf.pages[0]?.fills ?? []
		const second = pdf.pages[1]?.fills ?? []
		expect(isFill(first[0] ?? [0, 0, 0], '#f2f2f2'), JSON.stringify(first)).toBe(true)
		expect(isFill(second[0] ?? [0, 0, 0], '#ffe2df'), JSON.stringify(second)).toBe(true)
	})
})
