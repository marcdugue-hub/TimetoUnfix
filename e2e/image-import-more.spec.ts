import { deflateSync } from 'node:zlib'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import { dictionaries, type Key } from '../src/i18n'
import {
	addCard,
	addDeck,
	bar,
	base,
	buildTtufx,
	cancelImportChooser,
	cards,
	chooseLanguage,
	click,
	closeCards,
	drag,
	dropFiles,
	fileAlert,
	handlePoint,
	images,
	importImages,
	jpeg300x200,
	manifestOf,
	NOW,
	openCards,
	openEditor,
	openFile,
	openFileRefused,
	pictureOf,
	png200x100,
	pngChunk,
	pngOf,
	postIt,
	pressCard,
	pressEscape,
	readAssets,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	redo,
	rotateTo,
	saveFile,
	screenBox,
	seed,
	seedAsset,
	selectedIds,
	sha256,
	svg120x80,
	svgFile,
	textFile,
	turf,
	undo,
	viewCenter,
} from './helpers'
import { BOARD, pixelAt } from './helpers/pixels'

async function viewBox(page: Page, w: number, h: number) {
	const c = await viewCenter(page)
	return { x: c.x - w / 2, y: c.y - h / 2, w, h }
}

async function theImage(page: Page): Promise<Shape> {
	const found = await images(page)
	return found[found.length - 1] as Shape
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** A PNG of `w` by `h` with an alpha channel whose left half is opaque red and right half transparent. */
function halfTransparentPng(w: number, h: number): Buffer {
	const header = Buffer.alloc(13)
	header.writeUInt32BE(w, 0)
	header.writeUInt32BE(h, 4)
	header.set([8, 6, 0, 0, 0], 8)
	const row = Buffer.alloc(1 + w * 4)
	for (let x = 0; x < w / 2; x++) row.set([200, 30, 30, 255], 1 + x * 4)
	const raw = Buffer.concat(Array.from({ length: h }, () => row))
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		pngChunk('IHDR', header),
		pngChunk('IDAT', deflateSync(raw)),
		pngChunk('IEND', Buffer.alloc(0)),
	])
}

/** The centre of the drawn box of a shape, turned by its angle. */
function turnedCentre(s: Shape) {
	const t = ((s.angle ?? 0) * Math.PI) / 180
	return {
		x: s.x + (s.w / 2) * Math.cos(t) - (s.h / 2) * Math.sin(t),
		y: s.y + (s.w / 2) * Math.sin(t) + (s.h / 2) * Math.cos(t),
	}
}

const isBoard = (c: { r: number; g: number; b: number }) =>
	Math.abs(c.r - BOARD.r) <= 1 && Math.abs(c.g - BOARD.g) <= 1 && Math.abs(c.b - BOARD.b) <= 1
const isDarker = (c: { r: number; g: number; b: number }) =>
	c.r < BOARD.r - 2 || c.g < BOARD.g - 2 || c.b < BOARD.b - 2

// ---------------------------------------------------------------- image-import (shadow)

test.describe('An image is a shape that references an asset', () => {
	test('An image casts the shadow of its picture', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		await pressEscape(page)
		const surface = page.locator(`[data-shape-id="${image.id}"] [data-part="surface"]`)
		await expect(surface).toHaveAttribute('filter', 'url(#shape-shadow)')
		await expect(surface.locator('[data-part="picture"]')).toHaveAttribute('data-state', 'loaded')
		const box = await screenBox(page, image.id)
		const under = await pixelAt(page, { x: box.x + box.w / 2, y: box.y + box.h + 6 })
		expect(isDarker(under), JSON.stringify(under)).toBe(true)
	})

	test('An image can be turned', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		const centre = turnedCentre(image)
		await rotateTo(page, image.id, 90, { shift: true })
		const after = await readShape(page, image.id)
		expect(after.angle).toBe(90)
		await expect(page.getByTestId(`shape-${image.id}`)).toHaveAttribute('transform', /rotate\(90\)/)
		await expect(pictureOf(page, image.id)).toHaveAttribute('data-state', 'loaded')
		const now = turnedCentre(after)
		expect(now.x).toBeCloseTo(centre.x, 6)
		expect(now.y).toBeCloseTo(centre.y, 6)
		expect([after.w, after.h, after.asset]).toEqual([image.w, image.h, image.asset])
	})

	test('A transparent part of a picture casts no shadow', async ({ page }) => {
		await importImages(page, [
			{ name: 'half.png', mimeType: 'image/png', buffer: halfTransparentPng(200, 200) },
		])
		const image = await theImage(page)
		await pressEscape(page)
		await expect(pictureOf(page, image.id)).toHaveAttribute('data-state', 'loaded')
		const box = await screenBox(page, image.id)
		const opaque = await pixelAt(page, { x: box.x + box.w / 4, y: box.y + box.h + 6 })
		expect(isDarker(opaque), JSON.stringify(opaque)).toBe(true)
		const clear = await pixelAt(page, { x: box.x + (box.w * 3) / 4, y: box.y + box.h + 6 })
		expect(isBoard(clear), JSON.stringify(clear)).toBe(true)
	})
})

