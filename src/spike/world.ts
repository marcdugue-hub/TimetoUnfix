/**
 * Plain-data model of a page, used to evaluate the Base non-overlap rule at any point
 * of a gesture without touching the engine store. No engine import: unit testable.
 */
import {
	clampFraction,
	ellipsePolygon,
	type Footprint,
	footprint,
	footprintsOverlap,
	type Movable,
	type Poly,
	rectPolygon,
	translateFootprint,
} from './geometry'

export const BASE_TYPE = 'spike-base'

/** Segments of the polygon that stands for a Base ellipse: error below 0.1 px at 300 px. */
const ELLIPSE_SEGMENTS = 96

export interface Node {
	id: string
	/** Id of the parent shape, or null when the parent is the page. */
	parentId: string | null
	type: string
	x: number
	y: number
	rotation: number
	w: number
	h: number
}

export type World = Map<string, Node>

/** Affine matrix [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f. */
type Mat = [number, number, number, number, number, number]

function compose(m: Mat, n: Mat): Mat {
	return [
		m[0] * n[0] + m[2] * n[1],
		m[1] * n[0] + m[3] * n[1],
		m[0] * n[2] + m[2] * n[3],
		m[1] * n[2] + m[3] * n[3],
		m[0] * n[4] + m[2] * n[5] + m[4],
		m[1] * n[4] + m[3] * n[5] + m[5],
	]
}

function localMatrix(n: Node): Mat {
	const cos = Math.cos(n.rotation)
	const sin = Math.sin(n.rotation)
	return [cos, sin, -sin, cos, n.x, n.y]
}

type Getter = (id: string) => Node | undefined

function pageMatrix(get: Getter, node: Node): Mat {
	let m = localMatrix(node)
	let parentId = node.parentId
	let guard = 0
	while (parentId && guard++ < 64) {
		const parent = get(parentId)
		if (!parent) break
		m = compose(localMatrix(parent), m)
		parentId = parent.parentId
	}
	return m
}

function transformPoly(poly: Poly, m: Mat): Poly {
	return poly.map((p) => ({
		x: m[0] * p.x + m[2] * p.y + m[4],
		y: m[1] * p.x + m[3] * p.y + m[5],
	}))
}

/** Page-space convex polygon of a node: an ellipse for a Base, a rectangle otherwise. */
export function polygonOf(get: Getter, node: Node): Poly {
	const local =
		node.type === BASE_TYPE
			? ellipsePolygon({ x: 0, y: 0, w: node.w, h: node.h }, ELLIPSE_SEGMENTS)
			: rectPolygon({ x: 0, y: 0, w: node.w, h: node.h })
	return transformPoly(local, pageMatrix(get, node))
}

/** Ids of the nodes held by each Base, directly or through other members. */
export function membersByBase(world: World): Map<string, string[]> {
	const out = new Map<string, string[]>()
	for (const node of world.values()) {
		if (node.type === BASE_TYPE) out.set(node.id, [])
	}
	for (const node of world.values()) {
		let parentId = node.parentId
		let guard = 0
		while (parentId && guard++ < 64) {
			const list = out.get(parentId)
			if (list) {
				list.push(node.id)
				break
			}
			parentId = world.get(parentId)?.parentId ?? null
		}
	}
	return out
}

function footprintOfBase(get: Getter, baseId: string, memberIds: string[]): Footprint {
	const base = get(baseId)
	if (!base) return []
	const members: Poly[] = []
	for (const id of memberIds) {
		const m = get(id)
		if (m) members.push(polygonOf(get, m))
	}
	return footprint(polygonOf(get, base), members)
}

/** Footprint of every Base of a world. */
export function footprints(world: World): Map<string, Footprint> {
	const get: Getter = (id) => world.get(id)
	const out = new Map<string, Footprint>()
	for (const [baseId, memberIds] of membersByBase(world)) {
		out.set(baseId, footprintOfBase(get, baseId, memberIds))
	}
	return out
}

const SAME = 1e-9

function geometryDiffers(a: Node, b: Node): boolean {
	return (
		Math.abs(a.x - b.x) > SAME ||
		Math.abs(a.y - b.y) > SAME ||
		Math.abs(a.rotation - b.rotation) > SAME ||
		Math.abs(a.w - b.w) > SAME ||
		Math.abs(a.h - b.h) > SAME
	)
}

