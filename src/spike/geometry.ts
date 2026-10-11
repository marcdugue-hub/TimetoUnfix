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
/**
 * The clamp stops where penetration is at most this, a quarter of the tolerance, so a
 * clamped position is touching with margin and never sits on the edge of the tolerance.
 */
const CLAMP_TOLERANCE = EPSILON / 4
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

function polygonBounds(poly: Poly): [number, number, number, number] {
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const p of poly) {
		if (p.x < minX) minX = p.x
		if (p.y < minY) minY = p.y
		if (p.x > maxX) maxX = p.x
		if (p.y > maxY) maxY = p.y
	}
	return [minX, minY, maxX, maxY]
}

/** Separating axis test for two convex polygons. Touching is not overlapping. */
export function polygonsOverlap(a: Poly, b: Poly, tolerance = EPSILON): boolean {
	// Cheap rejection on bounding boxes before the full test.
	const [aMinX, aMinY, aMaxX, aMaxY] = polygonBounds(a)
	const [bMinX, bMinY, bMaxX, bMaxY] = polygonBounds(b)
	if (
		Math.min(aMaxX, bMaxX) - Math.max(aMinX, bMinX) <= tolerance ||
		Math.min(aMaxY, bMaxY) - Math.max(aMinY, bMinY) <= tolerance
	) {
		return false
	}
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
			if (Math.min(aMax, bMax) - Math.max(aMin, bMin) <= tolerance) return false
		}
	}
	return true
}

export function footprintsOverlap(a: Footprint, b: Footprint, tolerance = EPSILON): boolean {
	for (const pa of a) {
		for (const pb of b) {
			if (polygonsOverlap(pa, pb, tolerance)) return true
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
	// Every moving item against every fixed footprint, and against the other moving items:
	// a rigid set keeps its mutual state, but members of a set may move differently.
	const items: Movable[] = [...moving, ...fixed.map((fp): Movable => ({ at: () => fp }))]
	const pairs: [number, number][] = []
	for (let i = 0; i < moving.length; i++) {
		for (let j = i + 1; j < items.length; j++) pairs.push([i, j])
	}
	return clampPairs(items, pairs)
}

type Box = [number, number, number, number]

function footprintBox(fp: Footprint): Box {
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const poly of fp) {
		const [a, b, c, d] = polygonBounds(poly)
		if (a < minX) minX = a
		if (b < minY) minY = b
		if (c > maxX) maxX = c
		if (d > maxY) maxY = d
	}
	return [minX, minY, maxX, maxY]
}

function unionBox(a: Box, b: Box): Box {
	return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]
}

function boxesMeet(a: Box, b: Box): boolean {
	return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
}

function clampPairs(items: Movable[], candidates: [number, number][]): number {
	const starts = new Map<number, Footprint>()
	const startOf = (i: number): Footprint => {
		let fp = starts.get(i)
		if (!fp) {
			fp = (items[i] as Movable).at(0)
			starts.set(i, fp)
		}
		return fp
	}
	// Swept box of an item: every vertex moves linearly with `t`, so the item stays inside
	// the union of its boxes at the start and at the end of the request.
	const swept = new Map<number, Box>()
	const sweptOf = (i: number): Box => {
		let box = swept.get(i)
		if (!box) {
			box = unionBox(footprintBox(startOf(i)), footprintBox((items[i] as Movable).at(1)))
			swept.set(i, box)
		}
		return box
	}
	// Pairs that already overlap at the start never constrain the gesture, and pairs whose
	// swept boxes are apart can never meet.
	const pairs = candidates.filter(
		([i, j]) => boxesMeet(sweptOf(i), sweptOf(j)) && !footprintsOverlap(startOf(i), startOf(j)),
	)
	if (pairs.length === 0) return 1

	const blocked = (t: number): boolean => {
		const cache = new Map<number, Footprint>()
		const at = (i: number): Footprint => {
			let fp = cache.get(i)
			if (!fp) {
				fp = (items[i] as Movable).at(t)
				cache.set(i, fp)
			}
			return fp
		}
		for (const [i, j] of pairs) {
			if (footprintsOverlap(at(i), at(j), CLAMP_TOLERANCE)) return true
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
