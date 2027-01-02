import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	BLUE_JPEG,
	bar,
	COMMENT_SEGMENT,
	cancelImportChooser,
	chooseLanguage,
	click,
	contains,
	copiedText,
	copyShortcut,
	cutShortcut,
	damagedPng,
	drag,
	dropFiles,
	dropText,
	duplicateShortcut,
	EXIF_SEGMENT,
	editingId,
	fileAlert,
	fixture,
	gifFile,
	ICC_SEGMENT,
	images,
	importImages,
	jpeg300x200,
	jpegWith,
	openEditor,
	PNG_METADATA,
	pasteData,
	pasteShortcut,
	pasteText,
	pictureOf,
	pictureState,
	png200x100,
	pngOf,
	postIt,
	pressedTools,
	readAssets,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	redo,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	svg120x80,
	svgFile,
	textFile,
	toScreen,
	turf,
	undo,
	viewCenter,
	watchClipboard,
} from './helpers'

/** Guides and the magnet are off: a drag lands where the pointer says. */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** The center of a shape in document units. */
function middle(s: Pick<Shape, 'x' | 'y' | 'w' | 'h'>) {
	return { x: s.x + s.w / 2, y: s.y + s.h / 2 }
}

/** The document point under a client point. */
async function docPoint(page: Page, client: { x: number; y: number }) {
	const camera = await readCamera(page)
	const box = await page.getByTestId('board').boundingBox()
	if (!box) throw new Error('the board is not shown')
	return {
		x: camera.x + (client.x - box.x) / camera.zoom,
		y: camera.y + (client.y - box.y) / camera.zoom,
	}
}

function pngFile(name: string, w: number, h: number) {
	return { name, mimeType: 'image/png', buffer: pngOf(w, h) }
}

test.describe('The Import image button opens a chooser for images', () => {
	test('The button opens a chooser that offers images', async ({ page }) => {
		// The input is removed once the chooser closes, so what it offered is recorded at the click.
		await page.evaluate(() => {
			const click = HTMLInputElement.prototype.click
			HTMLInputElement.prototype.click = function () {
				;(window as unknown as { offered: unknown }).offered = {
					type: this.type,
					accept: this.accept,
					multiple: this.multiple,
				}
				return click.call(this)
			}
		})
		const chooser = page.waitForEvent('filechooser')
		await page.getByTestId('palette-import-image').click()
		const opened = await chooser
		expect(opened.isMultiple()).toBe(true)
		const offered = await page.evaluate(
			() => (window as unknown as { offered: { accept: string; multiple: boolean } }).offered,
		)
		expect(offered.multiple).toBe(true)
		for (const wanted of [
			'image/jpeg',
			'image/png',
			'image/svg+xml',
			'.jpg',
			'.jpeg',
			'.png',
			'.svg',
		])
			expect(offered.accept.split(',')).toContain(wanted)
		await opened.setFiles([])
	})

	test('A canceled chooser changes nothing', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		const before = await readHistory(page)
		const shapes = await readShapes(page)
		await cancelImportChooser(page)
		expect(await readShapes(page)).toEqual(shapes)
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await readHistory(page)).toEqual(before)
		expect(await fileAlert(page)).toBeNull()
	})

	test('The button works with the keyboard', async ({ page }) => {
		// The focus is on the button of the palette.
		await page.getByTestId('palette-import-image').focus()
		await expect(page.getByTestId('palette-import-image')).toBeFocused()
		const chooser = page.waitForEvent('filechooser')
		await page.keyboard.press('Enter')
		await (await chooser).setFiles([])
	})

	test('The button is in the palette, after the Cards button', async ({ page }) => {
		const ids = await page
			.getByTestId('palette-group-facilitation')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids.at(-2)).toBe('palette-cards')
		expect(ids.at(-1)).toBe('palette-import-image')
		await expect(page.getByTestId('toolbar').getByTestId('palette-import-image')).toHaveCount(0)
		// The File group of the top bar holds no Import image button.
		await expect(page.getByTestId('file-group').getByLabel('Import image')).toHaveCount(0)
		await expect(page.getByTestId('import-image-button')).toHaveCount(0)
		expect(((await page.getByTestId('palette-import-image').textContent()) ?? '').trim()).toBe('')
	})

	test('The button is a command and not a pressed tile', async ({ page }) => {
		await page.getByTestId('palette-crewBar').click()
		expect(await pressedTools(page)).toEqual(['crewBar'])
		const chooser = page.waitForEvent('filechooser')
		await page.getByTestId('palette-import-image').click()
		await (await chooser).setFiles([])
		await expect(page.getByTestId('palette-import-image')).not.toHaveAttribute('aria-pressed', /.*/)
		expect(await pressedTools(page)).toEqual(['crewBar'])
	})

	test('The button ends a text edit', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 500, 200, 200, 200, 'Plan')] })
		const at = await toScreen(page, { x: 600, y: 300 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		const chooser = page.waitForEvent('filechooser')
		await page.getByTestId('palette-import-image').click()
		await (await chooser).setFiles([])
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toContain('Plan')
	})

	test('Importing from the palette button is one undo step', async ({ page }) => {
		const before = await readHistory(page)
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await images(page)).toEqual([])
		await redo(page)
		const [again] = await images(page)
		expect(again?.id).toBe(image?.id)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
	})
})

