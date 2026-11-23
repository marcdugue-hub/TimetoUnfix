import { exportBox, MARGIN, type Rect } from './box'
import type { DialogFormat } from './choices'

/**
 * The scopes of an export (spec `export`, change `frames`, design D12): which drawn parts a file
 * keeps and which box it has. Pure functions, so that a unit test checks them without a browser.
 */

/** A shape of the page as the scope reads it: its id, its parent and whether it is a frame. */
export interface ScopeShape {
	id: string
	parent?: string | undefined
	frame: boolean
}

/** A drawn part as the scope reads it: its id and the rect the box of the export would add. */
export interface ScopePart {
	id: string
	rect: Rect
	shadow: boolean
	line?: number
	label?: Rect
}

/**
 * The ids a Selection export keeps: the selected shapes and, at every depth, the shapes whose
 * parent chain reaches one of them, minus the frames.
 */
export function selectionIds(
	selected: readonly string[],
	shapes: readonly ScopeShape[],
): Set<string> {
	const byId = new Map(shapes.map((s) => [s.id, s]))
	const chosen = new Set(selected)
	const ids = new Set<string>()
	for (const shape of shapes) {
		if (shape.frame) continue
		let at: ScopeShape | undefined = shape
		const seen = new Set<string>()
		while (at && !seen.has(at.id)) {
			if (chosen.has(at.id)) {
				ids.add(shape.id)
				break
			}
			seen.add(at.id)
			at = at.parent === undefined ? undefined : byId.get(at.parent)
		}
	}
	return ids
}

/** The parts of these ids, in paint order. */
export function partsOfIds<T extends { id: string }>(parts: readonly T[], ids: Set<string>): T[] {
	return parts.filter((p) => ids.has(p.id))
}

/**
 * The parts that meet the rectangle of a frame: the rect the box of the export would add for the
 * part (its shadow, its heads and its label included) intersects the frame.
 */
export function frameParts<T extends ScopePart>(parts: readonly T[], frame: Rect): T[] {
	return parts.filter((part) => {
		const box = exportBox([part])
		if (!box) return false
		const r = { x: box.x + MARGIN, y: box.y + MARGIN, w: box.w - 2 * MARGIN, h: box.h - 2 * MARGIN }
		return (
			r.x <= frame.x + frame.w &&
			frame.x <= r.x + r.w &&
			r.y <= frame.y + frame.h &&
			frame.y <= r.y + r.h
		)
	})
}

/** The box of a Frame export: the rectangle of the frame, with no margin. */
export function frameBox(frame: Rect): Rect {
	return { x: frame.x, y: frame.y, w: frame.w, h: frame.h }
}

/** What the dialog chooses, as the rule of an empty page reads it. */
export interface FileChoice {
	/** The box of the whole drawing of the displayed page, null when it holds no shape but frames. */
	box: { w: number; h: number } | null
	scope: 'page' | 'selection' | 'frame' | 'presentation'
	allPages: boolean
	format: DialogFormat
}

/**
 * Whether the choices of the dialog give no file (change `export-empty-page`, design D3): the
 * whole drawing of an empty page, alone.
 */
export function givesNoFile({ box, scope, allPages, format }: FileChoice): boolean {
	const every = allPages && format !== 'pdf'
	return scope === 'page' && box === null && !every
}
