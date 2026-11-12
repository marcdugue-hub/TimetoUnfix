/**
 * The camera that frames a slide in the visible part of the board (change `presentation-sequence`,
 * design D7). A pure function, so that the arithmetic is tested without a browser.
 */

/** A rectangle: a frame in document units, or a part of the board in screen pixels. */
export interface Box {
	x: number
	y: number
	w: number
	h: number
}

/** The `setCamera` input: the document point at the centre of the board, and the zoom. */
export interface SlideCamera {
	centerX: number
	centerY: number
	zoom: number
}

/**
 * Stub (presentation-sequence, task 13.1): the camera of a slide, not computed yet.
 * `frame` is in document units, `board` the size of the board and `visible` the part of it that
 * the palette, the top bar, the panel and the zoom controls leave, in screen pixels of the board.
 */
export function slideCamera(
	_frame: Box,
	_board: { w: number; h: number },
	_visible: Box,
): SlideCamera {
	return { centerX: 0, centerY: 0, zoom: 1 }
}