test.describe('An imported image is placed at the center of the view', () => {
	test('The button imports a PNG', async ({ page }) => {
		await importImages(page, [png200x100()])
		const [image, ...rest] = await images(page)
		expect(rest).toEqual([])
		expect(image).toMatchObject({ w: 200, h: 100 })
		const c = await viewCenter(page)
		expect(middle(image as Shape).x).toBeCloseTo(c.x, 2)
		expect(middle(image as Shape).y).toBeCloseTo(c.y, 2)
		expect(await selectedIds(page)).toEqual([(image as Shape).id])
	})

	test('The button imports a JPEG', async ({ page }) => {
		await importImages(page, [jpeg300x200()])
		const [image] = await images(page)
		expect(image).toMatchObject({ w: 300, h: 200 })
		const c = await viewCenter(page)
		expect(middle(image as Shape).x).toBeCloseTo(c.x, 2)
		expect(middle(image as Shape).y).toBeCloseTo(c.y, 2)
		expect(await selectedIds(page)).toEqual([(image as Shape).id])
	})

	test('The button imports an SVG', async ({ page }) => {
		await importImages(page, [svg120x80()])
		const [image] = await images(page)
		expect(image).toMatchObject({ w: 120, h: 80 })
		const c = await viewCenter(page)
		expect(middle(image as Shape).x).toBeCloseTo(c.x, 2)
		expect(middle(image as Shape).y).toBeCloseTo(c.y, 2)
		expect(await selectedIds(page)).toEqual([(image as Shape).id])
	})

	test('A large picture is reduced to a longer side of 400', async ({ page }) => {
		await importImages(page, [pngFile('wide.png', 800, 400)])
		await importImages(page, [pngFile('tall.png', 300, 1200)])
		const [wide, tall] = await images(page)
		expect(wide).toMatchObject({ w: 400, h: 200 })
		expect(tall).toMatchObject({ w: 100, h: 400 })
	})

	test('A small picture is not enlarged', async ({ page }) => {
		await importImages(page, [pngFile('tiny.png', 40, 20)])
		expect((await images(page))[0]).toMatchObject({ w: 40, h: 20 })
	})

	test('An SVG without a size gets 300 by 150', async ({ page }) => {
		await importImages(page, [
			svgFile('free.svg', '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>'),
		])
		expect((await images(page))[0]).toMatchObject({ w: 300, h: 150 })
	})

	test('The image is placed at the center of the view at any camera', async ({ page }) => {
		await setCamera(page, { x: 700, y: -300, zoom: 0.5 })
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		const c = await viewCenter(page)
		expect(middle(image as Shape).x).toBeCloseTo(c.x, 2)
		expect(middle(image as Shape).y).toBeCloseTo(c.y, 2)
		// The image has the size of its picture whatever the zoom.
		expect(image).toMatchObject({ w: 200, h: 100 })
	})

	test('Several files are placed one after another', async ({ page }) => {
		await importImages(page, [png200x100(), jpeg300x200(), svg120x80()])
		const found = await images(page)
		expect(found).toHaveLength(3)
		const [a, b, c] = found.map(middle) as { x: number; y: number }[]
		expect(b?.x).toBeCloseTo((a?.x ?? 0) + 24, 2)
		expect(b?.y).toBeCloseTo((a?.y ?? 0) + 24, 2)
		expect(c?.x).toBeCloseTo((b?.x ?? 0) + 24, 2)
		expect(c?.y).toBeCloseTo((b?.y ?? 0) + 24, 2)
		const center = await viewCenter(page)
		expect(a?.x).toBeCloseTo(center.x, 2)
		expect(a?.y).toBeCloseTo(center.y, 2)
		expect(await selectedIds(page)).toEqual(found.map((s) => s.id))
	})

	test('An import clears the former selection', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		expect(await selectedIds(page)).toEqual([(image as Shape).id])
	})
})

test.describe('Dropping image files on the board imports them', () => {
	const AT = { x: 520, y: 380 }

	test('Dropping a PNG places it under the pointer', async ({ page }) => {
		await dropFiles(page, [png200x100()], AT)
		const [image, ...rest] = await images(page)
		expect(rest).toEqual([])
		const point = await docPoint(page, AT)
		expect(middle(image as Shape).x).toBeCloseTo(point.x, 2)
		expect(middle(image as Shape).y).toBeCloseTo(point.y, 2)
		expect(await selectedIds(page)).toEqual([(image as Shape).id])
	})

	test('Dropping several files cascades them', async ({ page }) => {
		await dropFiles(page, [png200x100(), jpeg300x200()], AT)
		const found = await images(page)
		expect(found).toHaveLength(2)
		const [a, b] = found.map(middle) as { x: number; y: number }[]
		expect(b?.x).toBeCloseTo((a?.x ?? 0) + 24, 2)
		expect(b?.y).toBeCloseTo((a?.y ?? 0) + 24, 2)
		expect(await selectedIds(page)).toEqual(found.map((s) => s.id))
	})

	test('Dropping a text file renamed png is refused', async ({ page }) => {
		const before = await readHistory(page)
		await dropFiles(page, [textFile('notes.png')], AT)
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toContain('notes.png: This file is not a supported image.')
		expect(await readHistory(page)).toEqual(before)
	})

	test('Dropping a document file does not open it', async ({ page }) => {
		const windows = page.context().pages().length
		const file = {
			name: 'plan.ttufx',
			mimeType: 'application/octet-stream',
			buffer: Buffer.from('PK pretend archive'),
		}
		await dropFiles(page, [file], AT)
		expect(page.context().pages().length).toBe(windows)
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toContain('plan.ttufx: This file is not a supported image.')
	})

	test('A drop without a file changes nothing', async ({ page }) => {
		const before = await readHistory(page)
		const shapes = await readShapes(page)
		await dropText(page, AT)
		expect(await readShapes(page)).toEqual(shapes)
		expect(await readHistory(page)).toEqual(before)
		expect(await fileAlert(page)).toBeNull()
	})
})

