import { CHANNELS } from './ipc'

/** The name of the application: the title of a window that has no file, and the page's own title. */
export const APP_TITLE = 'TimeToUnfix'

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

/** The part of a window that bringing it to the front uses, so that the rule is testable. */
export interface FocusableWindow {
	isMinimized(): boolean
	restore(): void
	focus(): void
}

/**
 * Brings an open window to the front when its file is asked for again (spec `desktop-shell`, "A
 * file is open in at most one window"): a minimized window is restored, then the window takes the
 * focus. The shell opens no second window (design D5).
 */
export function bringToFront(window: FocusableWindow): void {
	if (window.isMinimized()) window.restore()
	window.focus()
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

/** What `relayFullScreenLeft` needs of a window: a test double is enough. */
export interface RelayWindow {
	on(event: 'leave-full-screen', listener: () => void): unknown
	isDestroyed(): boolean
	webContents: { send(channel: string, ...args: unknown[]): void }
}

/**
 * Tells the page of a window, and only that page, when its window leaves full screen, whatever
 * made it leave (change `presentation-mode`, design D11): the presentation ends there.
 */
export function relayFullScreenLeft(window: RelayWindow): void {
	window.on('leave-full-screen', () => {
		if (!window.isDestroyed()) window.webContents.send(CHANNELS.fullScreenLeft)
	})
}
