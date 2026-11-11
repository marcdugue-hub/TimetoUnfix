/** A control of the formatting row of a text, by the name its test id ends with. */
export type FormattingControl =
	| 'bold'
	| 'italic'
	| 'underline'
	| 'strike'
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
	return short ? [...MARKS, ...ALIGNS] : [...MARKS, ...BLOCKS, 'link', ...ALIGNS]
}

const MARKS: FormattingControl[] = ['bold', 'italic', 'underline']
const BLOCKS: FormattingControl[] = ['h1', 'h2', 'h3', 'bullet']
const ALIGNS: FormattingControl[] = ['left', 'center', 'right']

/** The group of a control: the row draws a separator between two groups. */
export function controlGroup(control: FormattingControl): 'marks' | 'blocks' | 'link' | 'align' {
	if (MARKS.includes(control)) return 'marks'
	if (BLOCKS.includes(control)) return 'blocks'
	return control === 'link' ? 'link' : 'align'
}