test.describe('An image is a shape that references an asset', () => {
	test('The image shows its picture', async ({ page }) => {
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		await expect(pictureOf(page, (image as Shape).id)).toHaveAttribute('data-state', 'loaded')
		expect(await pictureState(page, (image as Shape).id)).toBe('loaded')
		const assets = await readAssets(page)
		expect((image as Shape).asset).toBe(assets[0]?.id)
	})

	test('An image has no text', async ({ page }) => {
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		const c = middle(image as Shape)
		await page.mouse.dblclick(...(await clientXY(page, c)))
		expect(await page.evaluate(() => window.__e2e?.readEditing())).toBeNull()
		expect((await readShape(page, (image as Shape).id)).text).toBeUndefined()
	})

	test('An image over a Turf follows it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [turf('T', c.x - 300, c.y - 150, 600, 300)],
			settings: FREE,
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		const id = (image as Shape).id
		expect((await readShape(page, id)).parent).toBe('T')
		const before = middle(await readShape(page, id))
		const grab = { x: c.x - 280, y: c.y - 130 }
		await dragBy(page, grab, { x: 100, y: 0 })
		const after = middle(await readShape(page, id))
		expect(after.x - before.x).toBeCloseTo(100, 1)
		expect(after.y - before.y).toBeCloseTo(0, 1)
		expect((await readShape(page, id)).parent).toBe('T')
	})

	test('An image outside every container has no parent', async ({ page }) => {
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		expect((image as Shape).parent).toBeUndefined()
	})

	test('An image dragged off its Turf leaves it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [turf('T', c.x - 300, c.y - 150, 600, 300)],
			settings: FREE,
		})
		await importImages(page, [png200x100()])
		const id = ((await images(page))[0] as Shape).id
		expect((await readShape(page, id)).parent).toBe('T')
		await dragBy(page, c, { x: 0, y: 400 })
		expect((await readShape(page, id)).parent).toBeUndefined()
		const turfBefore = await readShape(page, 'T')
		const imageBefore = await readShape(page, id)
		await dragBy(page, { x: c.x - 280, y: c.y - 140 }, { x: 60, y: 0 })
		expect((await readShape(page, 'T')).x).toBeCloseTo(turfBefore.x + 60, 1)
		expect((await readShape(page, id)).x).toBe(imageBefore.x)
	})

	test('An image can be deleted', async ({ page }) => {
		await importImages(page, [png200x100()])
		const id = ((await images(page))[0] as Shape).id
		await page.keyboard.press('Delete')
		expect(await images(page)).toEqual([])
		await expect(page.locator(`[data-shape-id="${id}"]`)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
	})
})

/** The assets of the file the document saves, by entry name. */
async function savedAssets(page: Page): Promise<Record<string, Uint8Array>> {
	return readTtufx((await saveFile(page)).bytes).assets
}

/** The only asset of the saved file. */
async function theSavedAsset(page: Page): Promise<{ name: string; bytes: Uint8Array }> {
	const entries = Object.entries(await savedAssets(page))
	expect(entries).toHaveLength(1)
	const [name, bytes] = entries[0] as [string, Uint8Array]
	return { name, bytes }
}

