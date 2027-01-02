import type { ShapeDef, TextFamily } from '../../core-pkg/board'
import { FRAME_NAME_SIZE, LEGEND_NAME_SIZE, stepTextSize } from '../text/size'

/**
 * The Text sizes section of the Properties dialog, pure part (change `text-size-defaults`, design
 * D9).
 */

/** The text size families, in the order of the rows of the section. */
export const TEXT_FAMILIES: readonly TextFamily[] = [
	'avatarName',
	'markerName',
	'baseTitle',
	'crewTitle',
	'forumTitle',
	'postIt',
	'freeText',
	'shapeLabel',
	'connectorLabel',
	'frameName',
	'legend',
]

/** The size a short text of the family takes with no size: the placeholder of an empty row. */
export function familyReferenceSize(family: TextFamily, definitions: readonly ShapeDef[]): number {
	if (family === 'frameName') return FRAME_NAME_SIZE
	if (family === 'legend') return LEGEND_NAME_SIZE
	let size = 0
	for (const d of definitions) {
		const text =
			d.marker?.textFamily === family ? d.marker.text : d.textFamily === family ? d.text : undefined
		if (text) size = Math.max(size, text.autoFont ?? text.maxFont)
	}
	return size
}

/** One press on minus or plus in a row: from its value, or from its placeholder when it is empty. */
export function stepTextSizeRow(
	value: number | undefined,
	delta: number,
	placeholder: number,
): number {
	return stepTextSize(value ?? placeholder, delta)
}
