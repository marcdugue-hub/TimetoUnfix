/**
 * The arithmetic of a secondary palette (change `sub-palettes`, design D1): where a floating panel
 * sits relative to the toolbar that opened it. Pure functions only, no React and no import from
 * the core, so that the placement is tested without a browser.
 */

/** A rectangle in client pixels, as `getBoundingClientRect` reports it. */
export interface Rect {
	x: number
	y: number
	w: number
	h: number
}

/** The side of the toolbar a palette opens on. */
export type PaletteSide = 'above' | 'below'

export interface PlacePaletteInput {
	/** The board area the palette must stay in. */
	board: Rect
	/** The border box of the toolbar, which is the containing block of the palette. */
	bar: Rect
	/** The border box of the button that opened the palette. */
	trigger: Rect
	/** The natural size of the palette, in screen pixels. */
	palette: { w: number; h: number }
	/** The gap between the palette and the toolbar, in screen pixels (8 by default). */
	gap?: number
	/** The margin kept inside the board, in screen pixels (8 by default). */
	margin?: number
	/** The width of the border of the toolbar, in screen pixels (1 by default). */
	border?: number
}

export interface PalettePlacement {
	side: PaletteSide
	/** The offset to give `top`, relative to the padding box of the toolbar. */
	top: number
	/** The offset to give `left`, relative to the padding box of the toolbar. */
	left: number
	/** The room left on the chosen side; the entries scroll past it. */
	maxHeight: number
}

/**
 * Places a palette right above the toolbar when it fits there — with the gap and the margin — and
 * below it otherwise, centred on the button that opened it and clamped inside the board. The
 * offsets are expressed in the coordinate system of the padding box of the toolbar (an absolutely
 * positioned child of it), and the border of the toolbar is added once, so that the gap measured
 * between the two border boxes on the screen is exactly `gap`.
 */
export function placeSubPalette(input: PlacePaletteInput): PalettePlacement {
	const gap = input.gap ?? 8
	const margin = input.margin ?? 8
	const border = input.border ?? 1
	const roomAbove = input.bar.y - gap - (input.board.y + margin)
	const roomBelow = input.board.y + input.board.h - margin - (input.bar.y + input.bar.h + gap)
	const side: PaletteSide = input.palette.h <= roomAbove ? 'above' : 'below'
	const maxHeight = Math.max(0, side === 'above' ? roomAbove : roomBelow)
	const top = side === 'above' ? -(gap + input.palette.h + border) : input.bar.h - border + gap
	const wanted = input.trigger.x + input.trigger.w / 2 - input.palette.w / 2
	const min = input.board.x + margin
	const max = Math.max(min, input.board.x + input.board.w - margin - input.palette.w)
	const left = Math.max(min, Math.min(wanted, max)) - (input.bar.x + border)
	return { side, top, left, maxHeight }
}
