import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { bar, frame, pagesNamed, seed } from '../e2e/helpers'
import { readPdf } from './helpers/pdf'
import { expect, type Session, test } from './helpers/session'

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
