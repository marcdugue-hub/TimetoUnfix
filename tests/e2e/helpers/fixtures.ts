import type { Document, Shape } from '../../../apps/editor/src/core-pkg/board'

/** A rectangle of the placeholder Crew bar kind, member of `parent`. */
export function bar(
	id: string,
	parent: string | undefined,
	x: number,
	y: number,
	w: number,
	h: number,
): Shape {
	return { id, kind: 'crewBar', parent, x, y, w, h }
}

/** A free rectangle of the Shapes group (spec `shapes`), 160 by 100 unless said. */
export function rect(id: string, x: number, y: number, w = 160, h = 100): Shape {
	return { id, kind: 'shapeRect', x, y, w, h }
}

/** An anchor of a connectable shape (spec `connectors`). */
export type Anchor = 'top' | 'right' | 'bottom' | 'left'

/** An end of a connector as a test gives it: a free point, or a shape and one of its anchors. */
export type EndInput = { x: number; y: number } | { shape: string; anchor: Anchor }

/** The data of a connector as `document.json` holds it (spec `document-file`). */
export interface ConnectorData {
	from: { x: number; y: number; shape?: string; anchor?: Anchor }
	to: { x: number; y: number; shape?: string; anchor?: Anchor }
	route: 'elbow' | 'straight' | 'curve'
	points: [number, number][]
	/** The arrowheads (change `connector-style`), absent for the default of each end. */
	startHead?: HeadWord
	endHead?: HeadWord
	/** The manual path of an edited curve (change `edit-bezier-connectors`), absent for none. */
	path?: PathData
	/**
	 * The manual route of an edited right-angle connector (change `edit-orthogonal-connectors`):
	 * its interior points, absent for none.
	 */
	waypoints?: [number, number][]
}

/** A knot of a manual path: its point and the offsets of its two control handles. */
export interface KnotData {
	x: number
	y: number
	in: [number, number]
	out: [number, number]
}

/**
 * The manual path of an edited curve as `document.json` holds it (change `edit-bezier-connectors`,
 * design D1): the offsets of the end control handles from their ends and the interior knots.
 */
export interface PathData {
	start: [number, number]
	end: [number, number]
	knots: KnotData[]
}

/**
 * The path of the specs on the curve from the right anchor of A at (100, 100) to the left anchor
 * of B at (380, 260): the knot (320, 230) with the handles (315, 190) and (325, 270), the end
 * handles (310, 150) and (330, 310).
 */
export const SPEC_PATH: PathData = {
	start: [50, 0],
	end: [-50, 0],
	knots: [{ x: 320, y: 230, in: [-5, -40], out: [5, 40] }],
}

/** The route of the curve of `SPEC_PATH`. */
export const SPEC_ROUTE = [
	{ x: 260, y: 150 },
	{ x: 310, y: 150 },
	{ x: 315, y: 190 },
	{ x: 320, y: 230 },
	{ x: 325, y: 270 },
	{ x: 330, y: 310 },
	{ x: 380, y: 310 },
]

/** The automatic curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260). */
export const AUTO_ROUTE = [
	{ x: 260, y: 150 },
	{ x: 360, y: 150 },
	{ x: 280, y: 310 },
	{ x: 380, y: 310 },
]

/**
 * A curve connector `id` from the right anchor of `A` to the left anchor of `B`, holding the manual
 * path given (none for the automatic curve).
 */
