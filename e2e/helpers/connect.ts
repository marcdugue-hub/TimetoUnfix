import type { Page } from '@playwright/test'
import type { Anchor } from './fixtures'

/**
 * The connection handles (change `connectors-draw`, design D7): what the board draws for the only
 * selected connectable shape and for the lit elements while an end is dragged. Each handle carries
 * its shape, its anchor and its centre in document units, so a test reads the drawing, not pixels.
 */
export interface ConnectionHandleReadout {
	shape: string
	anchor: Anchor
	x: number
	y: number
	r: number
	fill: string
	stroke: string
	strokeWidth: number
}

/** The connection handles drawn now, in the order of the drawing. */
export async function readConnectionHandles(page: Page): Promise<ConnectionHandleReadout[]> {
	return page.locator('[data-part="connection-handle"]').evaluateAll((nodes) =>
		nodes.map((el) => ({
			shape: el.getAttribute('data-shape') ?? '',
			anchor: (el.getAttribute('data-anchor') ?? '') as Anchor,
			x: Number(el.getAttribute('data-x')),
			y: Number(el.getAttribute('data-y')),
			r: Number(el.getAttribute('r')),
			fill: el.getAttribute('fill') ?? '',
			stroke: el.getAttribute('stroke') ?? '',
			strokeWidth: Number(el.getAttribute('stroke-width')),
		})),
	)
}

/** The centres of the drawn connection handles, `[shape, anchor, x, y]`, x and y to a hundredth. */
export async function connectionHandlePoints(
	page: Page,
): Promise<[string, Anchor, number, number][]> {
	const round = (v: number) => Math.round(v * 100) / 100
	return (await readConnectionHandles(page)).map((h) => [h.shape, h.anchor, round(h.x), round(h.y)])
}

/**
 * The centre of the connection handle of `anchor` of an upright box, in document units: 14 screen
 * pixels outside the middle of the side (design D1).
 */
export function connectionPoint(
	box: { x: number; y: number; w: number; h: number },
	anchor: Anchor,
	zoom = 1,
): { x: number; y: number } {
	const d = 14 / zoom
	switch (anchor) {
		case 'top':
			return { x: box.x + box.w / 2, y: box.y - d }
		case 'right':
			return { x: box.x + box.w + d, y: box.y + box.h / 2 }
		case 'bottom':
			return { x: box.x + box.w / 2, y: box.y + box.h + d }
		case 'left':
			return { x: box.x - d, y: box.y + box.h / 2 }
	}
}
