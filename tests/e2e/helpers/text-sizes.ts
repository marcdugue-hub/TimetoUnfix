import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import type { Settings, TextFamily, TextSizes } from '../../../apps/editor/src/core-pkg/board'
import { readDocument } from './editor'

/**
 * The Text sizes of a document (change `text-size-defaults`): the section of the Properties
 * dialog, one row per family with the text size control. Every helper acts as the user does,
 * through the page; the document is read through the hook.
 */

/** The families, in the order of the rows. */
export const FAMILIES: readonly TextFamily[] = [
	'avatarName',
	'markerName',
	'baseTitle',
	'crewTitle',
	'forumTitle',
	'postIt',
	'freeText',
	'shapeLabel',
	'connectorLabel',
	'frameName',
	'legend',
]

export const textSizesSection = (page: Page) => page.getByTestId('properties-text-sizes')
export const sizeRow = (page: Page, family: TextFamily) =>
	page.getByTestId(`properties-text-size-${family}`)
export const sizeField = (page: Page, family: TextFamily) =>
	sizeRow(page, family).getByTestId('text-size-input')
export const sizeMinus = (page: Page, family: TextFamily) =>
	sizeRow(page, family).getByTestId('text-size-minus')
export const sizePlus = (page: Page, family: TextFamily) =>
	sizeRow(page, family).getByTestId('text-size-plus')
export const sizeAuto = (page: Page, family: TextFamily) =>
	sizeRow(page, family).getByTestId('text-size-auto')

/** The text sizes the document holds. */
export async function readTextSizes(page: Page): Promise<TextSizes> {
	const sizes = (await readDocument(page)).settings?.textSizes ?? {}
	return Object.fromEntries(Object.entries(sizes).filter(([, v]) => v != null)) as TextSizes
}

/** The settings of a new document, with the text sizes given. */
export function settingsWithSizes(textSizes: TextSizes): Settings {
	return {
		nonOverlap: true,
		memberNonOverlap: true,
		scaleMembers: true,
		shadows: true,
		grid: false,
		snap: false,
		guides: true,
		textSizes,
	}
}

/** Types a size in the field of a row and presses a key (Enter by default). */
export async function typeRowSize(
	page: Page,
	family: TextFamily,
	value: string,
	key = 'Enter',
): Promise<void> {
	await sizeField(page, family).fill(value)
	await sizeField(page, family).press(key)
}

/** Checks the fields of the open dialog: the families named hold their size, the others are empty. */
export async function expectRows(page: Page, sizes: TextSizes): Promise<void> {
	for (const family of FAMILIES) {
		const size = sizes[family]
		await expect(sizeField(page, family), family).toHaveValue(size == null ? '' : String(size))
		await expect(sizeAuto(page, family), family).toHaveAttribute(
			'aria-pressed',
			size == null ? 'true' : 'false',
		)
	}
}

/** Opens the Properties dialog, types the sizes it names in their rows and presses Apply. */
export async function setTextSizes(page: Page, sizes: TextSizes): Promise<void> {
	await page.getByTestId('properties-button').click()
	await expect(page.getByTestId('properties-dialog')).toBeVisible()
	for (const family of FAMILIES) {
		const size = sizes[family]
		if (size != null) await typeRowSize(page, family, String(size))
	}
	await page.getByTestId('properties-apply').click()
	await expect(page.getByTestId('properties-dialog')).toBeHidden()
}