// ---------------------------------------------------------------- document-file

test.describe('Assets travel inside the file (images)', () => {
	test('An asset that no shape uses is not written', async ({ page }) => {
		await seedAsset(page, 'image/png', Uint8Array.from(png200x100().buffer))
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.names.some((n) => n.startsWith('assets/'))).toBe(false)
		expect(read.document.assets).toEqual([])
	})

	test('A deleted image leaves no asset in the file', async ({ page }) => {
		await importImages(page, [png200x100()])
		await page.keyboard.press('Delete')
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.names.some((n) => n.startsWith('assets/'))).toBe(false)
		expect(read.document.assets).toEqual([])
	})

	test('An undone import leaves no asset in the file', async ({ page }) => {
		await importImages(page, [png200x100()])
		await undo(page)
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.names.some((n) => n.startsWith('assets/'))).toBe(false)
		expect(read.document.assets).toEqual([])
	})

	test('A deleted image restored by undo keeps its asset', async ({ page }) => {
		await importImages(page, [png200x100()])
		const [asset] = await readAssets(page)
		await page.keyboard.press('Delete')
		await undo(page)
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.assets[`${asset?.id}.png`]).toEqual(asset?.bytes)
	})

	test('Two images of the same bytes are one entry', async ({ page }) => {
		await importImages(page, [png200x100()])
		await importImages(page, [png200x100()])
		const read = readTtufx((await saveFile(page)).bytes)
		expect(Object.keys(read.assets)).toHaveLength(1)
		expect(read.document.assets).toHaveLength(1)
		const named = read.document.shapes.filter((s) => s.kind === 'image').map((s) => s.asset)
		expect(named).toEqual([read.document.assets?.[0]?.id, read.document.assets?.[0]?.id])
	})
})

test.describe('Files that are refused (images)', () => {
	test('A file whose image names an undeclared asset is refused', async ({ page }) => {
		const bytes = buildTtufx({
			document: {
				shapes: [{ id: 'I', kind: 'image', x: 0, y: 0, w: 10, h: 10, asset: 'ab'.repeat(32) }],
				settings: { nonOverlap: true },
			},
		})
		const windows = page.context().pages().length
		await openFileRefused(page, bytes)
		expect(page.context().pages().length).toBe(windows)
		await expect(page.getByTestId('file-alert')).toHaveText('This file is not a valid document.')
	})
})