test.describe('Files that cannot be imported are refused', () => {
	test('A file over 20 MiB is refused', async ({ page }) => {
		const before = await readHistory(page)
		const big = {
			name: 'big.png',
			mimeType: 'image/png',
			buffer: Buffer.concat([pngOf(2, 2), Buffer.alloc(20 * 1024 * 1024 + 1 - pngOf(2, 2).length)]),
		}
		expect(big.buffer.length).toBe(20 * 1024 * 1024 + 1)
		await importImages(page, [big])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('big.png: The file is too large (over 20 MB).')
		expect(await readHistory(page)).toEqual(before)
	})

	test('A text file renamed png is refused', async ({ page }) => {
		const before = await readHistory(page)
		await importImages(page, [textFile('notes.png')])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('notes.png: This file is not a supported image.')
		expect(await readHistory(page)).toEqual(before)
	})

	test('A GIF is refused', async ({ page }) => {
		const gif = {
			name: 'anim.gif',
			mimeType: 'image/gif',
			buffer: Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00;', 'latin1'),
		}
		await importImages(page, [gif])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('anim.gif: This file is not a supported image.')
	})

	test('A truncated PNG is refused', async ({ page }) => {
		const cut = { name: 'cut.png', mimeType: 'image/png', buffer: pngOf(40, 20).subarray(0, 20) }
		await importImages(page, [cut])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('cut.png: This file is not a supported image.')
	})

	test('A PNG with a valid header and damaged pixels is refused', async ({ page }) => {
		const before = await readHistory(page)
		await importImages(page, [{ name: 'broken.png', mimeType: 'image/png', buffer: damagedPng() }])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('broken.png: This file is not a supported image.')
		expect(await readHistory(page)).toEqual(before)
		// No asset is left behind by the refused file.
		expect(await readAssets(page)).toEqual([])
	})

	test('A JPEG saved with a PNG name is imported by its content', async ({ page }) => {
		const file = { ...jpeg300x200(), name: 'photo.png', mimeType: 'image/png' }
		await importImages(page, [file])
		const [image] = await images(page)
		expect(image).toMatchObject({ w: 300, h: 200 })
		const [asset] = await readAssets(page)
		expect(asset?.mime).toBe('image/jpeg')
		expect(asset?.id).toBe((image as Shape).asset)
	})

	test('A refused file does not stop the others', async ({ page }) => {
		await importImages(page, [png200x100(), textFile('notes.png')])
		expect(await images(page)).toHaveLength(1)
		expect(await fileAlert(page)).toContain('notes.png')
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await images(page)).toEqual([])
	})

	test('A refused import leaves the session untouched', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await page.keyboard.press('ArrowRight')
		expect(await selectedIds(page)).toEqual(['C'])
		const moved = await readShape(page, 'C')
		await importImages(page, [textFile('notes.png')])
		expect(await selectedIds(page)).toEqual(['C'])
		await undo(page)
		expect((await readShape(page, 'C')).x).toBe(moved.x - 1)
	})

	test('The alert goes away', async ({ page }) => {
		await importImages(page, [textFile('notes.png')])
		expect(await fileAlert(page)).not.toBeNull()
		await importImages(page, [png200x100()])
		expect(await fileAlert(page)).toBeNull()
	})

	test('A refusal is written in the language of the interface', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await importImages(page, [textFile('notes.png')])
		expect(await fileAlert(page)).toBe("notes.png: Ce fichier n'est pas une image prise en charge.")
	})

	test('Every refused file of an import has its own line', async ({ page }) => {
		await importImages(page, [textFile('a.png'), textFile('b.png')])
		const alert = (await fileAlert(page)) ?? ''
		expect(alert.split('\n')).toEqual([
			'a.png: This file is not a supported image.',
			'b.png: This file is not a supported image.',
		])
	})
})

test.describe('Metadata is stripped from every imported image', () => {
	test('The Exif of a JPEG is gone from the saved asset', async ({ page }) => {
		const original = jpegWith([EXIF_SEGMENT(), COMMENT_SEGMENT()])
		await importImages(page, [{ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: original }])
		const asset = await theSavedAsset(page)
		expect(asset.name.endsWith('.jpg')).toBe(true)
		for (const gone of ['Exif', 'GPS', 'LATITUDE', 'Paris', 'Ada'])
			expect(contains(asset.bytes, gone), gone).toBe(false)
		// The compressed picture data are those of the file: everything from the first scan on.
		const scan = (b: Uint8Array) =>
			Buffer.from(b).subarray(Buffer.from(b).indexOf(Buffer.from([0xff, 0xda])))
		expect(scan(asset.bytes).equals(scan(original))).toBe(true)
		expect(Buffer.from(asset.bytes).equals(fixture(BLUE_JPEG))).toBe(true)
	})

	test('The text chunks of a PNG are gone from the saved asset', async ({ page }) => {
		const original = pngOf(60, 30, [PNG_METADATA.text(), PNG_METADATA.exif(), PNG_METADATA.time()])
		await importImages(page, [{ name: 'tagged.png', mimeType: 'image/png', buffer: original }])
		const asset = await theSavedAsset(page)
		for (const gone of ['tEXt', 'eXIf', 'tIME', 'Lovelace', 'GPS'])
			expect(contains(asset.bytes, gone), gone).toBe(false)
		expect(Buffer.from(asset.bytes).equals(pngOf(60, 30))).toBe(true)
	})

	test('The color profile of a JPEG is kept', async ({ page }) => {
		await importImages(page, [
			{
				name: 'profiled.jpg',
				mimeType: 'image/jpeg',
				buffer: jpegWith([ICC_SEGMENT(), EXIF_SEGMENT()]),
			},
		])
		const asset = await theSavedAsset(page)
		expect(contains(asset.bytes, 'ICC_PROFILE')).toBe(true)
		expect(contains(asset.bytes, 'Exif')).toBe(false)
	})

	test('A file without metadata is stored as it is', async ({ page }) => {
		await importImages(page, [png200x100()])
		const asset = await theSavedAsset(page)
		expect(Buffer.from(asset.bytes).equals(fixture('red-200x100.png'))).toBe(true)
	})

	test('The same picture with and without metadata is one asset', async ({ page }) => {
		await importImages(page, [
			{ name: 'exif.jpg', mimeType: 'image/jpeg', buffer: jpegWith([EXIF_SEGMENT()]) },
		])
		await importImages(page, [jpeg300x200()])
		expect(await images(page)).toHaveLength(2)
		expect(await readAssets(page)).toHaveLength(1)
	})

	test('The picture is the same after the strip', async ({ page }) => {
		await importImages(page, [
			{ name: 'exif.jpg', mimeType: 'image/jpeg', buffer: jpegWith([EXIF_SEGMENT()]) },
		])
		const [image] = await images(page)
		expect(image).toMatchObject({ w: 300, h: 200 })
		await expect(pictureOf(page, (image as Shape).id)).toHaveAttribute('data-state', 'loaded')
	})
})

