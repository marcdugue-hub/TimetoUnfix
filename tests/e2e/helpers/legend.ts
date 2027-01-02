import type { Page } from '@playwright/test'
import type { Shape } from '../../../apps/editor/src/core-pkg/board'
import type { Pt } from './editor'
import { readCamera, readShapes } from './editor'

/** The Legend button of the Facilitation tools group of the palette (spec `legend`). */
export function legendButton(page: Page) {
	return page.getByTestId('palette-legend')
}

/** Presses the Legend button, as the user does. */
export async function pressLegend(page: Page): Promise<void> {
	await legendButton(page).click()
}

/** The legends of the document, in paint order. */
export async function legends(page: Page): Promise<Shape[]> {
	return (await readShapes(page)).filter((s) => s.kind === 'legend')
}

/** The only legend of the document; fails when there is not exactly one. */
export async function theLegend(page: Page): Promise<Shape> {
	const found = await legends(page)
	if (found.length !== 1) throw new Error(`${found.length} legends, expected one`)
	return found[0] as Shape
}

/** The group of a legend on the board. */
export function legendNode(page: Page, id: string) {
	return page.getByTestId(`shape-${id}`)
}

export interface LegendRowReadout {
	/** The key of the row, as the core derives it. */
	row: string
	/** The name drawn for the row. */
	name: string
}

export interface LegendReadout {
	header: string | null
	/** The line of an empty legend, or null. */
	empty: string | null
	rows: LegendRowReadout[]
}

/** What a legend draws: its header, its empty line and its rows in order, read from the drawing. */
export async function readLegend(page: Page, id: string): Promise<LegendReadout> {
	return legendNode(page, id).evaluate((node) => {
		const text = (el: Element | null) => el?.textContent ?? null
		return {
			header: text(node.querySelector('[data-part="legend-header"]')),
			empty: text(node.querySelector('[data-part="legend-empty"]')),
			rows: [...node.querySelectorAll('[data-part="legend-row"]')].map((row) => ({
				row: row.getAttribute('data-row') ?? '',
				name: text(row.querySelector('[data-part="legend-name"]')) ?? '',
			})),
		}
	})
}

/** The drawn parts of the miniature of one row. */
export function miniature(page: Page, id: string, row: string) {
	return legendNode(page, id).locator(
		`[data-part="legend-row"][data-row="${row}"] [data-part="legend-miniature"]`,
	)
}

/** The document point at the center of the visible board, from the camera and the board box. */
export async function viewCenter(page: Page): Promise<Pt> {
	const camera = await readCamera(page)
	const box = await page.getByTestId('board').boundingBox()
	if (!box) throw new Error('the board is not shown')
	return {
		x: camera.x + box.width / 2 / camera.zoom,
		y: camera.y + box.height / 2 / camera.zoom,
	}
}
