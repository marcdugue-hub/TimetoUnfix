import type { Shape, ShapeDef } from '../../core-pkg/board'
import { isMarker, markerTextSpec } from '../board/marker'
import type { TextSpec } from './fit'

/**
 * The text part a shape is drawn and measured with (free-text, design D4). A kind whose definition
 * has an auto font has two layouts: while the shape is not fitted, its text is laid out at that
 * fixed size (the height then follows the wrapped text); once the shape is fitted, the range of
 * the definition applies and the font is fitted to the box, as for a Post-it. A Base under the
 * threshold of its kind is a marker: its text is the name below its ring (spec `base-marker`,
 * design D5). No drawing code branches on the kind: it reads the spec this function gives.
 */
export function textSpecOf(def: ShapeDef | undefined, fitted: boolean): TextSpec | undefined {
	const spec = def?.text
	if (!spec) return undefined
	const auto = spec.autoFont
	if (auto === undefined || fitted) return spec
	return { ...spec, minFont: auto, maxFont: auto }
}

/** The same, for a shape of the document: the name below the ring of a marker, or the label. */
export function textSpecFor(
	def: ShapeDef | undefined,
	shape: Pick<Shape, 'textFit' | 'w' | 'h'> | undefined,
): TextSpec | undefined {
	if (!def || !shape) return undefined
	if (isMarker(def, shape.w, shape.h)) return markerTextSpec(def)
	return textSpecOf(def, shape.textFit === true)
}

/**
 * True when the text takes exactly the height it needs, growing and shrinking (the auto mode of a
 * free text): the font is fixed and the text still grows its shape. A fitted text, and the
 * Post-it, only ever raise their height.
 */
export function exactText(spec: TextSpec | undefined): boolean {
	return spec?.grow === true && spec.minFont === spec.maxFont
}
