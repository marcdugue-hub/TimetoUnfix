/**
 * The text size of an element (spec `text-style`, change `text-size`, design D4): the one rule of
 * the effective size, and the pure helpers of the text size control.
 */

import type { ShapeDef, TextSizes } from '../../core-pkg/board'
import { isMarker } from '../board/marker'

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

/**
 * The size the text of an element is drawn and measured at: its imposed size, else the size the
 * document gives its family, else `undefined`, the behaviour of its kind (a fixed size or a fit).
 */
export function effectiveTextSize(
	shape: { fontSize?: number },
	familySize: number | undefined,
): number | undefined {
	return shape.fontSize ?? familySize
}

/** The screen size of a frame name and the size of the names of a legend, with no family size. */
export const FRAME_NAME_SIZE = 12
export const LEGEND_NAME_SIZE = 12

/**
 * The size the document gives to the family of an element (change `text-size-defaults`, design
 * D5): the family of the marker part for a Base drawn as a marker, else the family of its kind;
 * `undefined` for a family with no size, for a kind with no family, and for the frame names and
 * the legend, which their own code draws.
 */
export function documentFamilySize(
	textSizes: TextSizes | undefined,
	def: ShapeDef | undefined,
	shape: { w: number; h: number } | undefined,
): number | undefined {
	if (!textSizes || !def || !shape) return undefined
	const family = isMarker(def, shape.w, shape.h) ? def.marker?.textFamily : def.textFamily
	if (family === undefined || family === 'frameName' || family === 'legend') return undefined
	return textSizes[family] ?? undefined
}

function clamp(size: number): number {
	return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(size)))
}

/** A typed size, rounded and brought back within the bounds; `undefined` for a text that is not a number. */
export function parseTextSize(text: string): number | undefined {
	const trimmed = text.trim()
	if (trimmed === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(trimmed)) return undefined
	const n = Number(trimmed)
	return Number.isFinite(n) ? clamp(n) : undefined
}

/** One press on minus or plus, kept within the bounds. */
export function stepTextSize(current: number, delta: number): number {
	return clamp(current + delta)
}

/**
 * What the control shows for the selected elements: the size they share, or an empty field with
 * their shared effective size, or a dash, as its placeholder; whether Auto is pressed (no element
 * holds a size); minus and plus enabled while one element can still move.
 */
export function shownTextSize(
	values: (number | undefined)[],
	effectives: (number | undefined)[],
): ShownTextSize {
	const first = values[0]
	const shared = first !== undefined && values.every((v) => v === first)
	const auto = values.every((v) => v === undefined)
	const firstEffective = effectives[0]
	const sameEffective =
		firstEffective !== undefined && effectives.every((v) => v === firstEffective)
	const placeholder = shared ? '' : auto && sameEffective ? String(firstEffective) : '—'
	const currents = values.map((v, i) => v ?? effectives[i])
	return {
		value: shared ? first : undefined,
		placeholder,
		auto,
		canMinus: currents.some((c) => c === undefined || c > TEXT_SIZE_MIN),
		canPlus: currents.some((c) => c === undefined || c < TEXT_SIZE_MAX),
	}
}

/** The size each element takes for a gesture: the typed value, its own size stepped, or none. */
export function textSizeTargets(
	items: TextSizeItem[],
	gesture: TextSizeGesture,
): { id: string; size: number | undefined }[] {
	return items.map(({ id, value, effective }) => {
		if (gesture.kind === 'set') return { id, size: clamp(gesture.value) }
		if (gesture.kind === 'auto') return { id, size: undefined }
		const current = value ?? effective
		return { id, size: current === undefined ? undefined : stepTextSize(current, gesture.delta) }
	})
}