test.describe('An SVG is sanitized and drawn through an image', () => {
	const NS = 'xmlns="http://www.w3.org/2000/svg"'
	const svgOf = (body: string) =>
		svgFile('art.svg', `<svg ${NS} width="100" height="50">${body}</svg>`)

	async function savedSvg(page: Page): Promise<string> {
		const asset = await theSavedAsset(page)
		expect(asset.name.endsWith('.svg')).toBe(true)
		return Buffer.from(asset.bytes).toString('utf8')
	}

	test('A script is removed', async ({ page }) => {
		await importImages(page, [
			svgOf('<script>window.scriptRan = true</script><rect width="10" height="10"/>'),
		])
		expect(await images(page)).toHaveLength(1)
		const text = await savedSvg(page)
		expect(text).toContain('<rect')
		expect(text).not.toContain('script')
	})

	test('An event handler is removed', async ({ page }) => {
		await importImages(page, [svgOf('<rect width="10" height="10" onload="a()" onclick="b()"/>')])
		expect(await images(page)).toHaveLength(1)
		const text = await savedSvg(page)
		expect(text).toContain('<rect')
		expect(text).not.toMatch(/\son[a-z]+=/)
	})

	test('A foreignObject is removed', async ({ page }) => {
		await importImages(page, [
			svgOf(
				'<foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml">hi</div></foreignObject><circle r="5"/>',
			),
		])
		const text = await savedSvg(page)
		expect(text).toContain('<circle')
		expect(text).not.toContain('foreignObject')
	})

	test('An external reference is removed', async ({ page }) => {
		await importImages(page, [
			svgOf(
				'<image href="https://example.com/a.png" width="5" height="5"/><use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="https://example.com/s.svg#a"/><rect width="10" height="10"/>',
			),
		])
		const text = await savedSvg(page)
		expect(text).toContain('<rect')
		expect(text).not.toContain('example.com')
		expect(text).not.toContain('<image')
		expect(text).not.toContain('<use')
	})

	test('A reference inside the document is kept', async ({ page }) => {
		await importImages(page, [
			svgOf(
				'<defs><linearGradient id="gradient"><stop offset="0" stop-color="red"/></linearGradient></defs><rect width="10" height="10" fill="url(#gradient)"/>',
			),
		])
		const text = await savedSvg(page)
		expect(text).toContain('<linearGradient')
		expect(text).toContain('fill="url(#gradient)"')
	})

	test('A javascript address is removed', async ({ page }) => {
		await importImages(page, [
			svgOf('<a href="javascript:alert(1)"><rect width="10" height="10"/></a><circle r="2"/>'),
		])
		expect((await savedSvg(page)).toLowerCase()).not.toContain('javascript:')
	})

	test('A style that loads an outside resource is refused', async ({ page }) => {
		await importImages(page, [
			svgFile('bad.svg', `<svg ${NS}><style>@import url(https://example.com/a.css);</style></svg>`),
		])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('bad.svg: This SVG cannot be made safe.')
	})

	test('A style attribute with an outside url is refused', async ({ page }) => {
		await importImages(page, [
			svgFile(
				'bad.svg',
				`<svg ${NS}><rect width="1" height="1" style="fill:url(https://example.com/p.svg#a)"/></svg>`,
			),
		])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('bad.svg: This SVG cannot be made safe.')
	})

	test('A document type with entities is refused', async ({ page }) => {
		await importImages(page, [
			svgFile(
				'bad.svg',
				`<!DOCTYPE svg [<!ENTITY a "x">]><svg ${NS} width="1" height="1"><text>&a;</text></svg>`,
			),
		])
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('bad.svg: This SVG cannot be made safe.')
	})

	test('The comments and the metadata are removed', async ({ page }) => {
		await importImages(page, [
			svgOf(
				'<!-- by Ada --><metadata><creator xmlns="http://purl.org/dc/elements/1.1/">Ada Lovelace</creator></metadata><rect width="10" height="10"/>',
			),
		])
		const text = await savedSvg(page)
		expect(text).toContain('<rect')
		expect(text).not.toContain('Ada')
		expect(text).not.toContain('<!--')
		expect(text).not.toContain('metadata')
	})

	test('An SVG is drawn as a picture', async ({ page }) => {
		await importImages(page, [svg120x80()])
		const id = ((await images(page))[0] as Shape).id
		await expect(pictureOf(page, id)).toHaveAttribute('data-state', 'loaded')
		const picture = pictureOf(page, id)
		expect(await picture.evaluate((n) => n.tagName.toLowerCase())).toBe('image')
		expect(await picture.getAttribute('href')).toMatch(/^blob:/)
		// The markup of the file is nowhere in the page.
		await expect(page.locator(`[data-shape-id="${id}"] svg`)).toHaveCount(0)
		await expect(page.locator('[data-testid="board"] script')).toHaveCount(0)
		await expect(page.locator('[data-testid="board"] rect[fill="#00a000"]')).toHaveCount(0)
	})

	test('A script of the original file never runs', async ({ page }) => {
		// Any write of the flag on the page, at any time, is recorded.
		await page.evaluate(() => {
			const w = window as unknown as Record<string, unknown>
			Object.defineProperty(window, 'scriptRan', {
				configurable: true,
				set() {
					w.flagWritten = true
				},
				get: () => undefined,
			})
		})
		await importImages(page, [
			svgOf(
				'<script>window.scriptRan = 1; top.scriptRan = 1; parent.scriptRan = 1</script><rect width="10" height="10" onload="top.scriptRan = 1"/>',
			),
		])
		const id = ((await images(page))[0] as Shape).id
		await expect(pictureOf(page, id)).toHaveAttribute('data-state', 'loaded')
		await page.waitForTimeout(300)
		expect(
			await page.evaluate(() => (window as unknown as Record<string, unknown>).flagWritten),
		).toBeUndefined()
	})
})

