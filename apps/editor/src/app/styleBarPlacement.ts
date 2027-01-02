/**
 * Where the shape style bar goes (spec `shapes`, "Selecting free shapes shows the shape style bar";
 * shape-style, design D8): above the box of the selected shapes, or below it when there is no room,
 * 12 screen pixels away from the edge it faces, centred on the box and kept inside the board, like
 * the Post-it toolbar. When the composition palette is shown above the same box, the bar goes below
 * the box first, and above that palette when there is no room below, so that the two never
 * overlap. Pure, so that a unit test reads it; the caller keeps it clear of the zoom cluster.
 */

export interface Box {
	x: number
	y: number
	w: number
	h: number
}

/** Gap between the bar and the box of the shapes: clear of the resize handles (spec `post-it`). */
const GAP = 12
/** Gap between the bar and the composition palette. */
const PALETTE_GAP = 8
/** Margin kept inside the board. */
const MARGIN = 8

function overlaps(a: Box, b: Box): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

export function placeStyleBar(
	anchor: Box,
	bar: { w: number; h: number },
	room: { width: number; height: number },
	composition?: Box,
): { x: number; y: number } {
	const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
	const x = clamp(anchor.x + anchor.w / 2 - bar.w / 2, MARGIN, room.width - bar.w - MARGIN)
	const roomAbove = anchor.y - GAP - MARGIN
	const roomBelow = room.height - (anchor.y + anchor.h + GAP) - MARGIN
	const below = anchor.y + anchor.h + GAP
	let top: number
	if (!composition) {
		const above = roomAbove >= bar.h || (roomBelow < bar.h && roomAbove >= roomBelow)
		top = above ? anchor.y - GAP - bar.h : below
	} else if (roomBelow >= bar.h && !overlaps({ x, y: below, ...bar }, composition)) {
		top = below
	} else if (composition.y >= anchor.y + anchor.h) {
		// The palette went below the box itself: the bar follows it.
		top = composition.y + composition.h + PALETTE_GAP
	} else {
		top = Math.min(composition.y, anchor.y) - PALETTE_GAP - bar.h
	}
	return { x, y: clamp(top, MARGIN, room.height - bar.h - MARGIN) }
}