test.describe('The image of a shape travels in the file', () => {
	test('An image survives a save and an open', async ({ page }) => {
		await importImages(page, [png200x100()])
		const first = await theImage(page)
		await drag(page, { x: first.x + 100, y: first.y + 50 }, { x: first.x + 160, y: first.y + 20 })
		const moved = await theImage(page)
		expect(moved.x).not.toBe(first.x)
		const [asset] = await readAssets(page)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const [image] = await images(opened)
		expect(image).toMatchObject({ x: moved.x, y: moved.y, w: 200, h: 100, asset: moved.asset })
		await expect(pictureOf(opened, (image as Shape).id)).toHaveAttribute('data-state', 'loaded')
		const [again] = await readAssets(opened)
		expect(again).toEqual(asset)
	})

	test('A JPEG and an SVG survive a save and an open', async ({ page }) => {
		await importImages(page, [jpeg300x200(), svg120x80()])
		const file = await saveFile(page)
		const read = readTtufx(file.bytes)
		expect((read.document.assets ?? []).map((a) => a.mime).sort()).toEqual([
			'image/jpeg',
			'image/svg+xml',
		])
		const opened = await openFile(page, file.bytes, file.name)
		const found = await images(opened)
		expect(found).toHaveLength(2)
		for (const s of found)
			await expect(pictureOf(opened, s.id)).toHaveAttribute('data-state', 'loaded')
	})

	test('An image writes its kind and the identity of its asset', async ({ page }) => {
		await importImages(page, [png200x100()])
		const read = readTtufx((await saveFile(page)).bytes)
		const [image] = read.document.shapes.filter((s) => s.kind === 'image')
		const keys = Object.keys(image as object)
		for (const key of ['kind', 'x', 'y', 'w', 'h', 'asset']) expect(keys).toContain(key)
		for (const absent of ['text', 'fill', 'avatar', 'number']) expect(keys).not.toContain(absent)
		expect((image as Shape).asset).toBe(sha256(Uint8Array.from(png200x100().buffer)))
		expect(read.manifest.formatVersion).toBe(2)
	})

	test('A document without an image is unchanged', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 400, 400), bar('C', 'A', 150, 180, 100, 40)],
		})
		const text = new TextDecoder().decode(
			// The document of the file, as JSON text.
			Uint8Array.from(
				Buffer.from(JSON.stringify(readTtufx((await saveFile(page)).bytes).document)),
			),
		)
		expect(text).not.toContain('"image"')
		expect(text).not.toContain('"asset"')
	})

	test('Saving a document with an image is repeatable', async ({ page }) => {
		await page.clock.setFixedTime(new Date(NOW))
		await importImages(page, [png200x100()])
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

// ---------------------------------------------------------------- undo-redo

test.describe('Importing images is one undo step', () => {
	test('Undo removes the imported image', async ({ page }) => {
		await importImages(page, [png200x100()])
		await undo(page)
		expect(await images(page)).toEqual([])
		expect(await selectedIds(page)).toEqual([])
	})

	test('Redo brings back the same image', async ({ page }) => {
		await importImages(page, [png200x100()])
		const before = await theImage(page)
		await undo(page)
		await redo(page)
		const after = await theImage(page)
		expect(after).toEqual(before)
		await expect(pictureOf(page, after.id)).toHaveAttribute('data-state', 'loaded')
	})

	test('Importing a JPEG is one step', async ({ page }) => {
		await importImages(page, [jpeg300x200()])
		await undo(page)
		expect(await images(page)).toEqual([])
		await redo(page)
		expect(await images(page)).toHaveLength(1)
	})

	test('Importing an SVG is one step', async ({ page }) => {
		await importImages(page, [svg120x80()])
		await undo(page)
		expect(await images(page)).toEqual([])
		await redo(page)
		expect(await images(page)).toHaveLength(1)
	})

	test('Several files are one step', async ({ page }) => {
		await importImages(page, [png200x100(), jpeg300x200(), svg120x80()])
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await images(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('A drop is one step', async ({ page }) => {
		await dropFiles(page, [png200x100(), jpeg300x200()], { x: 500, y: 400 })
		expect(await images(page)).toHaveLength(2)
		await undo(page)
		expect(await images(page)).toEqual([])
	})

	test('A refused import adds no step', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)] })
		await click(page, { x: 150, y: 120 })
		await page.keyboard.press('ArrowRight')
		await importImages(page, [textFile('notes.png')])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShape(page, 'C')).x).toBe(100)
	})

	test('A canceled chooser keeps the redo stack', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)] })
		await click(page, { x: 150, y: 120 })
		await page.keyboard.press('ArrowRight')
		await undo(page)
		await cancelImportChooser(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect((await readShape(page, 'C')).x).toBe(101)
	})

	test('An import after an undo clears the redo stack', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)] })
		await click(page, { x: 150, y: 120 })
		await page.keyboard.press('ArrowRight')
		await undo(page)
		await importImages(page, [png200x100()])
		expect((await readHistory(page)).redo).toBe(0)
		await redo(page)
		expect((await readShape(page, 'C')).x).toBe(100)
	})

	test('Undo of an import restores the saved state', async ({ page }) => {
		await saveFile(page)
		await importImages(page, [png200x100()])
		expect(await page.title()).toBe('• TimeToUnfix')
		await undo(page)
		expect(await page.title()).toBe('TimeToUnfix')
	})

	test('Undo of the deletion of an image brings the image back', async ({ page }) => {
		await importImages(page, [png200x100()])
		const before = await theImage(page)
		await page.keyboard.press('Delete')
		await undo(page)
		const after = await theImage(page)
		expect(after).toEqual(before)
		await expect(pictureOf(page, after.id)).toHaveAttribute('data-state', 'loaded')
	})
})

