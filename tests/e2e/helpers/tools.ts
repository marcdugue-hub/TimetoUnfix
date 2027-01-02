import { expect, type Locator, type Page } from '@playwright/test'
import type { Document } from '../../../apps/editor/src/core-pkg/board'
import { escapePageListAfterDialog, pageAction, pageListMenu } from './pages'

/**
 * The tool set of a page (change `page-tool-sets`): the Tools dialog that the menu of actions of a
 * page row opens, its eight switches, and readouts of the palette that follows it.
 */

/** A tool family, as the file and the test ids name it. */
export type ToolFamilyName = 'unfix' | 'common' | 'diagram' | 'presentation'
/** A column of the tool set. */
export type ToolColumnName = 'owner' | 'participants'

export const TOOL_FAMILIES: readonly ToolFamilyName[] = [
	'unfix',
	'common',
	'diagram',
	'presentation',
]
export const TOOL_COLUMNS: readonly ToolColumnName[] = ['owner', 'participants']

/** The Tools dialog of a page. */
export function toolsDialog(page: Page): Locator {
	return page.getByTestId('page-tools-dialog')
}

/** The switch of a family in a column of the open Tools dialog. */
export function toolSwitch(page: Page, family: ToolFamilyName, column: ToolColumnName): Locator {
	return toolsDialog(page).getByTestId(`page-tools-${family}-${column}`)
}

/** Opens the Tools dialog of the page `name` from its menu of actions (the list opened if needed). */
export async function openToolsDialog(page: Page, name: string): Promise<Locator> {
	await pageAction(page, name, 'tools')
	await expect(toolsDialog(page)).toBeVisible()
	return toolsDialog(page)
}

/** Closes the Tools dialog with its Close button. */
export async function closeToolsDialog(page: Page): Promise<void> {
	await toolsDialog(page)
		.getByRole('button', { name: /^(Close|Fermer)$/ })
		.click()
	await expect(toolsDialog(page)).toBeHidden()
}

/** Closes the Tools dialog with Close, then the page list with Escape. */
export async function closeToolsAndList(page: Page): Promise<void> {
	await closeToolsDialog(page)
	await escapePageListAfterDialog(page)
}

/**
 * Turns the switches `switches` of the Tools dialog of the page `name` to `shown` with real presses
 * (only those not already in that state), then closes the dialog and the page list.
 */
export async function setTools(
	page: Page,
	name: string,
	switches: [ToolFamilyName, ToolColumnName][],
	shown: boolean,
): Promise<void> {
	await openToolsDialog(page, name)
	for (const [family, column] of switches) {
		const control = toolSwitch(page, family, column)
		if ((await control.getAttribute('aria-checked')) !== String(shown)) await control.click()
		await expect(control).toHaveAttribute('aria-checked', String(shown))
	}
	await closeToolsAndList(page)
	await expect(pageListMenu(page)).toBeHidden()
}

/** The states of the eight switches of the open dialog, by `<family>-<column>`. */
export async function switchStates(page: Page): Promise<Record<string, boolean>> {
	const states: Record<string, boolean> = {}
	for (const family of TOOL_FAMILIES)
		for (const column of TOOL_COLUMNS)
			states[`${family}-${column}`] =
				(await toolSwitch(page, family, column).getAttribute('aria-checked')) === 'true'
	return states
}

/** The eight switches on but those listed. */
export function statesWithOff(...off: [ToolFamilyName, ToolColumnName][]): Record<string, boolean> {
	const states: Record<string, boolean> = {}
	for (const family of TOOL_FAMILIES)
		for (const column of TOOL_COLUMNS)
			states[`${family}-${column}`] = !off.some(([f, c]) => f === family && c === column)
	return states
}

/** The test ids of the groups the palette draws, in order. */
export async function paletteGroupIds(page: Page): Promise<string[]> {
	return page
		.locator('[data-testid^="palette-group-"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
}

/** The test ids of the buttons of a group of the palette, tiles and commands, in order. */
export async function groupButtons(page: Page, group: string): Promise<string[]> {
	return page
		.getByTestId(group)
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
}

/** The three command buttons of the palette (Legend, Cards, Import image). */
export const PALETTE_COMMANDS = ['palette-legend', 'palette-cards', 'palette-import-image']

/** The tiles of the palette: every button of a kind, not a command. */
export function paletteTiles(page: Page): Locator {
	return page
		.getByTestId('palette')
		.locator(
			'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"]):not([data-testid="palette-import-image"])',
		)
}

/** The seven groups of the palette when every family is offered. */
export const ALL_GROUPS = [
	'palette-group-base-turf',
	'palette-group-crew',
	'palette-group-forum',
	'palette-group-person',
	'palette-group-annotation',
	'palette-group-facilitation',
	'palette-group-shapes',
]

/** The tool set of a page as `document.json` writes it. */
export interface HiddenToolsData {
	owner?: ToolFamilyName[]
	participants?: ToolFamilyName[]
}

/** `doc` with the tool set `hidden` on its page at `index` (fixture setup only). */
export function withHiddenTools(doc: Document, index: number, hidden: HiddenToolsData): Document {
	return {
		...doc,
		pages: (doc.pages ?? []).map((p, i) => (i === index ? { ...p, hiddenTools: hidden } : p)),
	}
}
