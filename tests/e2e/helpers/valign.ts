import type { Page } from '@playwright/test'
import type { Shape } from '../../../apps/editor/src/core-pkg/board'
import { lettersOf, part, type Rect, readShape, seed } from './editor'

/** The three choices of the vertical alignment of a label (spec `text-style`). */
export type Valign = 'top' | 'middle' | 'bottom'

export const VALIGNS: readonly Valign[] = ['top', 'middle', 'bottom']

/**
 * The text frame of a shape in document units: the rectangle the scene draws its label in (the
 * default area of its kind, or the stored text box), read from the drawing. An upright shape.
 */
export async function labelFrame(page: Page, id: string): Promise<Rect> {
	const shape = await readShape(page, id)
	const label = part(page, id, 'label')
	return {
		x: shape.x + Number(await label.getAttribute('x')),
		y: shape.y + Number(await label.getAttribute('y')),
		w: Number(await label.getAttribute('width')),
		h: Number(await label.getAttribute('height')),
	}
}

export interface LabelGaps {
	/** The space between the top of the frame and the first line, in document units. */
	top: number
	/** The space between the last line and the bottom of the frame. */
	bottom: number
	letters: Rect
	frame: Rect
}

/**
 * The block of lines drawn for a shape in document units: the union of the boxes of the blocks
 * (paragraphs, headings, lists) of its text, whose line boxes include the leading above the first
 * line and below the last one. Null when no text is drawn.
 */
export async function blockOf(page: Page, id: string): Promise<Rect | null> {
	const box = await page.evaluate((shapeId) => {
		const root = document.querySelector(`[data-testid="text-${shapeId}"]`)
		if (!root || root.children.length === 0) return null
		let left = Number.POSITIVE_INFINITY
		let top = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		for (const child of root.children) {
			const r = child.getBoundingClientRect()
			left = Math.min(left, r.left)
			top = Math.min(top, r.top)
			right = Math.max(right, r.right)
			bottom = Math.max(bottom, r.bottom)
		}
		return { x: left, y: top, w: right - left, h: bottom - top }
	}, id)
	const camera = await page.evaluate(() => window.__e2e?.readCamera())
	const board = await page.getByTestId('board').boundingBox()
	if (!box || !camera || !board) return null
	return {
		x: (box.x - board.x) / camera.zoom + camera.x,
		y: (box.y - board.y) / camera.zoom + camera.y,
		w: box.w / camera.zoom,
		h: box.h / camera.zoom,
	}
}

/**
 * Where the drawn lines of a label sit in their frame: the space above the first line and below
 * the last one, measured on the line boxes (`blockOf`) so that the leading above and below a line
 * is not mistaken for space: the top choice leaves the padding above, the bottom choice the same
 * below, the middle choice the two spaces equal. `letters` is the box of the letters alone.
 */
export async function labelGaps(page: Page, id: string): Promise<LabelGaps> {
	const frame = await labelFrame(page, id)
	const letters = await lettersOf(page, id)
	const block = await blockOf(page, id)
	if (!letters || !block) throw new Error(`no text is drawn for ${id}`)
	return {
		top: block.y - frame.y,
		bottom: frame.y + frame.h - (block.y + block.h),
		letters,
		frame,
	}
}

/** Seeds one shape with the given vertical alignment (none for the default) and measures it. */
export async function gapsWith(page: Page, shape: Shape, align?: Valign): Promise<LabelGaps> {
	await seed(page, { shapes: [align === undefined ? shape : { ...shape, verticalAlign: align }] })
	return labelGaps(page, shape.id)
}

/**
 * The letters of the open text editor in document units, or null when none is open: the union of
 * the text nodes of the editor element, read as `lettersOf` reads the drawn ones.
 */
export async function editorLetters(page: Page): Promise<Rect | null> {
	const box = await page.evaluate(() => {
		const root = document.querySelector('[data-testid="text-editor-input"]')
		if (!root) return null
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
		let left = Number.POSITIVE_INFINITY
		let top = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (!(node.textContent ?? '').trim()) continue
			const range = document.createRange()
			range.selectNodeContents(node)
			for (const r of range.getClientRects()) {
				left = Math.min(left, r.left)
				top = Math.min(top, r.top)
				right = Math.max(right, r.right)
				bottom = Math.max(bottom, r.bottom)
			}
		}
		if (left === Number.POSITIVE_INFINITY) return null
		return { x: left, y: top, w: right - left, h: bottom - top }
	})
	if (!box) return null
	const camera = await page.evaluate(() => window.__e2e?.readCamera())
	const board = await page.getByTestId('board').boundingBox()
	if (!camera || !board) return null
	return {
		x: (box.x - board.x) / camera.zoom + camera.x,
		y: (box.y - board.y) / camera.zoom + camera.y,
		w: box.w / camera.zoom,
		h: box.h / camera.zoom,
	}
}

/** The group of the three vertical alignment buttons of the text toolbar. */
export const valignGroup = (page: Page) => page.getByTestId('text-valign')

/** One of the three buttons of the vertical alignment group. */
export const valignButton = (page: Page, value: Valign) => page.getByTestId(`text-valign-${value}`)

/** The vertical alignment buttons that are shown as pressed, in the order top, middle, bottom. */
export async function pressedValigns(page: Page): Promise<Valign[]> {
	const pressed: Valign[] = []
	for (const value of VALIGNS) {
		if ((await valignButton(page, value).getAttribute('aria-pressed')) === 'true') {
			pressed.push(value)
		}
	}
	return pressed
}