// ------------------------------------------------------------ shape-lifecycle

test.describe('An imported image takes its place and its parent like an avatar', () => {
	test('An image goes in front of existing Crews and avatars', async ({ page }) => {
		const v = await viewBox(page, 0, 0)
		await seed(page, {
			shapes: [
				bar('C', undefined, v.x - 600, v.y - 400, 300, 44),
				{ id: 'V', kind: 'avatar', x: v.x - 500, y: v.y - 300, w: 32, h: 32 },
			],
		})
		await importImages(page, [png200x100()])
		const order = (await readShapes(page)).map((s) => s.id)
		const image = (await theImage(page)).id
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('C'))
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('V'))
	})

	test('An image goes in front of an existing Post-it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				postIt('P', c.x - 100, c.y - 100),
				{ id: 'X', kind: 'text', x: c.x - 300, y: c.y - 300, w: 200, h: 20.8 },
			],
		})
		await importImages(page, [png200x100()])
		const image = (await theImage(page)).id
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('P'))
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('X'))
		await pressEscape(page)
		await click(page, { x: c.x, y: c.y })
		expect(await selectedIds(page)).toEqual([image])
	})

	test('An image goes behind a Post-it', async ({ page }) => {
		// The image is imported in front of the Post-it, then sent to the back with the left
		// bracket (spec `shape-lifecycle`, `stacking-order`).
		await seed(page, {
			shapes: [bar('C', undefined, 100, 500, 300, 44), postIt('P', 100, 100)],
		})
		await importImages(page, [png200x100()])
		const image = (await theImage(page)).id
		expect(await selectedIds(page)).toEqual([image])
		await page.keyboard.press('[')
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(image)).toBeLessThan(order.indexOf('P'))
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('C'))
	})

	test('A Crew created later stays behind an image', async ({ page }) => {
		await importImages(page, [png200x100()])
		await page.getByTestId('palette-crewCapability').click()
		await click(page, { x: 200, y: 200 })
		const order = await readShapes(page)
		const crew = order.findIndex((s) => s.kind === 'crewCapability')
		const image = order.findIndex((s) => s.kind === 'image')
		expect(crew).toBeLessThan(image)
	})

	test('An image placed on a Crew bar takes it for parent', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				base('B', c.x - 400, c.y - 300, 800, 600),
				bar('C', 'B', c.x - 200, c.y - 22, 400, 44),
			],
		})
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		expect(image.parent).toBe('C')
		await drag(page, { x: c.x - 180, y: c.y }, { x: c.x - 180, y: c.y + 0.01 }, { steps: 1 })
		const before = await readShape(page, image.id)
		await drag(page, { x: c.x - 190, y: c.y - 10 }, { x: c.x - 90, y: c.y - 10 })
		expect((await readShape(page, image.id)).x).toBeCloseTo(before.x + 100, 1)
	})

	test('A shape created over an image belongs to the container below', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				base('B', c.x - 400, c.y - 300, 800, 600),
				bar('C', 'B', c.x - 200, c.y - 22, 400, 44),
			],
		})
		await importImages(page, [png200x100()])
		await page.getByTestId('palette-avatar').click()
		await click(page, { x: c.x, y: c.y })
		const avatar = (await readShapes(page)).find((s) => s.kind === 'avatar') as Shape
		expect(avatar.parent).toBe('C')
	})

	test('An image dropped on a Crew bar changes its parent', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				base('B', c.x - 500, c.y - 400, 1000, 800),
				bar('C', 'B', c.x - 100, c.y + 200, 300, 44),
			],
		})
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		expect(image.parent).toBe('B')
		await drag(page, { x: c.x, y: c.y }, { x: c.x + 50, y: c.y + 222 })
		const moved = await readShape(page, image.id)
		expect(moved.parent).toBe('C')
		const bar0 = await readShape(page, 'C')
		await drag(page, { x: bar0.x + 5, y: bar0.y + 22 }, { x: bar0.x + 105, y: bar0.y + 22 })
		expect((await readShape(page, image.id)).x).toBeCloseTo(moved.x + 100, 1)
	})

	test('Several images take their own parent', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x - 300, c.y - 150, 310, 300)] })
		await importImages(page, [png200x100(), jpeg300x200()])
		const [first, second] = await images(page)
		expect(first?.parent).toBe('T')
		expect(second?.parent).toBeUndefined()
	})

	test('Deleting the Turf deletes its image', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x - 300, c.y - 150, 600, 300)] })
		await importImages(page, [png200x100()])
		await click(page, { x: c.x - 280, y: c.y - 130 })
		expect(await selectedIds(page)).toEqual(['T'])
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toEqual([])
		await undo(page)
		expect((await readShapes(page)).map((s) => s.kind).sort()).toEqual(['image', 'turf'])
	})
})

