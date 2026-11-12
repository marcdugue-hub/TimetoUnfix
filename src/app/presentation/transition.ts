import type { Box, View } from './fit'

/**
 * The animated transition of the presentation (change `presentation-mode`, design D5): pure
 * functions of the time elapsed, so that the arithmetic is tested without a browser and the page
 * drives them with `requestAnimationFrame`.
 */

/** How long an animated transition lasts, in milliseconds. */
export const TRANSITION_MS = 700

/** A running transition: the views and the frame boxes it goes between, and when it started. */
export interface Glide {
	from: View
	to: View
	fromBox: Box
	toBox: Box
	start: number
}

/** The ease-in-out cubic of a progress from 0 to 1. */
export function ease(t: number): number {
	return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/** The eased progress after `elapsed` milliseconds, held at 0 before and at 1 after. */
function progress(elapsed: number): number {
	return ease(Math.min(1, Math.max(0, elapsed / TRANSITION_MS)))
}

/** A value between two, the second one weighted by `p`. */
function lerp(a: number, b: number, p: number): number {
	return a + (b - a) * p
}

/** A positive value between two, interpolated in log space, so that a zoom changes evenly. */
function lerpLog(a: number, b: number, p: number): number {
	return Math.exp(lerp(Math.log(a), Math.log(b), p))
}

/**
 * The view `elapsed` milliseconds into the transition from `from` to `to` on a screen of the given
 * size: the centre of the view moves with the eased progress and the zoom is interpolated in log
 * space with the same progress, so that at the middle it is the geometric mean of the two.
 */
export function transitionView(
	from: View,
	to: View,
	elapsed: number,
	screen: { w: number; h: number },
): View {
	const p = progress(elapsed)
	const zoom = lerpLog(from.zoom, to.zoom, p)
	const cx = lerp(from.x + screen.w / 2 / from.zoom, to.x + screen.w / 2 / to.zoom, p)
	const cy = lerp(from.y + screen.h / 2 / from.zoom, to.y + screen.h / 2 / to.zoom, p)
	return { x: cx - screen.w / 2 / zoom, y: cy - screen.h / 2 / zoom, zoom }
}

/**
 * The frame box `elapsed` milliseconds into the transition, for the hole of the cover: its centre
 * moves with the eased progress and its size changes in log space, as the view does.
 */
export function transitionBox(from: Box, to: Box, elapsed: number): Box {
	const p = progress(elapsed)
	const w = lerpLog(from.w, to.w, p)
	const h = lerpLog(from.h, to.h, p)
	const cx = lerp(from.x + from.w / 2, to.x + to.w / 2, p)
	const cy = lerp(from.y + from.h / 2, to.y + to.h / 2, p)
	return { x: cx - w / 2, y: cy - h / 2, w, h }
}

/** The view a transition reaches: where a move during it jumps first. */
export function jumpToEnd(glide: Glide): View {
	return glide.to
}