test.describe('The same bytes are one asset', () => {
	test('The same file twice is one asset', async ({ page }) => {
		await importImages(page, [png200x100()])
		await importImages(page, [png200x100()])
		const found = await images(page)
		expect(found).toHaveLength(2)
		expect(await readAssets(page)).toHaveLength(1)
		expect(found[0]?.asset).toBe(found[1]?.asset)
	})

	test('Two different files are two assets', async ({ page }) => {
		await importImages(page, [
			{ name: 'a.png', mimeType: 'image/png', buffer: pngOf(10, 10, [], [255, 0, 0]) },
			{ name: 'b.png', mimeType: 'image/png', buffer: pngOf(10, 10, [], [0, 255, 0]) },
		])
		const found = await images(page)
		expect(found).toHaveLength(2)
		expect(await readAssets(page)).toHaveLength(2)
		expect(found[0]?.asset).not.toBe(found[1]?.asset)
	})

	test('Two images of one asset are independent', async ({ page }) => {
		await importImages(page, [png200x100()])
		await importImages(page, [png200x100()])
		const [first, second] = await images(page)
		// The second image is selected: delete it.
		expect(await selectedIds(page)).toEqual([(second as Shape).id])
		await page.keyboard.press('Delete')
		const left = await images(page)
		expect(left.map((s) => s.id)).toEqual([(first as Shape).id])
		await expect(pictureOf(page, (first as Shape).id)).toHaveAttribute('data-state', 'loaded')
	})
})

test.describe('Copy, paste and duplicate keep the image', () => {
	test.beforeEach(async ({ page }) => {
		await watchClipboard(page)
	})

	async function hoverAt(page: Page, p: { x: number; y: number }) {
		const [x, y] = await clientXY(page, p)
		await page.mouse.move(x, y)
	}

	test('Pasting an image in the same document', async ({ page }) => {
		await importImages(page, [png200x100()])
		const [original] = await images(page)
		await copyShortcut(page)
		await hoverAt(page, { x: 900, y: 600 })
		await pasteShortcut(page)
		const found = await images(page)
		expect(found).toHaveLength(2)
		expect(found[1]).toMatchObject({ w: 200, h: 100, asset: (original as Shape).asset })
		expect(await readAssets(page)).toHaveLength(1)
		await expect(pictureOf(page, (found[1] as Shape).id)).toHaveAttribute('data-state', 'loaded')
	})

	test('Duplicating an image', async ({ page }) => {
		await importImages(page, [png200x100()])
		await duplicateShortcut(page)
		const found = await images(page)
		expect(found).toHaveLength(2)
		expect(await readAssets(page)).toHaveLength(1)
		expect(await selectedIds(page)).toEqual([(found[1] as Shape).id])
	})

	test('Cutting and pasting an image', async ({ page }) => {
		await importImages(page, [png200x100()])
		await cutShortcut(page)
		expect(await images(page)).toEqual([])
		await hoverAt(page, { x: 900, y: 600 })
		await pasteShortcut(page)
		const found = await images(page)
		expect(found).toHaveLength(1)
		await expect(pictureOf(page, (found[0] as Shape).id)).toHaveAttribute('data-state', 'loaded')
		expect(await savedAssetCount(page)).toBe(1)
	})

	test('Pasting an image after deleting it', async ({ page }) => {
		await importImages(page, [png200x100()])
		await copyShortcut(page)
		await page.keyboard.press('Delete')
		expect(await images(page)).toEqual([])
		await hoverAt(page, { x: 900, y: 600 })
		await pasteShortcut(page)
		const found = await images(page)
		expect(found).toHaveLength(1)
		await expect(pictureOf(page, (found[0] as Shape).id)).toHaveAttribute('data-state', 'loaded')
	})

	test('An image is pasted into another window without its asset', async ({ page }) => {
		await importImages(page, [png200x100()])
		await copyShortcut(page)
		const text = await copiedText(page)
		expect(text).not.toBeNull()
		const other = await page.context().newPage()
		await openEditor(other)
		const history = await readHistory(other)
		await pasteText(other, text as string)
		expect(await images(other)).toEqual([])
		expect(await readShapes(other)).toEqual([])
		expect(await readHistory(other)).toEqual(history)
		expect(await fileAlert(other)).toBeNull()
		await other.close()
	})

	test('The other shapes of a fragment are still pasted', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await importImages(page, [png200x100()])
		await click(page, { x: 150, y: 120 })
		const [image] = await images(page)
		const [ix, iy] = await clientXY(page, middle(image as Shape))
		await page.keyboard.down('Shift')
		await page.mouse.click(ix, iy)
		await page.keyboard.up('Shift')
		expect((await selectedIds(page)).length).toBe(2)
		await copyShortcut(page)
		const text = await copiedText(page)
		const other = await page.context().newPage()
		await openEditor(other)
		await pasteText(other, text as string)
		const shapes = await readShapes(other)
		expect(shapes.map((s) => s.kind)).toEqual(['crewBar'])
		expect((await readHistory(other)).undo).toBe(1)
		await other.close()
	})

	test('An image is pasted into a window that holds the same asset', async ({ page }) => {
		await importImages(page, [png200x100()])
		await copyShortcut(page)
		const text = await copiedText(page)
		const other = await page.context().newPage()
		await openEditor(other)
		await importImages(other, [png200x100()])
		await pasteText(other, text as string)
		expect(await images(other)).toHaveLength(2)
		expect(await readAssets(other)).toHaveLength(1)
		await other.close()
	})

	test('A pasted image belongs to the Turf under its center', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 700, 450, 400, 250)], settings: FREE })
		await importImages(page, [png200x100()])
		await copyShortcut(page)
		await hoverAt(page, { x: 900, y: 575 })
		await pasteShortcut(page)
		const pasted = (await images(page)).at(-1) as Shape
		expect((await readShape(page, pasted.id)).parent).toBe('T')
	})
})

