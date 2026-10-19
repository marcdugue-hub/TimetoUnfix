import type { Document, Shape } from '../../src/core-pkg/board'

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

export function base(id: string, x: number, y: number, w = 200, h = 200): Shape {
	return { id, kind: 'base', x, y, w, h }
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
