/**
 * The figures of the free shapes that are polygons, the diamond and the triangle (spec `shapes`,
 * change `shapes-core`, design D2), as points in the box of the shape, from its top-left corner.
 * Pure functions, so that a unit test checks the geometry without a browser.
 */

export interface Point {
	x: number
	y: number
}

/** The points of the polygon of `primitive` in a box of `w` by `h`. */
export function polygonPoints(_primitive: 'diamond' | 'triangle', _w: number, _h: number): Point[] {
	throw new Error('not implemented')
}
