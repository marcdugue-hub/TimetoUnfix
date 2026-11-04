/**
 * The size of a PNG and its limits (spec `export`, design D5). The dialog shows the size and the
 * message, and the builder checks the same numbers, from this one place.
 */

/** The scales a PNG can be made at. */
export const SCALES = [1, 2, 4] as const
export type Scale = (typeof SCALES)[number]

/** The largest side of a PNG, in pixels. */
export const MAX_SIDE = 16_384
/** The largest area of a PNG, in pixels (100 megapixels). */
export const MAX_PIXELS = 100_000_000

export interface PixelSize {
	w: number
	h: number
}

/** A side in pixels: the length times the scale, rounded up, without a float error making a whole number one more. */
const side = (length: number, scale: number) => Math.ceil(length * scale - 1e-6)

/** The size in pixels of the box at a scale. */
export function pixelSize(box: { w: number; h: number }, scale: number): PixelSize {
	return { w: side(box.w, scale), h: side(box.h, scale) }
}

/** Whether a PNG of this size can be made: `ok`, or `tooLarge` over a limit. */
export function checkSize(size: PixelSize): 'ok' | 'tooLarge' {
	return size.w > MAX_SIDE || size.h > MAX_SIDE || size.w * size.h > MAX_PIXELS ? 'tooLarge' : 'ok'
}
