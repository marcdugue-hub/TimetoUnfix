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

/** The ids of the connectors of the current page, in the paint order. */
export async function connectorIds(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook
			.readDocument()
			.shapes.filter((s) => s.kind === 'connector')
			.map((s) => s.id)
	})
}

/** The attachment of an end of the connector `id`: `shape:anchor`, or `free` for a free end. */
export async function attachmentOf(page: Page, id: string, end: 'from' | 'to'): Promise<string> {
	return page.evaluate(
		([i, e]) => {
			const hook = window.__e2e
			if (!hook) throw new Error('hook not ready')
			const s = hook.readDocument().shapes.find((x) => x.id === i) as
				| { connector?: Record<string, { shape?: string; anchor?: string }> }
				| undefined
			const c = s?.connector?.[e]
			if (!c) throw new Error(`no connector ${i}`)
			return c.shape ? `${c.shape}:${c.anchor}` : 'free'
		},
		[id, end] as const,
	)
}

/** Presses at a document point, moves to another in steps, and holds the button down. */
export async function drawFrom(
	page: Page,
	from: { x: number; y: number },
	to: { x: number; y: number },
	opts: { release?: boolean; steps?: number } = {},
): Promise<void> {
	const a = await page.evaluate((p) => window.__e2e?.toScreen(p), from)
	const b = await page.evaluate((p) => window.__e2e?.toScreen(p), to)
	if (!a || !b) throw new Error('hook not ready')
	await page.mouse.move(a.x, a.y)
	await page.mouse.down()
	await page.mouse.move(b.x, b.y, { steps: opts.steps ?? 12 })
	if (opts.release !== false) await page.mouse.up()
}

/**
 * An arrowhead of a connector as the board draws it (change `connector-style`, design D5): its
 * kind, its element, its vertices in document units (`data-points`; the centre of a circle) and
 * its paint, read from `[data-part="head-start"]` or `[data-part="head-end"]` of the connector.
 */
export interface HeadReadout {
	kind: string
	tag: string
	points: [number, number][]
	r: number | null
	stroke: string | null
	fill: string | null
	strokeWidth: number | null
	dasharray: string | null
	linecap: string | null
	linejoin: string | null
}

/** The head drawn at `end` of the connector `id`, or null when none is drawn there. */
export async function readHead(
	page: Page,
	id: string,
	end: 'start' | 'end',
): Promise<HeadReadout | null> {
	const heads = await page
		.locator(`[data-shape-id="${id}"] [data-part="head-${end}"]`)
		.evaluateAll((nodes) =>
			nodes.map((el) => {
				const num = (name: string) => {
					const v = el.getAttribute(name)
					return v === null ? null : Number(v)
				}
				return {
					kind: el.getAttribute('data-head') ?? '',
					tag: el.tagName.toLowerCase(),
					points: (el.getAttribute('data-points') ?? '')
						.trim()
						.split(/\s+/)
						.filter((p) => p !== '')
						.map((p) => {
							const [x, y] = p.split(',').map(Number)
							return [Math.round((x ?? 0) * 100) / 100, Math.round((y ?? 0) * 100) / 100] as [
								number,
								number,
							]
						}),
					r: num('r'),
					stroke: el.getAttribute('stroke'),
					fill: el.getAttribute('fill'),
					strokeWidth: num('stroke-width'),
					dasharray: el.getAttribute('stroke-dasharray'),
					linecap: el.getAttribute('stroke-linecap'),
					linejoin: el.getAttribute('stroke-linejoin'),
				}
			}),
		)
	if (heads.length > 1) throw new Error(`${heads.length} heads at the ${end} of ${id}`)
	return heads[0] ?? null
}

/** The points of a head as a set: sorted, so that a test does not depend on their order. */
export function pointSet(points: readonly [number, number][]): [number, number][] {
	return [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
}
