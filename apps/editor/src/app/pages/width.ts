/**
 * The widths of the page control and of its list (change `pages-ui`, design D2; spec `pages`, "The
 * page control fits a narrow window"). Pure, so that the rule is tested without a browser; the
 * component sets them as CSS variables from the measured board area and window.
 */

/** The widest the control may be: 200 px, and 12 px inside each side of the board area. */
export function controlMaxWidth(area: number): number {
	return Math.max(0, Math.min(200, area - 24))
}

/** The widest the list may be: 320 px, and 12 px inside each side of the window. */
export function listMaxWidth(window: number): number {
	return Math.max(0, Math.min(320, window - 24))
}