// ---------------------------------------------------------------- shape-resize

test.describe('An image keeps the ratio of its picture when it is resized', () => {
	async function world(page: Page, file = png200x100()) {
		await importImages(page, [file])
		const image = await theImage(page)
		return { image, box: { x: image.x, y: image.y, w: image.w, h: image.h } }
	}

	test('A corner handle keeps the ratio', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('br', box)
		await drag(page, from, { x: from.x + 40, y: from.y + 10 })
		const after = await readShape(page, image.id)
		expect(after.w / after.h).toBeCloseTo(2, 3)
		expect(after.x).toBe(box.x)
		expect(after.y).toBe(box.y)
		expect(after.w).toBeGreaterThan(200)
	})

	test('A side handle keeps the ratio', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('r', box)
		await drag(page, from, { x: from.x + 20, y: from.y })
		const after = await readShape(page, image.id)
		expect(after.w).toBeCloseTo(220, 2)
		expect(after.h).toBeCloseTo(110, 2)
		expect(after.x).toBe(box.x)
		expect(after.y + after.h / 2).toBeCloseTo(box.y + box.h / 2, 2)
	})

	test('A top or bottom handle keeps the ratio', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('b', box)
		await drag(page, from, { x: from.x, y: from.y + 10 })
		const after = await readShape(page, image.id)
		expect(after.w).toBeCloseTo(220, 2)
		expect(after.h).toBeCloseTo(110, 2)
		expect(after.y).toBe(box.y)
		expect(after.x + after.w / 2).toBeCloseTo(box.x + box.w / 2, 2)
	})

	test('Shift changes nothing', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('br', box)
		await page.keyboard.down('Shift')
		await drag(page, from, { x: from.x + 37, y: from.y + 11 })
		await page.keyboard.up('Shift')
		const withShift = await readShape(page, image.id)
		await undo(page)
		await drag(page, from, { x: from.x + 37, y: from.y + 11 })
		const without = await readShape(page, image.id)
		expect(withShift).toEqual(without)
	})

	test('Alt resizes about the center and keeps the ratio', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('br', box)
		await page.keyboard.down('Alt')
		await drag(page, from, { x: from.x + 40, y: from.y })
		await page.keyboard.up('Alt')
		const after = await readShape(page, image.id)
		expect(after.x + after.w / 2).toBeCloseTo(box.x + box.w / 2, 2)
		expect(after.y + after.h / 2).toBeCloseTo(box.y + box.h / 2, 2)
		expect(after.w / after.h).toBeCloseTo(2, 3)
	})

	test('An image stops at 24 on its shorter side', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('br', box)
		await drag(page, from, { x: box.x - 60, y: box.y - 60 })
		const after = await readShape(page, image.id)
		expect(after.w).toBeCloseTo(48, 2)
		expect(after.h).toBeCloseTo(24, 2)
		expect(after.x).toBe(box.x)
		expect(after.y).toBe(box.y)
	})

	test('A square image stops at 24 by 24', async ({ page }) => {
		const { image, box } = await world(page, {
			name: 'sq.png',
			mimeType: 'image/png',
			buffer: pngOf(100, 100),
		})
		const from = handlePoint('br', box)
		await drag(page, from, { x: box.x - 60, y: box.y - 60 })
		const after = await readShape(page, image.id)
		expect(after.w).toBeCloseTo(24, 2)
		expect(after.h).toBeCloseTo(24, 2)
	})

	test('Resizing an image is one undo step', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('br', box)
		const steps = (await readHistory(page)).undo
		await drag(page, from, { x: from.x + 60, y: from.y + 30 })
		const enlarged = await readShape(page, image.id)
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect(await readShape(page, image.id)).toMatchObject({ w: 200, h: 100 })
		await redo(page)
		expect(await readShape(page, image.id)).toEqual(enlarged)
	})

	test('Escape cancels the resize of an image', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('br', box)
		const steps = (await readHistory(page)).undo
		await drag(page, from, { x: from.x + 60, y: from.y + 30 }, { release: false })
		await pressEscape(page)
		await page.mouse.up()
		expect(await readShape(page, image.id)).toMatchObject({ w: 200, h: 100 })
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('A size command leaves an image as it is', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [bar('C', undefined, c.x + 300, c.y - 300, 300, 44)] })
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		await click(page, { x: c.x + 400, y: c.y - 280 })
		await page.keyboard.down('Shift')
		await click(page, { x: image.x + 100, y: image.y + 50 })
		await page.keyboard.up('Shift')
		expect((await selectedIds(page)).length).toBe(2)
		await page.getByTestId('compose-sameWidth').click()
		expect(await readShape(page, image.id)).toMatchObject({ w: 200, h: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ w: 300, h: 44 })
	})

	test('An image keeps its size when its Base is resized', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [base('B', c.x - 300, c.y - 280, 600, 560)] })
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		expect(image.parent).toBe('B')
		await click(page, { x: c.x - 280, y: c.y })
		expect(await selectedIds(page)).toEqual(['B'])
		const b = await readShape(page, 'B')
		const from = handlePoint('br', b)
		await drag(page, from, { x: from.x + 100, y: from.y + 100 })
		expect((await readShape(page, 'B')).w).toBeGreaterThan(600)
		const after = await readShape(page, image.id)
		expect(after).toMatchObject({ w: 200, h: 100, parent: 'B' })
	})

	test('The picture fills the resized box', async ({ page }) => {
		const { image, box } = await world(page)
		const from = handlePoint('br', box)
		await drag(page, from, { x: from.x + 60, y: from.y + 30 })
		const after = await readShape(page, image.id)
		const picture = pictureOf(page, image.id)
		expect(Number(await picture.getAttribute('width'))).toBeCloseTo(after.w, 2)
		expect(Number(await picture.getAttribute('height'))).toBeCloseTo(after.h, 2)
		expect(await picture.getAttribute('preserveAspectRatio')).toBe('none')
	})
})

