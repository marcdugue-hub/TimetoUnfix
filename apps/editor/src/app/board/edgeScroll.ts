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

/**
 * The signed speed on one axis: the depth into the band nearer the pointer, a pointer beyond the
 * edge counting as the full depth, scaled linearly to the cap; negative towards the start.
 */
function axisStep(at: number, size: number): number {
	const start = Math.min(EDGE_ZONE, Math.max(0, EDGE_ZONE - at))
	const end = Math.min(EDGE_ZONE, Math.max(0, EDGE_ZONE - (size - at)))
	const depth = end > start ? end : -start
	// `+ 0` turns a -0 into 0.
	return (EDGE_SPEED_MAX * depth) / EDGE_ZONE + 0
}

/** The step of the camera in this frame for a pointer relative to the board area. */
export function edgeScrollStep(pointer: EdgePoint, area: EdgeArea): EdgeStep {
	return { dx: axisStep(pointer.x, area.width), dy: axisStep(pointer.y, area.height) }
}
