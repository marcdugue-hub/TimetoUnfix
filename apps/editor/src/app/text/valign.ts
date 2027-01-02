import type { VerticalAlign } from '../../core-pkg/board'

/**
 * Where the block of lines of a label starts inside its text frame, counted from the top edge of
 * the frame, in document units (spec `text-box`, design D3). The one rule of the board, of the
 * editor over it and of the exports: top starts at the edge, middle leaves `(H - h) / 2` above the
 * block, bottom ends at the bottom edge. A block as tall as or taller than its frame starts at the
 * top edge whatever the choice, so that a cut text is cut at the bottom as before; the result is
 * never negative and never not-a-number.
 */
export function verticalOffset(
	align: VerticalAlign,
	frameHeight: number,
	blockHeight: number,
): number {
	const free = Math.max(0, finite(frameHeight) - finite(blockHeight))
	if (align === 'middle') return free / 2
	if (align === 'bottom') return free
	return 0
}

function finite(n: number): number {
	return Number.isFinite(n) ? n : 0
}

/**
 * The alignment a shape is drawn with: its own choice, else the default its kind offers, and
 * nothing when the text specification offers none (a Post-it, a free text, a name, the name of a
 * marker). It reads the specification and never the key of a kind.
 */
export function effectiveVerticalAlign(
	spec: { verticalAlign?: VerticalAlign } | undefined,
	choice: VerticalAlign | undefined,
): VerticalAlign | undefined {
	if (spec?.verticalAlign === undefined) return undefined
	return choice ?? spec.verticalAlign
}
