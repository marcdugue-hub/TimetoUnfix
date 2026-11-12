import { expect, type Page } from '@playwright/test'
import { sendHostPayload } from './commands'
import { readDocument } from './editor'
import { modifier } from './gestures'
import { openPanel, presentationPanel, presentButton } from './presentation'

/**
 * The running presentation (change `presentation-mode`, design D18): how a test starts it, and
 * what the test hook says about it, states and numbers, never a pixel.
 */

/** What the hook says about the presentation. `view` is the view of the screen, not the camera. */
export interface PresentationReadout {
	running: boolean
	index: number
	slideId: string | null
	total: number
	view: { x: number; y: number; zoom: number } | null
	transitioning: boolean
	highlighter: boolean
	strokes: number
	strokesOnPage: number
}

export async function readPresentation(page: Page): Promise<PresentationReadout> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.presentation()
	})
}

/** The id of the frame of the slide shown, or null when no presentation runs. */
export async function shownSlide(page: Page): Promise<string | null> {
	const state = await readPresentation(page)
	return state.running ? state.slideId : null
}

/** Waits until the presentation shows the slide of the frame `id`. */
export async function expectShown(page: Page, id: string): Promise<void> {
	await expect.poll(() => shownSlide(page)).toBe(id)
}

/** Presses the presentation shortcut: Cmd+Enter on macOS, Ctrl+Enter elsewhere. */
export async function presentShortcut(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+Enter`)
}

/**
 * Starts the presentation: by its shortcut, by the Present button of the panel (opened when it is
 * closed), or by the present command of the View menu, `first` or `here` (the stub host of
 * `installHostCommands` delivers it, as the shell does).
 */
export async function startPresentation(
	page: Page,
	how: 'shortcut' | 'button' | 'first' | 'here',
): Promise<void> {
	if (how === 'shortcut') await presentShortcut(page)
	else if (how === 'button') {
		if (!(await presentationPanel(page).isVisible())) await openPanel(page)
		await presentButton(page).click()
	} else await sendHostPayload(page, { name: 'present', from: how })
}

/** The box of a frame under the view of the presentation, in client pixels. */
export async function frameOnScreen(
	page: Page,
	id: string,
): Promise<{ left: number; top: number; w: number; h: number }> {
	const state = await readPresentation(page)
	if (!state.view) throw new Error('no presentation view')
	const doc = await readDocument(page)
	const shapes = [...doc.shapes, ...(doc.pages ?? []).flatMap((p) => p.shapes ?? [])]
	const frame = shapes.find((s) => s.id === id)
	if (!frame) throw new Error(`no frame ${id}`)
	const board = await page.getByTestId('board').boundingBox()
	if (!board) throw new Error('no board')
	const { x, y, zoom } = state.view
	return {
		left: board.x + (frame.x - x) * zoom,
		top: board.y + (frame.y - y) * zoom,
		w: frame.w * zoom,
		h: frame.h * zoom,
	}
}

/** The full screen calls the stub host of `installHostCommands` recorded, in order. */
export async function fullScreenCalls(page: Page): Promise<boolean[]> {
	return page.evaluate(
		() => (window as unknown as { __fullScreenCalls?: boolean[] }).__fullScreenCalls ?? [],
	)
}

/** Makes the stub host answer that the window was already full screen. */
export async function setWasFullScreen(page: Page, value: boolean): Promise<void> {
	await page.evaluate((v) => {
		;(window as unknown as { __wasFullScreen?: boolean }).__wasFullScreen = v
	}, value)
}

/**
 * Tells the page, as the shell does, that the window left full screen: the listener the page gave
 * the stub host of `installHostCommands`, when it gave one (a page that does not listen hears
 * nothing).
 */
export async function leaveFullScreen(page: Page): Promise<void> {
	await page.evaluate(() => {
		;(window as unknown as { __leaveFullScreen?: () => void }).__leaveFullScreen?.()
	})
}

/** The elements of the presentation (design D7 and D18). */
export const presentationRegion = (page: Page) => page.getByTestId('presentation-region')
export const presentationCover = (page: Page) => page.getByTestId('presentation-cover')
export const presentationNumber = (page: Page) => page.getByTestId('presentation-number')
export const presentationProgress = (page: Page) => page.getByTestId('presentation-progress')
export const presentationIndicator = (page: Page) => page.getByTestId('presentation-highlighter')
export const presentationAnnounce = (page: Page) => page.getByTestId('presentation-announce')
export const presentationStrokes = (page: Page) => page.getByTestId('presentation-strokes')
