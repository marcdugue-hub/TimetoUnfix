/**
 * The timings and the geometry of the laser pointer mode (change `new-document-laser`, design D6).
 * Pure values and functions: no DOM, no React, no value from the core, so that the numbers of the
 * spec are tested alone and the drawing only places them.
 */

/** The red of the pointer, its trail and its rings. */
export const RED = '#e11d1d'

/**
 * The laser is 20 % more transparent than it was (change `legend-laser-polish`, design D3): every
 * opacity below is its former value times this one, the dot and the trail included, whether the
 * pointer moves or rests.
 */
export const LASER_OPACITY = 0.8
/** The dot, drawn every frame at this opacity (it was opaque). */
export const DOT_OPACITY = LASER_OPACITY
/** The group opacity of the trail: its newest end is this opaque, never more. */
export const TRAIL_OPACITY = LASER_OPACITY

/** The dot: a radius of 5 screen pixels, so a diameter of 10. */
export const DOT_RADIUS = 5
/** The soft aura around the dot: a radial gradient of 28 pixels, from 28 % to nothing. */
export const AURA_RADIUS = 28
export const AURA_OPACITY = 0.35 * LASER_OPACITY

/** A trail point lives 600 ms. */
export const TRAIL_MS = 600
/** The trail thins from 8 to 1 screen pixels with age. */
export const TRAIL_WIDTH_MAX = 8
export const TRAIL_WIDTH_MIN = 1

/** A radar ring lives 700 ms. */
export const RING_MS = 700
/** It expands from 8 to 64 screen pixels... */
export const RING_RADIUS_MIN = 8
export const RING_RADIUS_MAX = 64
/** ... its stroke thins from 3 to 0.5... */
export const RING_STROKE_MAX = 3
export const RING_STROKE_MIN = 0.5
/** ... and its opacity falls from 0.72 (0.9 times the laser opacity) to nothing. */
export const RING_OPACITY_MAX = 0.9 * LASER_OPACITY

/** `value` kept between 0 and 1. */
function unit(value: number): number {
	return Math.min(1, Math.max(0, value))
}

/** The width of a trail segment whose newest point is `age` milliseconds old. */
export function trailWidth(age: number): number {
	return TRAIL_WIDTH_MAX - (TRAIL_WIDTH_MAX - TRAIL_WIDTH_MIN) * unit(age / TRAIL_MS)
}

/** The opacity of a trail segment: opaque when new, transparent at the end of its life. */
export function trailAlpha(age: number): number {
	return 1 - unit(age / TRAIL_MS)
}

/** How far a ring of `age` milliseconds has gone, from 0 to 1. */
export function ringProgress(age: number): number {
	return unit(age / RING_MS)
}

/** The radius of a ring at `progress`. */
export function ringRadius(progress: number): number {
	return RING_RADIUS_MIN + (RING_RADIUS_MAX - RING_RADIUS_MIN) * unit(progress)
}

/** The stroke width of a ring at `progress`. */
export function ringStroke(progress: number): number {
	return RING_STROKE_MAX - (RING_STROKE_MAX - RING_STROKE_MIN) * unit(progress)
}

/** The opacity of a ring at `progress`. */
export function ringOpacity(progress: number): number {
	return RING_OPACITY_MAX * (1 - unit(progress))
}

/** The points of `points` younger than `life` milliseconds at `now`, in their order. */
export function prune<T extends { t: number }>(
	points: readonly T[],
	now: number,
	life: number,
): T[] {
	return points.filter((p) => now - p.t < life)
}

/**
 * The backing store of the overlay canvas for a board area of `width` by `height` CSS pixels at a
 * device pixel ratio of `dpr`: the size on the screen times the ratio, rounded, so that the drawing
 * is sharp and covers exactly the area.
 */
export function canvasSize(
	area: { width: number; height: number },
	dpr: number,
): { width: number; height: number } {
	return {
		width: Math.round(area.width * dpr),
		height: Math.round(area.height * dpr),
	}
}
