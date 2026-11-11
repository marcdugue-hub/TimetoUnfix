/** A control of the formatting row of a text, by the name its test id ends with. */
export type FormattingControl =
	| 'bold'
	| 'italic'
	| 'underline'
	| 'h1'
	| 'h2'
	| 'h3'
	| 'bullet'
	| 'link'
	| 'left'
	| 'center'
	| 'right'

/**
 * The controls of the formatting row, in order (connector-label, design D9): the full row of every
 * text, or the short row of the label of a connector, which its kind asks for.
 */
export function formattingControls(short: boolean): FormattingControl[] {
	void short
	throw new Error('not implemented')
}
