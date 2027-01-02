import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import type { Page } from '@playwright/test'
import type { Shape } from '../../../apps/editor/src/core-pkg/board'
import type { Pt } from './editor'
import { readShapes } from './editor'

/** A file as the file chooser and the drop receive it. */
export interface PickedFile {
	name: string
	mimeType: string
	buffer: Buffer
}

const FIXTURES = fileURLToPath(new URL('../fixtures/images/', import.meta.url))

/** One of the small fixture images of `tests/e2e/fixtures/images/`. */
export function fixture(name: string): Buffer {
	return readFileSync(`${FIXTURES}${name}`)
}

export const RED_PNG = 'red-200x100.png'
export const BLUE_JPEG = 'blue-300x200.jpg'
export const GREEN_SVG = 'green-120x80.svg'

/** The three fixtures as the chooser gets them: a 200 by 100 PNG, a 300 by 200 JPEG, a 120 by 80 SVG. */
export const png200x100 = (): PickedFile => ({
	name: RED_PNG,
	mimeType: 'image/png',
	buffer: fixture(RED_PNG),
})
export const jpeg300x200 = (): PickedFile => ({
	name: BLUE_JPEG,
	mimeType: 'image/jpeg',
	buffer: fixture(BLUE_JPEG),
})
export const svg120x80 = (): PickedFile => ({
	name: GREEN_SVG,
	mimeType: 'image/svg+xml',
	buffer: fixture(GREEN_SVG),
})

export function svgFile(name: string, text: string): PickedFile {
	return { name, mimeType: 'image/svg+xml', buffer: Buffer.from(text) }
}

/** A text file with the name of an image. */
export function textFile(name = 'notes.png'): PickedFile {
	return { name, mimeType: 'image/png', buffer: Buffer.from('just some notes') }
}

/** A GIF, a picture format the import refuses. */
export function gifFile(name = 'anim.gif'): PickedFile {
	return {
		name,
		mimeType: 'image/gif',
		buffer: Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00;', 'latin1'),
	}
}

// ---------------------------------------------------------------- PNG and JPEG builders

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** A PNG chunk with its real CRC. */
export function pngChunk(type: string, data: Buffer): Buffer {
	const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
	const length = Buffer.alloc(4)
	length.writeUInt32BE(data.length)
	const crc = Buffer.alloc(4)
	crc.writeUInt32BE(crc32(body))
	return Buffer.concat([length, body, crc])
}

/** A valid PNG of `w` by `h` in one colour, with extra chunks between the header and the pixels. */
export function pngOf(w: number, h: number, extra: Buffer[] = [], rgb = [200, 30, 30]): Buffer {
	const header = Buffer.alloc(13)
	header.writeUInt32BE(w, 0)
	header.writeUInt32BE(h, 4)
	header.set([8, 2, 0, 0, 0], 8)
	const row = Buffer.alloc(1 + w * 3)
	for (let x = 0; x < w; x++) row.set(rgb, 1 + x * 3)
	const raw = Buffer.concat(Array.from({ length: h }, () => row))
	return Buffer.concat([
		PNG_SIGNATURE,
		pngChunk('IHDR', header),
		...extra,
		pngChunk('IDAT', deflateSync(raw)),
		pngChunk('IEND', Buffer.alloc(0)),
	])
}

/**
 * A valid PNG of `w` by `h` whose left half is one colour and right half another, red and blue
 * unless said (change `png-turned-image`): a test reads on which side a turned picture lands.
 */
export function pngOfHalves(
	w: number,
	h: number,
	left: number[] = [255, 0, 0],
	right: number[] = [0, 0, 255],
): Buffer {
	const header = Buffer.alloc(13)
	header.writeUInt32BE(w, 0)
	header.writeUInt32BE(h, 4)
	header.set([8, 2, 0, 0, 0], 8)
	const row = Buffer.alloc(1 + w * 3)
	for (let x = 0; x < w; x++) row.set(x < w / 2 ? left : right, 1 + x * 3)
	const raw = Buffer.concat(Array.from({ length: h }, () => row))
	return Buffer.concat([
		PNG_SIGNATURE,
		pngChunk('IHDR', header),
		pngChunk('IDAT', deflateSync(raw)),
		pngChunk('IEND', Buffer.alloc(0)),
	])
}

/** The text, Exif and time chunks that the import drops. */
export const PNG_METADATA = {
	text: () => pngChunk('tEXt', Buffer.from('Author\0Ada Lovelace GPS-48.8566')),
	exif: () => pngChunk('eXIf', Buffer.from('EXIF-GPS-48.8566,2.3522')),
	time: () => pngChunk('tIME', Buffer.from([0x07, 0xea, 3, 1, 10, 0, 0])),
}

/**
 * A PNG whose header and chunks are well formed (the CRCs are right) and whose compressed pixel
 * data are not a zlib stream, so that no browser can decode it.
 */
export function damagedPng(): Buffer {
	const header = Buffer.alloc(13)
	header.writeUInt32BE(40, 0)
	header.writeUInt32BE(20, 4)
	header.set([8, 2, 0, 0, 0], 8)
	return Buffer.concat([
		PNG_SIGNATURE,
		pngChunk('IHDR', header),
		pngChunk('IDAT', Buffer.alloc(64, 0xab)),
		pngChunk('IEND', Buffer.alloc(0)),
	])
}

