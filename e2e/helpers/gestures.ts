import type { Page } from '@playwright/test'
import { centerOf, isMac, type Pt, selectedIds, toScreen } from './editor'

/** Presses at a document point, moves to another in steps, and releases (unless asked not to). */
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

/** Press at a document point and keep the button down. */
export async function press(page: Page, at: Pt): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
	await page.mouse.down()
}

/** Moves the pointer, button held, to a document point. */
export async function moveTo(page: Page, to: Pt, steps = 8): Promise<void> {
	const s = await toScreen(page, to)
	await page.mouse.move(s.x, s.y, { steps })
}

export async function release(page: Page): Promise<void> {
	await page.mouse.up()
}

/** Drags a shape from `grab` (document point, defaults to its center) by an offset. */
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

export async function click(page: Page, at: Pt, opts: { shift?: boolean } = {}): Promise<void> {
	const s = await toScreen(page, at)
	if (opts.shift) await page.keyboard.down('Shift')
	await page.mouse.click(s.x, s.y)
	if (opts.shift) await page.keyboard.up('Shift')
}

/** Wheel over a document point; with `ctrl` it zooms, otherwise it pans. */
export async function wheel(
	page: Page,
	at: Pt,
	delta: { x?: number; y?: number },
	opts: { ctrl?: boolean } = {},
): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
	if (opts.ctrl) await page.keyboard.down('Control')
	await page.mouse.wheel(delta.x ?? 0, delta.y ?? 0)
	if (opts.ctrl) await page.keyboard.up('Control')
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

/** Alternative redo: Ctrl+Y, on every platform. */
export async function redoCtrlY(page: Page): Promise<void> {
	await page.keyboard.press('Control+y')
}

export async function pressEscape(page: Page): Promise<void> {
	await page.keyboard.press('Escape')
}

/** Chooses a kind in the palette, which arms the creation tool. */
export async function armTool(page: Page, kind: string): Promise<void> {
	await page.getByTestId(`palette-${kind}`).click()
}

/** The keys of the palette buttons that are pressed. */
export async function pressedTools(page: Page): Promise<string[]> {
	return page
		.getByTestId('palette')
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '') ?? ''),
		)
}

/** Arms a tool and clicks a document point. */
export async function createShape(page: Page, kind: string, at: Pt): Promise<void> {
	await armTool(page, kind)
	await click(page, at)
}

/** Creates a shape of a kind at a document point with the palette, and returns its id. */
export async function make(page: Page, kind: string, at: Pt): Promise<string> {
	await createShape(page, kind, at)
	const id = (await selectedIds(page))[0]
	if (!id) throw new Error(`no ${kind} was created`)
	return id
}

/** Chooses a language in the menu of the language control, as the user would. */
export async function chooseLanguage(page: Page, code: 'en' | 'fr'): Promise<void> {
	await page.getByTestId('language-button').click()
	await page.getByTestId(`language-option-${code}`).click()
}