// ---------------------------------------------------------------- shape-definitions

test.describe('Every kind has one definition in the table (images)', () => {
	test('The image is the only kind that shows an asset', async ({ page }) => {
		const defs = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		// 51 kinds since `frames` (spec `shape-definitions` changed).
		expect(defs).toHaveLength(51)
		// The card is the only other kind that shows an asset (spec `unfix-cards`): it keeps the
		// fixed ratio of 200 to 214 and a banner strip, the image keeps the ratio of its picture.
		expect(defs.filter((d) => d.image).map((d) => d.key)).toEqual(['image', 'card'])
		expect(defs.filter((d) => d.resize?.keepOwnRatio).map((d) => d.key)).toEqual(['image'])
		const card = defs.find((d) => d.key === 'card')
		expect(card?.resize?.keepRatio).toBeCloseTo(200 / 214, 9)
		expect(card?.image?.strip).toBe(0.07)
		expect(defs.filter((d) => (d.image?.strip ?? 0) > 0).map((d) => d.key)).toEqual(['card'])
	})

	test('The image is a contained shape that contains nothing and is hit on its whole surface', async ({
		page,
	}) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				base('B', c.x - 500, c.y - 400, 1000, 800),
				bar('C', 'B', c.x - 150, c.y - 22, 300, 44),
			],
		})
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		expect(image.parent).toBe('C')
		const barBefore = await readShape(page, 'C')
		await drag(page, { x: image.x + 100, y: image.y + 50 }, { x: image.x + 150, y: image.y + 50 })
		expect((await readShape(page, 'C')).x).toBe(barBefore.x)
		expect((await readShape(page, image.id)).x).toBeCloseTo(image.x + 50, 1)
		const movedBar = await readShape(page, 'C')
		await drag(
			page,
			{ x: movedBar.x + 5, y: movedBar.y + 22 },
			{ x: movedBar.x + 45, y: movedBar.y + 22 },
		)
		expect((await readShape(page, image.id)).x).toBeCloseTo(image.x + 90, 1)
		// Nothing dropped on the image became its member.
		expect((await readShapes(page)).filter((s) => s.parent === image.id)).toEqual([])
	})

	test('The image has no text, casts the shadow and rotates', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = await theImage(page)
		await page.mouse.dblclick(...(await xy(page, { x: image.x + 100, y: image.y + 50 })))
		expect(await page.evaluate(() => window.__e2e?.readEditing())).toBeNull()
		// Since `image-shadow-rotation` the image casts the shadow of every element and rotates (the
		// name of the scenario is kept, which the validator requires).
		await expect(
			page.locator(`[data-shape-id="${image.id}"] [data-part="surface"][filter]`),
		).toHaveCount(1)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(1)
	})

	test('The image is painted below the Post-it and above the avatars', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, c.x - 300, c.y - 22, 600, 44),
				{ id: 'V', kind: 'avatar', x: c.x - 200, y: c.y - 16, w: 32, h: 32 },
				postIt('P', c.x + 200, c.y + 100),
			],
		})
		await importImages(page, [png200x100()])
		// The image is imported on top of the free stack; sending it to the back never takes it
		// below an unFIX element (spec `shape-definitions`, `stacking-order`).
		await page.keyboard.press('[')
		const order = (await readShapes(page)).map((s) => s.id)
		const image = (await theImage(page)).id
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('C'))
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('V'))
		expect(order.indexOf(image)).toBeLessThan(order.indexOf('P'))
	})
})