function segment(marker: number, payload: Buffer): Buffer {
	const head = Buffer.from([0xff, marker, 0, 0])
	head.writeUInt16BE(payload.length + 2, 2)
	return Buffer.concat([head, payload])
}

/** The Exif segment of a photo: a GPS position and an author, as bytes a test can look for. */
export const EXIF_SEGMENT = (): Buffer =>
	segment(0xe1, Buffer.from('Exif\0\0GPS-LATITUDE-48.8566 GPS-LONGITUDE-2.3522 Ada'))
export const COMMENT_SEGMENT = (): Buffer => segment(0xfe, Buffer.from('shot in Paris'))
export const ICC_SEGMENT = (): Buffer =>
	segment(0xe2, Buffer.concat([Buffer.from('ICC_PROFILE\0\x01\x01'), Buffer.from('color profile')]))

/** The JPEG fixture with segments added right after its JFIF header. */
export function jpegWith(segments: Buffer[], base = fixture(BLUE_JPEG)): Buffer {
	const jfifLength = base.readUInt16BE(4)
	const after = 4 + jfifLength
	return Buffer.concat([base.subarray(0, after), ...segments, base.subarray(after)])
}

export function contains(haystack: Uint8Array, needle: string | Uint8Array): boolean {
	return Buffer.from(haystack).includes(typeof needle === 'string' ? needle : Buffer.from(needle))
}

// ------------------------------------------------------------------------ driving the page

export async function importsSoFar(page: Page): Promise<number> {
	return page.evaluate(() => window.__e2e?.importCount() ?? 0)
}

export async function importDone(page: Page, before: number): Promise<void> {
	await page.waitForFunction((n) => (window.__e2e?.importCount() ?? 0) > n, before)
}

/** Presses the Import image button of the palette and gives the files to the file chooser; waits for the import. */
export async function importImages(page: Page, files: PickedFile[]): Promise<void> {
	const before = await importsSoFar(page)
	const chooser = page.waitForEvent('filechooser')
	await page.getByTestId('palette-import-image').click()
	await (await chooser).setFiles(files)
	await importDone(page, before)
}

/** Presses the Import image button of the palette and cancels the chooser; waits for the page to finish. */
export async function cancelImportChooser(page: Page): Promise<void> {
	const before = await importsSoFar(page)
	const chooser = page.waitForEvent('filechooser')
	await page.getByTestId('palette-import-image').click()
	await (await chooser).setFiles([])
	await importDone(page, before)
}

/**
 * Drops files on the board at a client point, as a browser reports a drop from the system: a
 * `dragover` and then a `drop` with a `DataTransfer` that carries the files. Waits for the import.
 */
export async function dropFiles(page: Page, files: PickedFile[], at: Pt): Promise<void> {
	const before = await importsSoFar(page)
	await page.evaluate(
		({ list, point }) => {
			const transfer = new DataTransfer()
			for (const f of list)
				transfer.items.add(new File([new Uint8Array(f.bytes)], f.name, { type: f.mimeType }))
			const target = document.elementFromPoint(point.x, point.y) ?? document.body
			for (const type of ['dragenter', 'dragover', 'drop']) {
				target.dispatchEvent(
					new DragEvent(type, {
						dataTransfer: transfer,
						clientX: point.x,
						clientY: point.y,
						bubbles: true,
						cancelable: true,
					}),
				)
			}
		},
		{
			list: files.map((f) => ({ name: f.name, mimeType: f.mimeType, bytes: Array.from(f.buffer) })),
			point: at,
		},
	)
	await importDone(page, before)
}

/** Drops a piece of text on the board; nothing may happen. Returns whether the drop was cancelled. */
export async function dropText(page: Page, at: Pt): Promise<boolean> {
	return page.evaluate((point) => {
		const transfer = new DataTransfer()
		transfer.setData('text/plain', 'just a text')
		const event = new DragEvent('drop', {
			dataTransfer: transfer,
			clientX: point.x,
			clientY: point.y,
			bubbles: true,
			cancelable: true,
		})
		;(document.elementFromPoint(point.x, point.y) ?? document.body).dispatchEvent(event)
		return event.defaultPrevented
	}, at)
}

/** The images of the document, in paint order. */
export async function images(page: Page): Promise<Shape[]> {
	return (await readShapes(page)).filter((s) => s.kind === 'image')
}

/** The group of a shape on the board, and the picture inside it. */
export function pictureOf(page: Page, id: string) {
	return page.locator(`[data-shape-id="${id}"] [data-part="picture"]`)
}

/** Whether the picture of an image loaded: `loaded`, `error` or still `loading`. */
export async function pictureState(page: Page, id: string): Promise<string | null> {
	return pictureOf(page, id).getAttribute('data-state')
}

/** The text of the alert of the File group, or null when none is shown. */
export async function fileAlert(page: Page): Promise<string | null> {
	const alert = page.getByTestId('file-alert')
	return (await alert.count()) === 0 ? null : await alert.innerText()
}
