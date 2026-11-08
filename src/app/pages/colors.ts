/**
 * The colors of the page control and of its list (change `pages-ui`, design D10), the ones of the
 * top bar and the settings panel. One module, so that `colors.test.ts` checks them against WCAG AA
 * and the component writes them as CSS variables.
 */
export const PAGE_COLORS = {
	/** The text of the control, of the rows and of the enabled actions. */
	text: '#1f1f1f',
	/** The background of the control, the list and the menu of actions. */
	background: '#ffffff',
	/** A row under the pointer. */
	hover: '#eef2f8',
	/** The row of the current page. */
	current: '#dbe8fb',
	currentText: '#1f1f1f',
	/** The focus ring. */
	focus: '#2f80ed',
	/** The chevron, the "..." and the plus. */
	icon: '#3c3c3c',
	/** A disabled action. */
	disabled: '#767676',
} as const
