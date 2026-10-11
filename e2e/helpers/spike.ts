import type { Page } from '@playwright/test'
import { ellipsePolygon, type Footprint, footprint, rectPolygon } from '../../src/spike/geometry'
import { readShapes, type ShapeSnapshot } from './editor'

export const BASE = 'spike-base'
export const FORUM = 'spike-forum'
export const TURF = 'spike-turf'
export const CREW = 'spike-crew'
export const POSTIT = 'spike-postit'

export const BASE_SIZE = { w: 240, h: 240 }

/** Seeds an empty Base. Fixture setup through the e2e hook, never the behavior under test. */
export async function seedBase(
	page: Page,
	id: string,
	at: { x: number; y: number },
	size: { w: number; h: number } = BASE_SIZE,
): Promise<void> {
	await seedRaw(page, [{ id, type: BASE, x: at.x, y: at.y, props: size }])
}

/** Seeds a member (or a free shape when `parent` is omitted). `x`, `y` are in the parent space. */
export async function seedShape(
	page: Page,
	type: string,
	id: string,
	at: { x: number; y: number },
	size: { w: number; h: number },
	parent?: string,
): Promise<void> {
	await seedRaw(page, [
		{ id, type, x: at.x, y: at.y, props: size, ...(parent ? { parentId: parent } : {}) },
	])
}

async function seedRaw(page: Page, shapes: Record<string, unknown>[]): Promise<void> {
	await page.evaluate((list) => {
		const editor = window.__e2e?.editor
		if (!editor) throw new Error('editor not ready')
		window.__e2e?.bypass(() => {
			editor.run(
				() => {
					editor.createShapes(list as never)
				},
				{ history: 'ignore' },
			)
		})
		editor.selectNone()
	}, shapes)
}

/** Shape ids in drawing order, back to front. */
export async function zOrder(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const editor = window.__e2e?.editor
		if (!editor) throw new Error('editor not ready')
		return editor.getCurrentPageShapesSorted().map((s) => s.id as string)
	})
}

/** True when `a` is drawn behind `b`. */
export async function isBehind(page: Page, a: string, b: string): Promise<boolean> {
	const order = await zOrder(page)
	return order.indexOf(a) < order.indexOf(b)
}

/** The editor clip mask of a shape: undefined when nothing clips it. */
export async function clipMaskOf(page: Page, id: string): Promise<unknown> {
	return page.evaluate((shapeId) => {
		const editor = window.__e2e?.editor
		if (!editor) throw new Error('editor not ready')
		return editor.getShapeMask(shapeId as never) ?? null
	}, id)
}

/**
 * Footprint of a Base from a snapshot: its ellipse from the position and size props
 * (page-level, unrotated), and the page bounds of its members.
 */
export function footprintOf(shapes: ShapeSnapshot[], baseId: string): Footprint {
	const base = shapes.find((s) => s.id === baseId)
	if (!base) throw new Error(`base not found: ${baseId}`)
	const size = base.props as { w: number; h: number }
	const outline = ellipsePolygon({ x: base.x, y: base.y, w: size.w, h: size.h })
	const members = shapes
		.filter((s) => s.parentId === baseId)
		.map((s) => rectPolygon({ x: s.bounds.x, y: s.bounds.y, w: s.bounds.w, h: s.bounds.h }))
	return footprint(outline, members)
}

export async function footprintsOnPage(page: Page): Promise<Map<string, Footprint>> {
	const shapes = await readShapes(page)
	const out = new Map<string, Footprint>()
	for (const s of shapes) if (s.type === BASE) out.set(s.id, footprintOf(shapes, s.id))
	return out
}
