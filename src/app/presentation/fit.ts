import { ZOOM_MAX, ZOOM_MIN } from '../zoom'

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

/** The margin around a framed slide, in screen pixels; the zoom keeps its bounds (`zoom.ts`). */
const MARGIN = 24

/**
 * The camera of a slide (design D7): the frame centred in the visible part of the board, at the
 * largest zoom at which it fits there with 24 screen pixels on each side, within the bounds of the
 * zoom. `frame` is in document units, `board` the size of the board and `visible` the part of it
 * that the palette, the top bar, the panel and the zoom controls leave, in screen pixels of the
 * board. The document point it gives is the one at the centre of the board.
 */
export function slideCamera(
	frame: Box,
	board: { w: number; h: number },
	visible: Box,
): SlideCamera {
	const fit = Math.min((visible.w - 2 * MARGIN) / frame.w, (visible.h - 2 * MARGIN) / frame.h)
	const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, fit))
	// The centre of the visible part is this far from the centre of the board, in screen pixels.
	const dx = visible.x + visible.w / 2 - board.w / 2
	const dy = visible.y + visible.h / 2 - board.h / 2
	return {
		centerX: frame.x + frame.w / 2 - dx / zoom,
		centerY: frame.y + frame.h / 2 - dy / zoom,
		zoom,
	}
}

/** A view of the board: the document point at the top left of the screen, and the zoom. */
export interface View {
	x: number
	y: number
	zoom: number
}

/**
 * The view that shows a slide alone on the screen (change `presentation-mode`, design D4): the
 * frame centred, at the largest zoom at which it fits the screen, with no margin and no bound on
 * the zoom, so that a small frame still fills the screen. `frame` is in document units, `screen`
 * in screen pixels; the view has the shape of the camera of the core.
 */
export function fitSlide(frame: Box, screen: { w: number; h: number }): View {
	const zoom = Math.min(screen.w / frame.w, screen.h / frame.h)
	return {
		x: frame.x + frame.w / 2 - screen.w / 2 / zoom,
		y: frame.y + frame.h / 2 - screen.h / 2 / zoom,
		zoom,
	}
}
