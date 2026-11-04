import type { ExportSettings } from '../../core-pkg/board'

/** The four choices of the Export dialog; the document records the same four. */
export type Choices = ExportSettings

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
