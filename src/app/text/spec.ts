import type { Shape, ShapeDef, TextSizes } from '../../core-pkg/board'
import { isMarker, markerTextSpec } from '../board/marker'
import type { TextSpec } from './fit'
import { documentFamilySize, effectiveTextSize } from './size'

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

/**
 * A text part drawn at an imposed size (change `text-size`, design D4): the range of the kind is
 * that one size, `imposed` says it is never fitted nor clipped, and `exact` keeps the growth of the
 * mode it replaces (a Post-it still only grows, an auto free text still takes its exact height).
 */
export type DrawnTextSpec = TextSpec & { imposed?: true; exact?: boolean }

/**
 * The same, for a shape of the document: the name below the ring of a marker, or the label, at the
 * effective size of the shape when it has one (`size.ts`): its own size, else the size the
 * document gives to its family (`textSizes`, change `text-size-defaults`).
 */
export function textSpecFor(
	def: ShapeDef | undefined,
	shape: (Pick<Shape, 'textFit' | 'w' | 'h'> & { fontSize?: number }) | undefined,
	textSizes?: TextSizes,
): DrawnTextSpec | undefined {
	if (!def || !shape) return undefined
	const spec = isMarker(def, shape.w, shape.h)
		? markerTextSpec(def)
		: textSpecOf(def, shape.textFit === true)
	const size = effectiveTextSize(shape, documentFamilySize(textSizes, def, shape))
	if (!spec || size === undefined) return spec
	return { ...spec, minFont: size, maxFont: size, imposed: true, exact: exactText(spec) }
}

/**
 * True when the text takes exactly the height it needs, growing and shrinking (the auto mode of a
 * free text): the font is fixed and the text still grows its shape. A fitted text, and the
 * Post-it, only ever raise their height.
 */
export function exactText(spec: DrawnTextSpec | undefined): boolean {
	if (spec?.exact !== undefined) return spec.exact
	return spec?.grow === true && spec.minFont === spec.maxFont
}
