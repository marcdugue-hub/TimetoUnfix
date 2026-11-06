import type { Page } from '@playwright/test'
import type { Shape } from '../../src/core-pkg/board'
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
 * Where the drawn letters of a label sit in their frame: the space above and below them. The
 * letters are the union of the text nodes, so that the padding and the leading are symmetrical
 * and the same for the three choices: the top choice has the padding above, the bottom choice the
 * same below, the middle choice the two spaces equal.
 */
export async function labelGaps(page: Page, id: string): Promise<LabelGaps> {
	const frame = await labelFrame(page, id)
	const letters = await lettersOf(page, id)
	if (!letters) throw new Error(`no text is drawn for ${id}`)
	return {
		top: letters.y - frame.y,
		bottom: frame.y + frame.h - (letters.y + letters.h),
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
