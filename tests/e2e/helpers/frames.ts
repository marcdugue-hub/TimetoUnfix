import type { Page } from '@playwright/test'
import type { Shape } from '../../../apps/editor/src/core-pkg/board'
import { readCamera } from './editor'

/** A frame of the document (spec `frames`), 1280 by 720 unless said, named `name` when given. */
export function frame(f: {
	id: string
	x: number
	y: number
	w?: number
	h?: number
	name?: string
}): Shape {
	return {
		id: f.id,
		kind: 'frame',
		x: f.x,
		y: f.y,
		w: f.w ?? 1280,
		h: f.h ?? 720,
		...(f.name === undefined ? {} : { name: f.name }),
	}
}

/** A frame as the board draws it (`data-part="frame"`), read from the drawing, not the document. */
export interface FrameReadout {
	id: string
	/** The drawn name, or null when none is drawn. */
	name: string | null
	/** The box of the drawn rectangle, in document units. */
	box: { x: number; y: number; w: number; h: number }
	stroke: string | null
	fill: string | null
	/** The width of the line, in screen pixels. */
	strokeWidth: number
	dash: string | null
	/** The size of the name on the screen, in pixels, or null when no name is drawn. */
	fontSize: number | null
	nameFill: string | null
	/** The left end of the name and its baseline, in screen pixels of the board. */
	nameX: number | null
	nameY: number | null
	/** The left edge and the top edge of the rectangle, in screen pixels of the board. */
	left: number
	top: number
	/** The frame casts a shadow: an element of it carries a filter. */
	shadow: boolean
	label: string | null
	title: string | null
}

/** Every frame the board draws, in paint order. */
export async function readFrames(page: Page): Promise<FrameReadout[]> {
	const c = await readCamera(page)
	const raw = await page.locator('[data-part="frame"]').evaluateAll((nodes) =>
		nodes.map((n) => {
			const rect = n.querySelector('rect')
			const text = n.querySelector('text')
			const num = (e: Element | null, a: string) => Number(e?.getAttribute(a) ?? 'NaN')
			return {
				id: n.getAttribute('data-shape') ?? '',
				name: text?.textContent ?? null,
				x: num(rect, 'x'),
				y: num(rect, 'y'),
				w: num(rect, 'width'),
				h: num(rect, 'height'),
				stroke: rect?.getAttribute('stroke') ?? null,
				fill: rect?.getAttribute('fill') ?? null,
				strokeWidth: num(rect, 'stroke-width'),
				dash: rect?.getAttribute('stroke-dasharray') ?? null,
				fontSize: text ? Number.parseFloat(getComputedStyle(text).fontSize) : null,
				nameFill: text?.getAttribute('fill') ?? null,
				nameX: text ? num(text, 'x') : null,
				nameY: text ? num(text, 'y') : null,
				shadow: n.querySelector('[filter]') !== null || n.hasAttribute('filter'),
				label: n.getAttribute('aria-label'),
				title: n.querySelector('title')?.textContent ?? null,
			}
		}),
	)
	return raw.map((r) => ({
		id: r.id,
		name: r.name,
		box: { x: r.x / c.zoom + c.x, y: r.y / c.zoom + c.y, w: r.w / c.zoom, h: r.h / c.zoom },
		stroke: r.stroke,
		fill: r.fill,
		strokeWidth: r.strokeWidth,
		dash: r.dash,
		fontSize: r.fontSize,
		nameFill: r.nameFill,
		nameX: r.nameX,
		nameY: r.nameY,
		left: r.x,
		top: r.y,
		shadow: r.shadow,
		label: r.label,
		title: r.title,
	}))
}

/** The frames of the document, in paint order. */
export function framesOf(shapes: readonly Shape[]): Shape[] {
	return shapes.filter((s) => s.kind === 'frame')
}

/** The middle of the drawn name of a frame, in client coordinates (for the Playwright mouse). */
export async function frameNameCenter(page: Page, id: string): Promise<{ x: number; y: number }> {
	const box = await page
		.locator(`[data-part="frame"][data-shape="${id}"] [data-part="frame-name"]`)
		.boundingBox()
	if (!box) throw new Error(`no name drawn for ${id}`)
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