export function curveAB(id: string, path?: PathData): Shape & { connector: ConnectorData } {
	const c = connector(id, { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'curve')
	if (path) c.connector.path = path
	return c
}

/**
 * A right-angle connector `id` from the right anchor of `A` to the left anchor of `B` (change
 * `edit-orthogonal-connectors`), holding the waypoints given (none for the automatic route).
 */
export function elbowAB(
	id: string,
	waypoints?: [number, number][],
): Shape & { connector: ConnectorData } {
	const c = connector(id, { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'elbow')
	if (waypoints) c.connector.waypoints = waypoints
	return c
}

/**
 * The automatic right-angle route from the right anchor of A at (100, 100) to the left anchor of B
 * at (400, 300), both 160 by 100 (change `edit-orthogonal-connectors`).
 */
export const ELBOW_AB = [
	{ x: 260, y: 150 },
	{ x: 330, y: 150 },
	{ x: 330, y: 350 },
	{ x: 400, y: 350 },
]

/** An arrowhead word of a connector (spec `connectors`, change `connector-style`). */
export type HeadWord = 'none' | 'arrow' | 'triangle' | 'circle' | 'diamond'

/**
 * A connector between two ends (spec `connectors`): a free end at its point, an attached end on a
 * shape and an anchor, whose point the core computes. The box and the points are left for the core
 * to compute from the ends (design D6): the builder gives the box of the free points it knows.
 */
export function connector(
	id: string,
	from: EndInput,
	to: EndInput,
	route: 'elbow' | 'straight' | 'curve' = 'elbow',
	heads: { startHead?: HeadWord; endHead?: HeadWord } = {},
): Shape & { connector: ConnectorData } {
	const end = (e: EndInput) => ('shape' in e ? { x: 0, y: 0, shape: e.shape, anchor: e.anchor } : e)
	const free = [from, to].filter((e): e is { x: number; y: number } => !('shape' in e))
	const xs = free.map((p) => p.x)
	const ys = free.map((p) => p.y)
	const x = xs.length ? Math.min(...xs) : 0
	const y = ys.length ? Math.min(...ys) : 0
	return {
		id,
		kind: 'connector',
		x,
		y,
		w: xs.length ? Math.max(...xs) - x : 0,
		h: ys.length ? Math.max(...ys) - y : 0,
		connector: { from: end(from), to: end(to), route, points: [], ...heads },
	}
}

/** A Turf: the free kind (hit on its surface, no parent, no footprint). */
export function turf(id: string, x: number, y: number, w: number, h: number): Shape {
	return { id, kind: 'turf', x, y, w, h }
}

/** A post-it: the free kind that carries text (a string in the format of `rich-text`) and can be resized. */
export function postIt(id: string, x: number, y: number, w = 200, h = 200, text?: string): Shape {
	return text === undefined
		? { id, kind: 'postIt', x, y, w, h }
		: { id, kind: 'postIt', x, y, w, h, text }
}

/**
 * A free text: the free kind with no fill and no outline. Its default size is 200 by one line
 * (20.8, the font size of 16 with a line height of 1.3); `fit` stores the fit mode on the shape.
 */
export function freeText(
	id: string,
	x: number,
	y: number,
	opts: { w?: number; h?: number; text?: string; fit?: boolean } = {},
): Shape {
	const shape: Shape = {
		id,
		kind: 'text',
		x,
		y,
		w: opts.w ?? 200,
		h: opts.h ?? 20.8,
	}
	if (opts.text !== undefined) shape.text = opts.text
	if (opts.fit) shape.textFit = true
	return shape
}

/**
 * An avatar (the member kind with a smiley): 40 by 40, the size an avatar was written at before
 * `smaller-avatars` (a created avatar is 20 by 20 since then, a stored one keeps its size). A
 * Member with the given face unless said.
 */
export function avatar(
	id: string,
	x: number,
	y: number,
	opts: { parent?: string; face?: string; lead?: boolean; text?: string } = {},
): Shape {
	const data = { face: opts.face ?? 'grinning-face', ...(opts.lead && { lead: true }) }
	return {
		id,
		kind: 'avatar',
		parent: opts.parent,
		x,
		y,
		w: 40,
		h: 40,
		avatar: data,
		...(opts.text !== undefined && { text: opts.text }),
	}
}

/**
 * An Investment Horizon star (spec `investment-stars`): a kind of the Annotations family, 28 by 28
 * unless the test gives a size, a member of `parent` when it names one.
 */
export function star(
	id: string,
	kind: 'starMaintenance' | 'starImprovement' | 'starExtension' | 'starDisruption',
	x: number,
	y: number,
	opts: { parent?: string; size?: number } = {},
): Shape {
	const size = opts.size ?? 28
	return { id, kind, parent: opts.parent, x, y, w: size, h: size }
}

/**
 * A Teaming Option stamp (spec `teaming-options`): a kind of the teaming family, 56 by 28 unless the
 * test gives a width (the height follows at two to one), a member of `parent` when it names one.
 */
export function team(
	id: string,
	kind: 'teamSteady' | 'teamDynamic' | 'teamMission' | 'teamLiquid',
	x: number,
	y: number,
	opts: { parent?: string; width?: number } = {},
): Shape {
	const w = opts.width ?? 56
	return { id, kind, parent: opts.parent, x, y, w, h: w / 2 }
}

/**
 * A lifecycle badge (spec `lifecycle-badges`): a kind of the Annotations family, 28 by 28 unless the
 * test gives a size, a member of `parent` when it names one. The `number` is written only when the
 * test gives one (a badge with no number reads as the first stage).
 */
export function badge(
	id: string,
	x: number,
	y: number,
	opts: { number?: number; parent?: string; size?: number } = {},
): Shape {
	const size = opts.size ?? 28
	return {
		id,
		kind: 'lifecycleBadge',
		parent: opts.parent,
		x,
		y,
		w: size,
		h: size,
		...(opts.number !== undefined && { number: opts.number }),
	}
}

/** A Base of the default kind, or of the kind and with the fill a test gives it. */
export function base(
	id: string,
	x: number,
	y: number,
	w = 200,
	h = 200,
	opts: { kind?: string; fill?: string } = {},
): Shape {
	return {
		id,
		kind: opts.kind ?? 'base',
		x,
		y,
		w,
		h,
		...(opts.fill !== undefined && { fill: opts.fill }),
	}
}

/**
 * A and B are 200 apart (A touches B after moving 200 to the right), C is below A. `m1` is inside
 * A, `o1` overhangs A on both sides. Outline points: A's left extreme is (100, 200).
 */
export const WORLD: Document = {
	shapes: [
		base('A', 100, 100),
		base('B', 500, 100),
		base('C', 100, 400),
		bar('m1', 'A', 150, 180, 100, 40),
		bar('o1', 'A', 60, 230, 280, 30),
	],
	settings: { nonOverlap: true },
}

/** The same world without members: only the outlines can touch. */
export const BASES_ONLY: Document = {
	shapes: WORLD.shapes.filter((s) => s.kind === 'base'),
	settings: { nonOverlap: true },
}

/** Left and right extreme points of a Base, on its outline, at mid height. */
export function leftOf(s: Shape): { x: number; y: number } {
	return { x: s.x, y: s.y + s.h / 2 }
}
export function rightOf(s: Shape): { x: number; y: number } {
	return { x: s.x + s.w, y: s.y + s.h / 2 }
}

/**
 * A point of the outline of an unrotated Base, at 45 degrees between its top left corner and the
 * middle of its left edge: away from the eight handles, so that a press there moves the Base
 * instead of resizing it (`shape-resize`).
 */
export function outlineOf(s: Shape): { x: number; y: number } {
	const c = Math.SQRT1_2
	return { x: s.x + (s.w * (1 - c)) / 2, y: s.y + (s.h * (1 - c)) / 2 }
}

/**
 * The baseline of decision 0008: 10 Bases and 200 shapes (each Base holds 19 members), laid out
 * in two rows of five with 120 units of free space between neighbors. `D` is the Base at the top
 * left; its right neighbor is `E`.
 */
export function baselineDocument(): Document {
	const shapes: Shape[] = []
	const names = ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M']
	names.forEach((name, n) => {
		const x = 100 + (n % 5) * 320
		const y = 100 + Math.floor(n / 5) * 320
		shapes.push(base(name, x, y))
		for (let i = 0; i < 19; i++) {
			shapes.push(bar(`${name}-m${i}`, name, x + 60, y + 20 + i * 8, 80, 8))
		}
	})
	return { shapes, settings: { nonOverlap: true } }
}
