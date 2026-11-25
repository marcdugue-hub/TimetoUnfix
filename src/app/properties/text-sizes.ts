import type { ShapeDef, TextFamily } from '../../core-pkg/board'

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
	void family
	void definitions
	throw new Error('not implemented')
}

/** One press on minus or plus in a row: from its value, or from its placeholder when it is empty. */
export function stepTextSizeRow(
	value: number | undefined,
	delta: number,
	placeholder: number,
): number {
	void value
	void delta
	void placeholder
	throw new Error('not implemented')
}
