/** The name of the application: the title of a window that has no file, and the page's own title. */
export const APP_TITLE = 'unFIX board'

/**
 * The title of a window: the title of its document, else the name of its file, then the
 * application; and, for a document modified since its last Save or Open, the dot `• ` before all
 * of it (spec `desktop-shell`, "A modified window shows it in its title").
 */
export function titleFor(
	documentTitle: string | null | undefined,
	fileName: string | undefined,
	modified = false,
): string {
	const title = documentTitle
		? `${documentTitle} - ${APP_TITLE}`
		: fileName
			? `${fileName} - ${APP_TITLE}`
			: APP_TITLE
	return modified ? `• ${title}` : title
}

export interface Rect {
	x: number
	y: number
	width: number
	height: number
}

/** How far a new window sits from the one it was opened from. */
export const CASCADE_STEP = 28

/**
 * Where a new window goes so that it does not hide the focused one exactly: a step down and to the
 * right of it, and back at the corner of the work area when it would leave it. `undefined` when
 * there is no focused window, and the system places the window.
 */
export function cascade(
	from: Rect | undefined,
	size: { width: number; height: number },
	work: Rect,
): { x: number; y: number } | undefined {
	if (!from) return undefined
	const x = from.x + CASCADE_STEP
	const y = from.y + CASCADE_STEP
	const inside =
		x >= work.x &&
		y >= work.y &&
		x + size.width <= work.x + work.width &&
		y + size.height <= work.y + work.height
	return inside ? { x, y } : { x: work.x, y: work.y }
}
