/**
 * Pure geometry for the Base non-overlap rule (spike).
 *
 * No engine import: everything here is plain data so it can be unit tested without a
 * browser. Shapes are reduced to convex polygons; an ellipse is approximated by a
 * polygon fine enough that the error is far below a pixel.
 */

export interface Pt {
	x: number
	y: number
}

/** A convex polygon, vertices in order. */
export type Poly = Pt[]

/** The parts of a Base that count for overlap: its outline and every member. */
export type Footprint = Poly[]

/** Local box placed like an engine shape: (x, y) is the origin, rotation is about it. */
export interface BoxSpec {
	x: number
	y: number
	w: number
	h: number
	rotation?: number
}

/** Penetration below this depth counts as touching, not overlapping. */
const EPSILON = 1e-6
const ELLIPSE_SEGMENTS = 180
const SAMPLES = 64
const BISECTIONS = 40

function place(local: Pt[], box: BoxSpec): Poly {
	const cos = Math.cos(box.rotation ?? 0)
	const sin = Math.sin(box.rotation ?? 0)
	return local.map((p) => ({
		x: box.x + p.x * cos - p.y * sin,
		y: box.y + p.x * sin + p.y * cos,
	}))
}

export function rectPolygon(box: BoxSpec): Poly {
	return place(
		[
			{ x: 0, y: 0 },
			{ x: box.w, y: 0 },
			{ x: box.w, y: box.h },
			{ x: 0, y: box.h },
		],
		box,
	)
}

export function ellipsePolygon(box: BoxSpec, segments = ELLIPSE_SEGMENTS): Poly {
	const rx = box.w / 2
	const ry = box.h / 2
	const local: Pt[] = []
	for (let i = 0; i < segments; i++) {
		const a = (i / segments) * Math.PI * 2
		local.push({ x: rx + rx * Math.cos(a), y: ry + ry * Math.sin(a) })
	}
	return place(local, box)
}

export function footprint(base: Poly, members: Poly[]): Footprint {
	return [base, ...members]
}

export function footprintBounds(fp: Footprint): { x: number; y: number; w: number; h: number } {
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const poly of fp) {
		for (const p of poly) {
			minX = Math.min(minX, p.x)
			minY = Math.min(minY, p.y)
			maxX = Math.max(maxX, p.x)
			maxY = Math.max(maxY, p.y)
		}
	}
	return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

function project(poly: Poly, ax: number, ay: number): [number, number] {
	let min = Number.POSITIVE_INFINITY
	let max = Number.NEGATIVE_INFINITY
	for (const p of poly) {
		const d = p.x * ax + p.y * ay
		if (d < min) min = d
		if (d > max) max = d
	}
	return [min, max]
}

/** Separating axis test for two convex polygons. Touching is not overlapping. */
export function polygonsOverlap(a: Poly, b: Poly): boolean {
	for (const poly of [a, b]) {
		for (let i = 0; i < poly.length; i++) {
			const p = poly[i] as Pt
			const q = poly[(i + 1) % poly.length] as Pt
			const len = Math.hypot(q.y - p.y, q.x - p.x)
			if (len === 0) continue
			const ax = (q.y - p.y) / len
			const ay = -(q.x - p.x) / len
			const [aMin, aMax] = project(a, ax, ay)
			const [bMin, bMax] = project(b, ax, ay)
			if (Math.min(aMax, bMax) - Math.max(aMin, bMin) <= EPSILON) return false
		}
	}
	return true
}

export function footprintsOverlap(a: Footprint, b: Footprint): boolean {
	for (const pa of a) {
		for (const pb of b) {
			if (polygonsOverlap(pa, pb)) return true
		}
	}
	return false
}

function mapFootprint(fp: Footprint, f: (p: Pt) => Pt): Footprint {
	return fp.map((poly) => poly.map(f))
}

export function translateFootprint(fp: Footprint, dx: number, dy: number): Footprint {
	return mapFootprint(fp, (p) => ({ x: p.x + dx, y: p.y + dy }))
}

export function scaleFootprint(fp: Footprint, anchor: Pt, sx: number, sy: number): Footprint {
	return mapFootprint(fp, (p) => ({
		x: anchor.x + (p.x - anchor.x) * sx,
		y: anchor.y + (p.y - anchor.y) * sy,
	}))
}

/**
 * Something a gesture moves: its footprint as a function of the fraction `t` of the
 * requested transform, `at(0)` being the start and `at(1)` the full request.
 */
export interface Movable {
	at(t: number): Footprint
}

export function translation(fp: Footprint, dx: number, dy: number): Movable {
	return { at: (t) => translateFootprint(fp, dx * t, dy * t) }
}

export function scaling(fp: Footprint, anchor: Pt, sx: number, sy: number): Movable {
	return { at: (t) => scaleFootprint(fp, anchor, 1 + (sx - 1) * t, 1 + (sy - 1) * t) }
}

/**
 * Largest fraction `t` in [0, 1] of the requested transform for which no moving
 * footprint overlaps a fixed one. One result for the whole set, so a selection stops
 * together as a rigid body.
 *
 * Pairs that already overlap at `t = 0` are ignored, so the user can always move
 * overlapping Bases apart. The request is sampled before bisecting so a large step
 * cannot tunnel through a thin Base.
 */
export function clampFraction(moving: Movable[], fixed: Footprint[]): number {
	const pairs: [number, number][] = []
	const starts = moving.map((m) => m.at(0))
	for (let i = 0; i < moving.length; i++) {
		for (let j = 0; j < fixed.length; j++) {
			if (!footprintsOverlap(starts[i] as Footprint, fixed[j] as Footprint)) pairs.push([i, j])
		}
	}
	if (pairs.length === 0) return 1

	const blocked = (t: number): boolean => {
		const cache = new Map<number, Footprint>()
		for (const [i, j] of pairs) {
			let at = cache.get(i)
			if (!at) {
				at = (moving[i] as Movable).at(t)
				cache.set(i, at)
			}
			if (footprintsOverlap(at, fixed[j] as Footprint)) return true
		}
		return false
	}

	let lastFree = 0
	let firstBlocked = -1
	for (let s = 1; s <= SAMPLES; s++) {
		const t = s / SAMPLES
		if (blocked(t)) {
			firstBlocked = t
			break
		}
		lastFree = t
	}
	if (firstBlocked < 0) return 1

	let lo = lastFree
	let hi = firstBlocked
	for (let k = 0; k < BISECTIONS; k++) {
		const mid = (lo + hi) / 2
		if (blocked(mid)) hi = mid
		else lo = mid
	}
	return lo
}
