/**
 * The scroll step of one frame while a gesture runs near the edge of the board area (change
 * `drag-edge-scroll`, design D3). Pure: no import, no DOM.
 */

/** The depth of the band inside each edge of the board area, in screen pixels. */
export const EDGE_ZONE = 32

/** The step of a frame at the edge and beyond it, in screen pixels. */
export const EDGE_SPEED_MAX = 20

/** A point relative to the top left corner of the board area, in screen pixels. */
export interface EdgePoint {
	x: number
	y: number
}

/** The size of the board area, in screen pixels. */
export interface EdgeArea {
	width: number
	height: number
}

/** How far the camera moves in this frame, in screen pixels (positive: right and down). */
export interface EdgeStep {
	dx: number
	dy: number
}

export function edgeScrollStep(_pointer: EdgePoint, _area: EdgeArea): EdgeStep {
	throw new Error('not implemented')
}
