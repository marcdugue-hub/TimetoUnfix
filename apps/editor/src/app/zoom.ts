/**
 * The arithmetic and the geometry of the zoom controls (change `zoom-controls`, design D2, D3
 * and D4). Pure functions: no React and no import from the core, so that the rules of the
 * percentage, of a ten-point step and of the placement of a floating toolbar are tested alone.
 */

/** The bounds of the camera zoom, the same values as the core (`board-core/src/editor.rs`). */
export const ZOOM_MIN = 0.05
export const ZOOM_MAX = 8

/**
 * The footprint of the cluster, in screen pixels, used by both its style and the clearance. The
 * cluster measured 255.875 wide before the Hand toggle — the navigation group (two 32-pixel buttons
 * and their gap, 66) and its separator with its margins (9), the zoom group (121.875, the number's
 * text being wider than its 52-pixel minimum), the separator of the laser (9), the 32-pixel laser
 * toggle, the gaps and the padding; the 32-pixel Hand toggle and its 2-pixel gap (change
 * `hand-tool`, design D4) add 34, so 290 covers all of it.
 */
export const CLUSTER_WIDTH = 290
export const CLUSTER_HEIGHT = 42
export const CLUSTER_MARGIN = 12

/** The gap between a floating toolbar and the cluster, and the margin of the board. */
const GAP = 8
const BOARD_MARGIN = 8

/** The camera zoom as a whole percent, rounded half up (`0.8737` gives `87`). */
export function wholePercent(zoom: number): number {
	return Math.round(zoom * 100)
}

/** The number of the cluster: digits, a space and `%`, identical in both languages. */
export function wholePercentText(zoom: number): string {
	return `${wholePercent(zoom)} %`
}

/**
 * The next zoom of the plus (`direction` 1) or minus (-1) button: the actual zoom in percent,
 * plus or minus ten points, rounded half up to the nearest multiple of ten, then kept between
 * 5 % and 800 %. The clamp comes after the rounding, which is the only way to reach 5 %.
 */
export function stepZoom(zoom: number, direction: 1 | -1): number {
	const stepped = Math.round((zoom * 100 + direction * 10) / 10) * 10
	return Math.min(800, Math.max(5, stepped)) / 100
}

/** True at the lower bound, where the minus button is `aria-disabled`. */
export function atZoomMin(zoom: number): boolean {
	return zoom <= ZOOM_MIN
}

/** True at the upper bound, where the plus button is `aria-disabled`. */
export function atZoomMax(zoom: number): boolean {
	return zoom >= ZOOM_MAX
}

/** A rectangle of the board area, in screen pixels, as the toolbars compute it. */
export interface ZoomRect {
	x: number
	y: number
	w: number
	h: number
}

/** The visible board area, which is what the cluster and the toolbars are placed in. */
export interface ZoomRoom {
	width: number
	height: number
}

/**
 * Moves a floating toolbar clear of the cluster when the two overlap: above the cluster, or to
 * its left when there is no room above. A bar that does not touch the corner is left alone
 * (design D4).
 */
export function clearOfZoomCluster(rect: ZoomRect, room: ZoomRoom): ZoomRect {
	const left = room.width - CLUSTER_MARGIN - CLUSTER_WIDTH
	const top = room.height - CLUSTER_MARGIN - CLUSTER_HEIGHT
	const touches =
		rect.x < left + CLUSTER_WIDTH &&
		rect.x + rect.w > left &&
		rect.y < top + CLUSTER_HEIGHT &&
		rect.y + rect.h > top
	if (!touches) return rect
	const above = room.height - CLUSTER_MARGIN - CLUSTER_HEIGHT - GAP - rect.h
	if (above >= BOARD_MARGIN) return { ...rect, y: above }
	return { ...rect, x: room.width - CLUSTER_MARGIN - CLUSTER_WIDTH - GAP - rect.w }
}

/** The camera of a fit: the document point at the centre of the board area, and the zoom. */
export interface FitCamera {
	centerX: number
	centerY: number
	zoom: number
}

/** The margin of a fit, in screen pixels on each side of the content. */
export const FIT_MARGIN = 48

/**
 * The camera that fits a box in the board area (change `zoom-shortcuts-fit`, design D4): the box
 * centred, at the largest zoom at which it fits with `margin` screen pixels on each side, within
 * the bounds of the zoom and not rounded. `box` is in document units, `area` in screen pixels. A
 * box with a zero side fits by the other side, and with two zero sides the upper bound; no box (an
 * empty page) gives 100 % about the origin.
 */
export function fitCamera(
	box: ZoomRect | null,
	area: { w: number; h: number },
	margin: number = FIT_MARGIN,
): FitCamera {
	if (box === null) return { centerX: 0, centerY: 0, zoom: 1 }
	const fit = Math.min((area.w - 2 * margin) / box.w, (area.h - 2 * margin) / box.h)
	return {
		centerX: box.x + box.w / 2,
		centerY: box.y + box.h / 2,
		zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, fit)),
	}
}

/** The smallest box that holds every box, or `null` for none. */
export function unionBox(boxes: readonly ZoomRect[]): ZoomRect | null {
	if (boxes.length === 0) return null
	let left = Number.POSITIVE_INFINITY
	let top = Number.POSITIVE_INFINITY
	let right = Number.NEGATIVE_INFINITY
	let bottom = Number.NEGATIVE_INFINITY
	for (const b of boxes) {
		left = Math.min(left, b.x)
		top = Math.min(top, b.y)
		right = Math.max(right, b.x + b.w)
		bottom = Math.max(bottom, b.y + b.h)
	}
	return { x: left, y: top, w: right - left, h: bottom - top }
}
