import { readFile } from 'node:fs/promises'
import { type Download, expect, type Page } from '@playwright/test'
import type { ExportFormat, Settings } from '../../../apps/editor/src/core-pkg/board'
import { isMac } from './editor'
import type { SavedFile } from './files'

/** The Export button of the File group, the dialog it opens and the controls of the dialog. */
export const exportButton = (page: Page) => page.getByTestId('export-button')
export const exportDialog = (page: Page) => page.getByTestId('export-dialog')
export const formatOption = (page: Page, format: ExportFormat) =>
	page.getByTestId(`export-format-${format}`)
export const scaleOption = (page: Page, scale: 1 | 2 | 4) =>
	page.getByTestId(`export-scale-${scale}`)
export const scaleGroup = (page: Page) => page.getByTestId('export-scale')
export const backgroundToggle = (page: Page) => page.getByTestId('export-background')
export const gridToggleOfExport = (page: Page) => page.getByTestId('export-grid')
export const exportSize = (page: Page) => page.getByTestId('export-size')
export const exportMessage = (page: Page) => page.getByTestId('export-message')
export const exportConfirm = (page: Page) => page.getByTestId('export-confirm')
export const exportCancel = (page: Page) => page.getByTestId('export-cancel')
/** The All pages checkbox of the dialog (change `pages-export`). */
export const allPagesCheckbox = (page: Page) => page.getByTestId('export-all-pages')

/** The settings of a document with the shadows off, so that the box of the export is the shapes' own. */
export const NO_SHADOWS: Settings = {
	nonOverlap: true,
	memberNonOverlap: true,
	scaleMembers: true,
	shadows: false,
	grid: false,
	snap: false,
	guides: true,
}

/** The four choices of the dialog. */
export interface ExportChoices {
	format: ExportFormat
	scale: 1 | 2 | 4
	background: boolean
	grid: boolean
}

/** Opens the Export dialog with the button. */
export async function openExport(page: Page): Promise<void> {
	await exportButton(page).click()
	await exportDialog(page).waitFor()
}