/** Nodes present in both worlds, under the same parent, whose geometry changed. */
export function changedNodes(w0: World, w1: World): Set<string> {
	const out = new Set<string>()
	for (const [id, after] of w1) {
		const before = w0.get(id)
		if (before && before.parentId === after.parentId && geometryDiffers(before, after)) out.add(id)
	}
	return out
}

export function interpolate(a: Node, b: Node, t: number): Node {
	const lerp = (u: number, v: number) => u + (v - u) * t
	return {
		...b,
		x: lerp(a.x, b.x),
		y: lerp(a.y, b.y),
		rotation: lerp(a.rotation, b.rotation),
		w: lerp(a.w, b.w),
		h: lerp(a.h, b.h),
	}
}

/**
 * Largest fraction of the change between `w0` and `w1` that leaves no two Base
 * footprints overlapping. Everything that changed is interpolated with the same
 * fraction, which keeps a selection rigid. 1 means the change is allowed in full.
 */
export function contactFraction(w0: World, w1: World): number {
	const changed = changedNodes(w0, w1)
	if (changed.size === 0) return 1

	const members = membersByBase(w1)
	const moving: Movable[] = []
	const fixed: Footprint[] = []
	const staticGet: Getter = (id) => w1.get(id)

	for (const [baseId, memberIds] of members) {
		const isMoving = changed.has(baseId) || memberIds.some((id) => changed.has(id))
		if (!isMoving) {
			fixed.push(footprintOfBase(staticGet, baseId, memberIds))
			continue
		}
		moving.push({
			at: (t) => {
				const get: Getter = (id) => {
					const after = w1.get(id)
					if (!after || !changed.has(id)) return after
					const before = w0.get(id)
					return before ? interpolate(before, after, t) : after
				}
				return footprintOfBase(get, baseId, memberIds)
			},
		})
	}
	if (moving.length === 0) return 1
	return clampFraction(moving, fixed)
}

/** True when two Bases of the world overlap. */
export function anyOverlap(world: World): boolean {
	const fps = [...footprints(world).values()]
	for (let i = 0; i < fps.length; i++) {
		for (let j = i + 1; j < fps.length; j++) {
			if (footprintsOverlap(fps[i] as Footprint, fps[j] as Footprint)) return true
		}
	}
	return false
}

const SEPARATION_STEP = 4
const SEPARATION_MAX = 4000

/**
 * Offset that moves newly created content out of every Base it overlaps, along the line
 * that leaves the overlapped Bases. Null when the content overlaps nothing.
 * `created` holds the ids of the new nodes; Bases that hold one move together.
 */
export function separationOffset(
	world: World,
	created: Set<string>,
): { dx: number; dy: number } | null {
	const members = membersByBase(world)
	const get: Getter = (id) => world.get(id)
	const mine: Footprint[] = []
	const others: Footprint[] = []
	for (const [baseId, memberIds] of members) {
		const fp = footprintOfBase(get, baseId, memberIds)
		const isNew = created.has(baseId) || memberIds.some((id) => created.has(id))
		;(isNew ? mine : others).push(fp)
	}
	if (mine.length === 0 || others.length === 0) return null

	const hits = (dx: number, dy: number): boolean =>
		mine.some((m) => others.some((o) => footprintsOverlap(translateFootprint(m, dx, dy), o)))
	if (!hits(0, 0)) return null

	const center = (fps: Footprint[]) => {
		let x = 0
		let y = 0
		let n = 0
		for (const fp of fps) {
			for (const poly of fp) {
				for (const p of poly) {
					x += p.x
					y += p.y
					n++
				}
			}
		}
		return { x: x / n, y: y / n }
	}
	const from = center(others.filter((o) => mine.some((m) => footprintsOverlap(m, o))))
	const to = center(mine)
	let ux = to.x - from.x
	let uy = to.y - from.y
	const len = Math.hypot(ux, uy)
	if (len < 1e-6) {
		ux = 1
		uy = 0
	} else {
		ux /= len
		uy /= len
	}

	let lo = 0
	let hi = SEPARATION_STEP
	while (hi <= SEPARATION_MAX && hits(ux * hi, uy * hi)) {
		lo = hi
		hi += SEPARATION_STEP
	}
	if (hi > SEPARATION_MAX) return null
	for (let k = 0; k < 24; k++) {
		const mid = (lo + hi) / 2
		if (hits(ux * mid, uy * mid)) lo = mid
		else hi = mid
	}
	return { dx: ux * hi, dy: uy * hi }
}
