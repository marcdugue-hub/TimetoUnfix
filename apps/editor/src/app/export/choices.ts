import type { ExportFormat, ExportSettings } from '../../core-pkg/board'

/** The four choices of the Export dialog; the document records the same four. */
export type Choices = ExportSettings

/** A format of the dialog: a recorded one, or PDF, which the document never records (design D7). */
export type DialogFormat = ExportFormat | 'pdf'

/** The four choices as the dialog holds them, PDF included. */
export type DialogChoices = Omit<Choices, 'format'> & { format: DialogFormat }

/** What a document with no recorded choice starts from, but for the grid (design D9). */
export const DEFAULT_CHOICES: Choices = {
	format: 'svg',
	scale: 2,
	background: true,
	grid: false,
}

/**
 * The values the dialog starts from: the recorded choices when the document has them, else the
 * defaults with the Grid equal to the grid setting of the document at that moment.
 */
export function initialChoices(recorded: Choices | undefined, grid: boolean): Choices {
	return recorded ? { ...recorded } : { ...DEFAULT_CHOICES, grid }
}

/** Whether confirming records the choices: only when one of the four differs from the start. */
export function shouldRecord(start: Choices, chosen: Choices): boolean {
	return (
		start.format !== chosen.format ||
		start.scale !== chosen.scale ||
		start.background !== chosen.background ||
		start.grid !== chosen.grid
	)
}

/**
 * The choices a confirmed export compares and records (design D7): the chosen ones, with the format
 * the dialog started with in place of PDF, so that the recorded format stays SVG or PNG.
 */
export function recordedChoices(started: Choices, chosen: DialogChoices): Choices {
	return { ...chosen, format: chosen.format === 'pdf' ? started.format : chosen.format }
}
