/**
 * The text size of an element (spec `text-style`, change `text-size`, design D4): the one rule of
 * the effective size, and the pure helpers of the text size control.
 */

/** The bounds of an imposed size, the same as the core's (`board-model`). */
export const TEXT_SIZE_MIN = 6
export const TEXT_SIZE_MAX = 200

/** What the control shows for the selected elements. */
export interface ShownTextSize {
	value: number | undefined
	placeholder: string
	auto: boolean
	canMinus: boolean
	canPlus: boolean
}

/** A gesture of the control. */
export type TextSizeGesture =
	| { kind: 'set'; value: number }
	| { kind: 'step'; delta: number }
	| { kind: 'auto' }

/** One element the control acts on: its own size and the size it is drawn at. */
export interface TextSizeItem {
	id: string
	value: number | undefined
	effective: number | undefined
}

export function effectiveTextSize(
	_shape: { fontSize?: number },
	_familySize: number | undefined,
): number | undefined {
	throw new Error('not implemented')
}

export function parseTextSize(_text: string): number | undefined {
	throw new Error('not implemented')
}

export function stepTextSize(_current: number, _delta: number): number {
	throw new Error('not implemented')
}

export function shownTextSize(
	_values: (number | undefined)[],
	_effectives: (number | undefined)[],
): ShownTextSize {
	throw new Error('not implemented')
}

export function textSizeTargets(
	_items: TextSizeItem[],
	_gesture: TextSizeGesture,
): { id: string; size: number | undefined }[] {
	throw new Error('not implemented')
}
