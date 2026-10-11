import type { Page } from '@playwright/test'

export interface Pt {
	x: number
	y: number
}

export interface ShapeSnapshot {
	id: string
	type: string
	parentId: string
	x: number
	y: number
	rotation: number
	index: string
	props: Record<string, unknown>
	/** Page-space axis-aligned bounds of the shape geometry (without members). */
	bounds: { x: number; y: number; w: number; h: number }
}

/** Opens the editor page with the e2e hook enabled and waits until it is ready. */
export async function openEditor(page: Page, query = ''): Promise<void> {
	await page.goto(`/?e2e=1${query}`)
	await page.waitForFunction(() => window.__e2e?.ready === true)
}

/** True when the page runs on a macOS user agent (Cmd shortcuts). */
export async function isMac(page: Page): Promise<boolean> {
	return page.evaluate(() => /Mac/i.test(navigator.platform))
}

/** Page-space point to client (viewport) coordinates, as used by the Playwright mouse. */
export async function toScreen(page: Page, p: Pt): Promise<Pt> {
	return page.evaluate((pt) => {
		const s = window.__e2e?.editor.pageToScreen(pt)
		if (!s) throw new Error('editor not ready')
		return { x: s.x, y: s.y }
	}, p)
}

/** Creates shapes through the editor API. Fixture setup only, never the behavior under test. */
export async function seed(page: Page, shapes: Record<string, unknown>[]): Promise<void> {
	await page.evaluate((list) => {
		const editor = window.__e2e?.editor
		if (!editor) throw new Error('editor not ready')
		editor.run(
			() => {
				editor.createShapes(list as never)
			},
			{ history: 'ignore' },
		)
		editor.selectNone()
	}, shapes)
}

/** Reads every shape of the current page, flat (children included). */
export async function readShapes(page: Page): Promise<ShapeSnapshot[]> {
	return page.evaluate(() => {
		const editor = window.__e2e?.editor
		if (!editor) throw new Error('editor not ready')
		return editor.getCurrentPageShapes().map((s) => {
			const b = editor.getShapePageBounds(s)
			return {
				id: s.id as string,
				type: s.type as string,
				parentId: s.parentId as string,
				x: s.x,
				y: s.y,
				rotation: s.rotation,
				index: s.index as string,
				props: s.props as Record<string, unknown>,
				bounds: { x: b?.x ?? 0, y: b?.y ?? 0, w: b?.w ?? 0, h: b?.h ?? 0 },
			}
		})
	})
}

export async function readShape(page: Page, id: string): Promise<ShapeSnapshot> {
	const found = (await readShapes(page)).find((s) => s.id === id)
	if (!found) throw new Error(`shape not found: ${id}`)
	return found
}

/** Page-space center of a shape bounds, optionally shifted. */
export async function centerOf(page: Page, id: string, dx = 0, dy = 0): Promise<Pt> {
	const s = await readShape(page, id)
	return { x: s.bounds.x + s.bounds.w / 2 + dx, y: s.bounds.y + s.bounds.h / 2 + dy }
}

/** Ids of the selected shapes. */
export async function selectedIds(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const editor = window.__e2e?.editor
		if (!editor) throw new Error('editor not ready')
		return editor.getSelectedShapeIds().map((i) => i as string)
	})
}
