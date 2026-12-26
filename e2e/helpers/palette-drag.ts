import type { Page } from '@playwright/test'
import type { Pt, Rect } from './editor'

export interface DragTileOptions {
	/** The number of pointer moves from the tile to the release point (10 by default). */
	steps?: number
	/** Client points the pointer passes through on its way, each reached in `steps` moves. */
	via?: Pt[]
	/** Press Escape at the end of the way, before the release. */
	escape?: boolean
	/** Keep the button down at the end of the way: the caller releases it. */
	hold?: boolean
}

/** The client centre of the palette tile of `kind`. */
export async function tileCenter(page: Page, kind: string): Promise<Pt> {
	const tile = page.getByTestId(`palette-${kind}`)
	await tile.scrollIntoViewIfNeeded()
	const box = await tile.boundingBox()
	if (!box) throw new Error(`no palette tile for ${kind}`)
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Drags the palette tile of `kind` with the mouse (change `palette-drag-drop`): presses its centre,
 * moves through `via` to `to` (client points), optionally presses Escape, and releases at `to`.
 */
export async function dragTile(
	page: Page,
	kind: string,
	to: Pt,
	options: DragTileOptions = {},
): Promise<void> {
	await dragButton(page, `palette-${kind}`, to, options)
}

/** The same gesture on any button of the palette, by its test id. */
export async function dragButton(
	page: Page,
	testId: string,
	to: Pt,
	options: DragTileOptions = {},
): Promise<void> {
	// The palette scrolls when it is taller than the window: the button is brought into view first.
	const button = page.getByTestId(testId)
	await button.scrollIntoViewIfNeeded()
	const box = await button.boundingBox()
	if (!box) throw new Error(`no button ${testId}`)
	const steps = options.steps ?? 10
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	for (const p of options.via ?? []) await page.mouse.move(p.x, p.y, { steps })
	await page.mouse.move(to.x, to.y, { steps })
	if (options.escape) await page.keyboard.press('Escape')
	if (!options.hold) await page.mouse.up()
}

/** The client box of the ghost of a dragged tile, or null when no ghost is drawn. */
export async function ghostBox(page: Page): Promise<Rect | null> {
	const layer = page.locator('[data-testid="drop-ghost"]')
	if ((await layer.locator('*').count()) === 0) return null
	// The figure of the ghost, as for a shape: a pictogram may sit astride its outline.
	const body = layer.locator('[data-part="body"]').first()
	const ghost = (await body.count()) > 0 ? body : layer.locator('> *').first()
	const box = await ghost.boundingBox()
	return box ? { x: box.x, y: box.y, w: box.width, h: box.height } : null
}

/** The default size of a kind, in document units, from the table of the page. */
export async function defaultSizeOf(page: Page, kind: string): Promise<{ w: number; h: number }> {
	return page.evaluate((k) => {
		const def = window.__e2e?.definitions().find((d) => d.key === k)
		if (!def) throw new Error(`unknown kind ${k}`)
		return def.defaultSize
	}, kind)
}