async function savedAssetCount(page: Page): Promise<number> {
	return Object.keys(await savedAssets(page)).length
}

void redo

/** The client position of a document point. */
async function clientXY(page: Page, p: { x: number; y: number }): Promise<[number, number]> {
	const s = await page.evaluate((pt) => window.__e2e?.toScreen(pt), p)
	if (!s) throw new Error('hook not ready')
	return [s.x, s.y]
}

/** Drags from a document point by an offset in document units, with the real mouse. */
async function dragBy(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
	const [x, y] = await clientXY(page, from)
	const zoom = (await readCamera(page)).zoom
	await page.mouse.move(x, y)
	await page.mouse.down()
	await page.mouse.move(x + by.x * zoom, y + by.y * zoom, { steps: 12 })
	await page.mouse.up()
}

// The undo helper is exercised in the undo-redo spec; keep the import used.
void undo
void BLUE_JPEG

test.describe('A picture on the system clipboard is pasted as an image', () => {
	const AT = { x: 520, y: 380 }

	/** Moves the pointer over the board at a client point, as the user does before a paste. */
	async function pointerAt(page: Page, client = AT) {
		await page.mouse.move(client.x, client.y)
	}

	test('A pasted PNG is placed under the pointer', async ({ page }) => {
		for (const [zoom, client] of [
			[1, { x: 520, y: 380 }],
			[2, { x: 600, y: 300 }],
		] as const) {
			await setCamera(page, { x: 300, y: 200, zoom })
			await pointerAt(page, client)
			const before = (await images(page)).length
			await pasteData(page, { files: [png200x100()] })
			const found = await images(page)
			expect(found).toHaveLength(before + 1)
			const image = found.at(-1) as Shape
			expect(image).toMatchObject({ w: 200, h: 100 })
			const point = await docPoint(page, client)
			expect(middle(image).x).toBeCloseTo(point.x, 2)
			expect(middle(image).y).toBeCloseTo(point.y, 2)
			expect(await selectedIds(page)).toEqual([image.id])
		}
	})

	test('A pasted picture without a pointer on the board is centered on the view', async ({
		page,
	}) => {
		await setCamera(page, { x: 700, y: -300, zoom: 0.5 })
		await pasteData(page, { files: [png200x100()] })
		const [image] = await images(page)
		const c = await viewCenter(page)
		expect(middle(image as Shape).x).toBeCloseTo(c.x, 2)
		expect(middle(image as Shape).y).toBeCloseTo(c.y, 2)
	})

	test('A pasted JPEG is imported', async ({ page }) => {
		await pasteData(page, { files: [jpeg300x200()] })
		const [image] = await images(page)
		expect(image).toMatchObject({ w: 300, h: 200 })
		const asset = await theSavedAsset(page)
		expect(asset.name.endsWith('.jpg')).toBe(true)
	})

	test('A pasted large picture is reduced like an imported one', async ({ page }) => {
		await pasteData(page, { files: [pngFile('wide.png', 800, 400)] })
		expect((await images(page))[0]).toMatchObject({ w: 400, h: 200 })
	})

	test('Several pasted pictures are placed one after another', async ({ page }) => {
		await pointerAt(page)
		await pasteData(page, { files: [png200x100(), jpeg300x200()] })
		const found = await images(page)
		expect(found).toHaveLength(2)
		const [a, b] = found.map(middle) as { x: number; y: number }[]
		const point = await docPoint(page, AT)
		expect(a?.x).toBeCloseTo(point.x, 2)
		expect(a?.y).toBeCloseTo(point.y, 2)
		expect(b?.x).toBeCloseTo((a?.x ?? 0) + 24, 2)
		expect(b?.y).toBeCloseTo((a?.y ?? 0) + 24, 2)
		expect(await selectedIds(page)).toEqual(found.map((s) => s.id))
	})

	test('A pasted picture belongs to the Turf under its center', async ({ page }) => {
		await seed(page, { shapes: [turf('U', 200, 200, 500, 300)], settings: FREE })
		await pointerAt(page, { x: 450, y: 350 })
		await pasteData(page, { files: [png200x100()] })
		const [image] = await images(page)
		expect(image?.parent).toBe('U')
	})

	test('Pasting the same picture twice stacks two images over one asset', async ({ page }) => {
		await pointerAt(page)
		await pasteData(page, { files: [png200x100()] })
		await pasteData(page, { files: [png200x100()] })
		const found = await images(page)
		expect(found).toHaveLength(2)
		const [a, b] = found.map(middle) as { x: number; y: number }[]
		const point = await docPoint(page, AT)
		for (const c of [a, b]) {
			expect(c?.x).toBeCloseTo(point.x, 2)
			expect(c?.y).toBeCloseTo(point.y, 2)
		}
		expect(await readAssets(page)).toHaveLength(1)
	})

	test('The Exif of a pasted JPEG is stripped', async ({ page }) => {
		const original = jpegWith([EXIF_SEGMENT(), COMMENT_SEGMENT()])
		await pasteData(page, {
			files: [{ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: original }],
		})
		const asset = await theSavedAsset(page)
		for (const gone of ['Exif', 'GPS', 'LATITUDE', 'Paris', 'Ada'])
			expect(contains(asset.bytes, gone), gone).toBe(false)
		expect(Buffer.from(asset.bytes).equals(fixture(BLUE_JPEG))).toBe(true)
	})

	test('A pasted picture is decided by its content', async ({ page }) => {
		await pasteData(page, { files: [textFile('notes.png')] })
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('notes.png: This file is not a supported image.')
	})

	test('A pasted picture over 20 MiB shows a message', async ({ page }) => {
		const before = await readHistory(page)
		await pasteData(page, {
			files: [{ name: 'big.png', mimeType: 'image/png', size: 20 * 1024 * 1024 + 1 }],
		})
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('big.png: The file is too large (over 20 MB).')
		expect(await readHistory(page)).toEqual(before)
	})

	test('A pasted GIF is refused', async ({ page }) => {
		await pasteData(page, { files: [gifFile()] })
		expect(await images(page)).toEqual([])
		expect(await fileAlert(page)).toBe('anim.gif: This file is not a supported image.')
	})

	test('A refused pasted picture leaves the session untouched', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await drag(page, { x: 150, y: 120 }, { x: 150, y: 220 })
		expect(await selectedIds(page)).toEqual(['C'])
		const moved = await readShape(page, 'C')
		const history = await readHistory(page)
		await pasteData(page, {
			files: [{ name: 'broken.png', mimeType: 'image/png', buffer: damagedPng() }],
		})
		expect(await images(page)).toEqual([])
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await readHistory(page)).toEqual(history)
		expect(await fileAlert(page)).toContain('broken.png')
		await undo(page)
		expect((await readShape(page, 'C')).y).toBe(moved.y - 100)
	})

	test('A picture comes before a text', async ({ page }) => {
		await pasteData(page, { text: "Capture d'écran", files: [png200x100()] })
		expect(await images(page)).toHaveLength(1)
		expect((await readShapes(page)).filter((s) => s.kind === 'text')).toEqual([])
	})

	test('A file that is not a picture is not pasted as one', async ({ page }) => {
		await pasteData(page, {
			text: 'rapport.pdf',
			files: [
				{ name: 'rapport.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
			],
		})
		expect(await images(page)).toEqual([])
		const texts = (await readShapes(page)).filter((s) => s.kind === 'text')
		expect(texts).toHaveLength(1)
		expect(texts[0]?.text).toBe('rapport.pdf')
	})

	test('The alert of a refused pasted picture goes away', async ({ page }) => {
		await pasteData(page, { files: [textFile('notes.png')] })
		expect(await fileAlert(page)).not.toBeNull()
		await pasteData(page, { files: [png200x100()] })
		expect(await fileAlert(page)).toBeNull()
	})

	test('A pasted picture while a text is open belongs to the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)], settings: FREE })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		const history = await readHistory(page)
		await pasteData(page, { files: [png200x100()] }, { imports: false })
		await page.waitForTimeout(200)
		expect(await images(page)).toEqual([])
		expect(await readHistory(page)).toEqual(history)
	})
})
