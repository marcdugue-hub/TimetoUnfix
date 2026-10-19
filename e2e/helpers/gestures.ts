import type { Page } from '@playwright/test'
import { centerOf, isMac, type Pt, readShape, toScreen } from './editor'

export type Handle =
	| 'top_left'
	| 'top_right'
	| 'bottom_left'
	| 'bottom_right'
	| 'top'
	| 'right'
	| 'bottom'
	| 'left'

/** Drag between two page-space points with real mouse events. */
export async function drag(
	page: Page,
	from: Pt,
	to: Pt,
	opts: { steps?: number; release?: boolean } = {},
): Promise<void> {
	const a = await toScreen(page, from)
	const b = await toScreen(page, to)
	await page.mouse.move(a.x, a.y)
	await page.mouse.down()
	await page.mouse.move(b.x, b.y, { steps: opts.steps ?? 12 })
	if (opts.release !== false) await page.mouse.up()
}

/** Drags a shape from `grab` (page point, defaults to its center) by an offset. */
export async function dragShapeBy(
	page: Page,
	id: string,
	delta: Pt,
	grab?: Pt,
	opts: { steps?: number } = {},
): Promise<void> {
	const start = grab ?? (await centerOf(page, id))
	await drag(page, start, { x: start.x + delta.x, y: start.y + delta.y }, opts)
}

export async function click(page: Page, at: Pt): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.click(s.x, s.y)
}

export async function doubleClick(page: Page, at: Pt): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.dblclick(s.x, s.y)
}

/** Position of a resize handle of a shape (page space), from its page bounds. */
export async function handlePoint(page: Page, id: string, handle: Handle): Promise<Pt> {
	const { bounds: b } = await readShape(page, id)
	const cx = b.x + b.w / 2
	const cy = b.y + b.h / 2
	const map: Record<Handle, Pt> = {
		top_left: { x: b.x, y: b.y },
		top_right: { x: b.x + b.w, y: b.y },
		bottom_left: { x: b.x, y: b.y + b.h },
		bottom_right: { x: b.x + b.w, y: b.y + b.h },
		top: { x: cx, y: b.y },
		bottom: { x: cx, y: b.y + b.h },
		left: { x: b.x, y: cy },
		right: { x: b.x + b.w, y: cy },
	}
	return map[handle]
}

/** Selects the shape, then drags one of its resize handles by an offset. */
export async function resizeByHandle(
	page: Page,
	id: string,
	handle: Handle,
	delta: Pt,
	opts: { steps?: number } = {},
): Promise<void> {
	await page.evaluate((shapeId) => {
		const editor = window.__e2e?.editor
		editor?.select(shapeId as never)
	}, id)
	const at = await handlePoint(page, id, handle)
	await drag(page, at, { x: at.x + delta.x, y: at.y + delta.y }, opts)
}

export async function modifier(page: Page): Promise<'Meta' | 'Control'> {
	return (await isMac(page)) ? 'Meta' : 'Control'
}

/** Undo: Cmd+Z on macOS, Ctrl+Z elsewhere. */
export async function undo(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+z`)
}

/** Primary redo: Cmd+Shift+Z on macOS, Ctrl+Shift+Z elsewhere. */
export async function redo(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+Shift+z`)
}

/** Alternative redo: Ctrl+Y (non-macOS platforms). */
export async function redoCtrlY(page: Page): Promise<void> {
	await page.keyboard.press('Control+y')
}

/**
 * Types text in the focused editable (post-it or geo label) with real key events, at a
 * pace a person can reach, then waits for the last character to be applied. Back to back,
 * the engine's rich text editor applies characters after later key events, which moves
 * the caret off by one.
 */
export async function typeText(page: Page, text: string): Promise<void> {
	await page.keyboard.type(text, { delay: 15 })
	const last = text.slice(-1)
	if (last && last !== '\n') {
		await page.waitForFunction((ch) => {
			const el = document.activeElement
			return !el || !(el as HTMLElement).isContentEditable || (el.textContent ?? '').endsWith(ch)
		}, last)
	}
	await page.evaluate(
		() =>
			new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
			),
	)
}

/** Leaves the text edit mode of the current shape. */
export async function exitEdit(page: Page): Promise<void> {
	await page.keyboard.press('Escape')
}

/**
 * Presses a key `n` times at human speed: one animation frame between presses. Fired back
 * to back, the engine's rich text editor drops or reorders some presses (measured on the
 * built-in note shape too), which makes selections by keyboard flaky.
 */
export async function pressTimes(page: Page, key: string, n: number): Promise<void> {
	for (let i = 0; i < n; i++) {
		await page.keyboard.press(key)
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))))
	}
}

/**
 * Waits until the rich text editor of the edited shape is created, focused and past the
 * engine's own start-up timer (selection of the text, final focus, about 100 ms). Keys
 * sent earlier can be applied before that selection and be overwritten by it.
 */
export async function waitForTextEditor(page: Page): Promise<void> {
	await page.waitForFunction(() => {
		const editor = window.__e2e?.editor
		const active = document.activeElement as HTMLElement | null
		return Boolean(editor?.getRichTextEditor()) && Boolean(active?.isContentEditable)
	})
	await page.waitForTimeout(150)
}

export async function isEditing(page: Page): Promise<boolean> {
	return page.evaluate(() => Boolean(window.__e2e?.editor.getEditingShapeId()))
}