/** The shortcut that exports: Cmd+Shift+X on macOS, Ctrl+Shift+X elsewhere. */
export async function exportShortcut(page: Page): Promise<void> {
	await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+Shift+x`)
}

/** Sets the controls of the open dialog to the given choices (only what the given choices name). */
export async function setExportChoices(page: Page, choices: Partial<ExportChoices>): Promise<void> {
	if (choices.format) await formatOption(page, choices.format).check()
	if (choices.scale) await scaleOption(page, choices.scale).check()
	for (const [toggle, wanted] of [
		[backgroundToggle(page), choices.background],
		[gridToggleOfExport(page), choices.grid],
	] as const) {
		if (wanted === undefined) continue
		const on = (await toggle.getAttribute('aria-checked')) === 'true'
		if (on !== wanted) await toggle.click()
	}
}

/** Presses Export in the open dialog and captures what the web host downloads. */
export async function confirmExport(page: Page): Promise<SavedFile> {
	const download = page.waitForEvent('download')
	await exportConfirm(page).click()
	const d = await download
	const path = await d.path()
	return { name: d.suggestedFilename(), bytes: new Uint8Array(await readFile(path)) }
}

/**
 * Presses Export in the open dialog and collects the `count` files the web host downloads, in the
 * order of the downloads (change `pages-export`), then checks that no further download comes
 * within a short wait.
 */
export async function confirmExportAll(page: Page, count: number): Promise<SavedFile[]> {
	const downloads: Download[] = []
	const listener = (d: Download) => downloads.push(d)
	page.on('download', listener)
	try {
		await exportConfirm(page).click()
		await expect.poll(() => downloads.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(count)
		// The web host spaces its downloads by 100 ms: a quiet second means no other file comes.
		await page.waitForTimeout(1_000)
		expect(downloads.map((d) => d.suggestedFilename())).toHaveLength(count)
	} finally {
		page.off('download', listener)
	}
	return Promise.all(
		downloads.map(async (d) => ({
			name: d.suggestedFilename(),
			bytes: new Uint8Array(await readFile(await d.path())),
		})),
	)
}

/** Opens the dialog, sets the choices, confirms, and returns the downloaded file. */
export async function exportAs(
	page: Page,
	choices: Partial<ExportChoices> = {},
): Promise<SavedFile> {
	await openExport(page)
	await setExportChoices(page, choices)
	return confirmExport(page)
}

/** The text of a downloaded SVG. */
export const svgText = (file: SavedFile): string => Buffer.from(file.bytes).toString('utf8')

/** What the tests read in an SVG file, parsed in the page with `DOMParser` (as XML). */
export interface SvgFacts {
	parsed: boolean
	root: string
	viewBox: string | null
	width: string | null
	height: string | null
	/** The tag names of the children of the root, in order. */
	children: string[]
}

export async function svgFacts(page: Page, text: string): Promise<SvgFacts> {
	return page.evaluate((source) => {
		const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
		const root = doc.documentElement
		return {
			parsed: doc.getElementsByTagName('parsererror').length === 0,
			root: root.localName,
			viewBox: root.getAttribute('viewBox'),
			width: root.getAttribute('width'),
			height: root.getAttribute('height'),
			children: [...root.children].map((c) => c.localName),
		}
	}, text)
}

/** One element of a parsed SVG: its tag, its attributes and its text. */
export interface SvgNode {
	tag: string
	attrs: Record<string, string>
	text: string
}

/** The elements of a file that match a CSS selector, in document order. */
export async function svgQuery(page: Page, text: string, selector: string): Promise<SvgNode[]> {
	return page.evaluate(
		([source, css]) => {
			const doc = new DOMParser().parseFromString(source as string, 'image/svg+xml')
			return [...doc.querySelectorAll(css as string)].map((el) => ({
				tag: el.localName,
				attrs: Object.fromEntries([...el.attributes].map((a) => [a.name, a.value])),
				text: el.textContent ?? '',
			}))
		},
		[text, selector],
	)
}

/** The width and the height of a PNG file, read from its header. */
export function pngSize(bytes: Uint8Array): { w: number; h: number } {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	return { w: view.getUint32(16), h: view.getUint32(20) }
}

export const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** The RGBA of pixels of a PNG file, decoded in the page. */
export async function pixelsOf(
	page: Page,
	bytes: Uint8Array,
	points: { x: number; y: number }[],
): Promise<{ r: number; g: number; b: number; a: number }[]> {
	return page.evaluate(
		async ([data, at]) => {
			const blob = new Blob([new Uint8Array(data as number[])], { type: 'image/png' })
			const bitmap = await createImageBitmap(blob)
			const canvas = document.createElement('canvas')
			canvas.width = bitmap.width
			canvas.height = bitmap.height
			const context = canvas.getContext('2d')
			if (!context) throw new Error('no 2d context')
			context.drawImage(bitmap, 0, 0)
			return (at as { x: number; y: number }[]).map((p) => {
				const [r, g, b, a] = context.getImageData(p.x, p.y, 1, 1).data
				return { r: r ?? 0, g: g ?? 0, b: b ?? 0, a: a ?? 0 }
			})
		},
		[Array.from(bytes), points] as const,
	)
}

/** The whole decoded image of a PNG file, as RGBA rows, for the tests that look for a pixel. */
export async function decodePng(
	page: Page,
	bytes: Uint8Array,
): Promise<{ w: number; h: number; data: number[] }> {
	return page.evaluate(async (data) => {
		const blob = new Blob([new Uint8Array(data)], { type: 'image/png' })
		const bitmap = await createImageBitmap(blob)
		const canvas = document.createElement('canvas')
		canvas.width = bitmap.width
		canvas.height = bitmap.height
		const context = canvas.getContext('2d')
		if (!context) throw new Error('no 2d context')
		context.drawImage(bitmap, 0, 0)
		return {
			w: bitmap.width,
			h: bitmap.height,
			data: Array.from(context.getImageData(0, 0, bitmap.width, bitmap.height).data),
		}
	}, Array.from(bytes))
}

/** A decoded PNG, as `decodePng` gives it. */
export interface DecodedPng {
	w: number
	h: number
	data: number[]
}

/**
 * A reader of the pixel of a decoded PNG at a point given in document units (change
 * `png-turned-image`): `box` is the box of the file in document units (its view box, or the frame
 * of a Frame export), and the scale is the width of the file over the width of the box.
 */
export function pixelReader(
	image: DecodedPng,
	box: { x: number; y: number; w: number; h: number },
): (p: { x: number; y: number }) => { r: number; g: number; b: number } {
	const sx = image.w / box.w
	const sy = image.h / box.h
	return (p) => {
		const x = Math.floor((p.x - box.x) * sx)
		const y = Math.floor((p.y - box.y) * sy)
		const i = (y * image.w + x) * 4
		return { r: image.data[i] ?? -1, g: image.data[i + 1] ?? -1, b: image.data[i + 2] ?? -1 }
	}
}

/** The view box of an exported SVG file, as a rectangle in document units. */
export async function viewBoxOfFile(
	page: Page,
	file: SavedFile,
): Promise<{ x: number; y: number; w: number; h: number }> {
	const [x = 0, y = 0, w = 0, h = 0] = ((await svgFacts(page, svgText(file))).viewBox ?? '')
		.split(' ')
		.map(Number)
	return { x, y, w, h }
}

/** The Scope choices of the Export dialog (spec `export`, change `frames`). */
export type ExportScope = 'page' | 'selection' | 'frame'
export const scopeOption = (page: Page, scope: ExportScope) =>
	page.getByTestId(`export-scope-${scope}`)
/** The list of the frames of the page, for the Frame scope. */
export const frameChoice = (page: Page) => page.getByTestId('export-frame')

/** Opens the dialog, chooses a scope (and a frame), the choices, confirms, and returns the file. */
export async function exportScoped(
	page: Page,
	scope: ExportScope,
	choices: Partial<ExportChoices> = {},
	frameId?: string,
): Promise<SavedFile> {
	await openExport(page)
	await scopeOption(page, scope).check()
	if (frameId !== undefined) await frameChoice(page).selectOption(frameId)
	await setExportChoices(page, choices)
	return confirmExport(page)
}