// ---------------------------------------------------------------------------- i18n

test.describe('The image import is named in both languages', () => {
	const NS = 'xmlns="http://www.w3.org/2000/svg"'
	const big = () => ({
		name: 'big.png',
		mimeType: 'image/png',
		buffer: Buffer.concat([pngOf(2, 2), Buffer.alloc(20 * 1024 * 1024 + 1 - pngOf(2, 2).length)]),
	})
	const bad = () =>
		svgFile('bad.svg', `<svg ${NS}><style>@import url(https://example.com/a.css);</style></svg>`)
	const name = (page: Page) => page.getByTestId('palette-import-image').getAttribute('aria-label')

	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The button is named in French', async ({ page }) => {
			await chooseLanguage(page, 'fr')
			expect(await name(page)).toBe('Importer une image')
		})

		test('The button is named in English', async ({ page }) => {
			expect(await name(page)).toBe('Import image')
		})
	})

	test('Switching changes the name of the button at once', async ({ page }) => {
		expect(await name(page)).toBe('Import image')
		await chooseLanguage(page, 'fr')
		expect(await name(page)).toBe('Importer une image')
		await page.getByTestId('palette-import-image').hover()
		await expect(page.getByRole('tooltip')).toHaveText('Importer une image')
	})

	test('The too large message is written in both languages', async ({ page }) => {
		await importImages(page, [big()])
		expect(await fileAlert(page)).toBe('big.png: The file is too large (over 20 MB).')
		await chooseLanguage(page, 'fr')
		await importImages(page, [big()])
		expect(await fileAlert(page)).toBe('big.png: Le fichier est trop volumineux (plus de 20 Mo).')
	})

	test('The unsupported message is written in both languages', async ({ page }) => {
		await importImages(page, [textFile('notes.png')])
		expect(await fileAlert(page)).toBe('notes.png: This file is not a supported image.')
		await chooseLanguage(page, 'fr')
		await importImages(page, [textFile('notes.png')])
		expect(await fileAlert(page)).toBe("notes.png: Ce fichier n'est pas une image prise en charge.")
	})

	test('The unsafe message is written in both languages', async ({ page }) => {
		await importImages(page, [bad()])
		expect(await fileAlert(page)).toBe('bad.svg: This SVG cannot be made safe.')
		await chooseLanguage(page, 'fr')
		await importImages(page, [bad()])
		expect(await fileAlert(page)).toBe('bad.svg: Ce SVG ne peut pas être rendu sûr.')
	})

	test('Switching the language rewrites a shown alert', async ({ page }) => {
		await importImages(page, [textFile('notes.png')])
		expect(await fileAlert(page)).toBe('notes.png: This file is not a supported image.')
		await chooseLanguage(page, 'fr')
		expect(await fileAlert(page)).toBe("notes.png: Ce fichier n'est pas une image prise en charge.")
	})

	test('Every kind still has a different name', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		// 51 kinds since `frames` (spec `shape-definitions` changed: the frame row).
		expect(kinds).toHaveLength(51)
		for (const language of ['en', 'fr'] as const) {
			const names = kinds.map((d) => dictionaries[language][d.nameKey as Key])
			expect(names.filter((n) => !n)).toHaveLength(0)
			expect(new Set(names).size).toBe(51)
			expect(dictionaries[language]['kind.image']).toBe('Image')
			expect(dictionaries[language]['kind.card']).toBe(language === 'en' ? 'Card' : 'Carte')
		}
	})

	test('The two dictionaries hold the same keys', async () => {
		expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.fr).sort())
		for (const key of [
			'toolbar.importImage',
			'kind.image',
			'error.imageTooLarge',
			'error.imageUnsupported',
			'error.imageUnsafe',
		] as const) {
			expect(dictionaries.en[key]).toBeTruthy()
			expect(dictionaries.fr[key]).toBeTruthy()
		}
	})
})

async function xy(page: Page, p: { x: number; y: number }): Promise<[number, number]> {
	const s = await page.evaluate((pt) => window.__e2e?.toScreen(pt), p)
	if (!s) throw new Error('hook not ready')
	return [s.x, s.y]
}

void fileAlert
void manifestOf
void readDocument

// ------------------------------------------- placement shared with the cards (unfix-cards)

test.describe('The placement of images serves other image kinds without changing the images', () => {
	const centerOfShape = (s: Shape) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 })

	test('Importing the same picture twice still stacks at the center', async ({ page }) => {
		await importImages(page, [png200x100()])
		await importImages(page, [png200x100()])
		const found = await images(page)
		expect(found).toHaveLength(2)
		const c = await viewCenter(page)
		for (const image of found) {
			expect(centerOfShape(image).x).toBeCloseTo(c.x, 2)
			expect(centerOfShape(image).y).toBeCloseTo(c.y, 2)
		}
		expect(await readAssets(page)).toHaveLength(1)
	})

	test('Importing two files still cascades them', async ({ page }) => {
		await addCard(page)
		await importImages(page, [png200x100(), jpeg300x200()])
		const [png, jpeg] = await images(page)
		const c = await viewCenter(page)
		expect(centerOfShape(png as Shape).x).toBeCloseTo(c.x, 2)
		expect(centerOfShape(png as Shape).y).toBeCloseTo(c.y, 2)
		expect(centerOfShape(jpeg as Shape).x).toBeCloseTo(c.x + 24, 2)
		expect(centerOfShape(jpeg as Shape).y).toBeCloseTo(c.y + 24, 2)
	})

	test('An image is not stacked by a card', async ({ page }) => {
		await openCards(page)
		for (let i = 0; i < 3; i++) await pressCard(page, 'crew-types', 1)
		await closeCards(page)
		await importImages(page, [png200x100()])
		const [image] = await images(page)
		const c = await viewCenter(page)
		expect(centerOfShape(image as Shape).x).toBeCloseTo(c.x, 2)
		expect(centerOfShape(image as Shape).y).toBeCloseTo(c.y, 2)
		expect(image).toMatchObject({ w: 200, h: 100 })
	})

	test('A card and an image are two kinds of one pipeline', async ({ page }) => {
		await importImages(page, [png200x100()])
		await addCard(page)
		const read = readTtufx((await saveFile(page)).bytes)
		const shapes = read.document.shapes as Shape[]
		expect(shapes.map((s) => s.kind).sort()).toEqual(['card', 'image'])
		expect(shapes.every((s) => typeof s.asset === 'string')).toBe(true)
		expect(Object.keys(read.assets)).toHaveLength(2)
		expect(read.manifest.formatVersion).toBe(2)
	})

	test('A deck is one undo step like an import', async ({ page }) => {
		await addDeck(page)
		await importImages(page, [png200x100()])
		await undo(page)
		expect(await images(page)).toEqual([])
		expect(await cards(page)).toHaveLength(8)
	})
})
