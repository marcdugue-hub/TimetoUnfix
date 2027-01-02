import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import type { Document } from '../../../apps/editor/src/core-pkg/board'
import { readDocument } from './editor'
import { applyProperties, openProperties } from './properties'

/**
 * The Document colors of a document (change `document-colors`): the six slots of the Properties
 * dialog and the row of the pickers. Every helper acts as the user does, through the page; the
 * document is read through the hook.
 */

export type Slot = 1 | 2 | 3 | 4 | 5 | 6
export const SLOTS: readonly Slot[] = [1, 2, 3, 4, 5, 6]

export const documentColorsSection = (page: Page) => page.getByTestId('properties-document-colors')
/** The swatch of a slot: the native color input that opens the chooser of the system. */
export const colorSwatch = (page: Page, n: Slot) => page.getByTestId(`properties-color-${n}`)
export const colorHex = (page: Page, n: Slot) => page.getByTestId(`properties-color-hex-${n}`)
export const colorName = (page: Page, n: Slot) => page.getByTestId(`properties-color-name-${n}`)
/** The message beside a slot whose hex field is invalid. */
export const colorMessage = (page: Page, n: Slot) =>
	page.getByTestId(`properties-color-message-${n}`)
export const colorClear = (page: Page, n: Slot) => page.getByTestId(`properties-color-clear-${n}`)
/** A swatch of the Document colors row of the open picker. */
export const docColor = (page: Page, n: Slot) => page.getByTestId(`doc-color-${n}`)

/** The document colors the document holds, in slot order. */
export async function readDocumentColors(
	page: Page,
): Promise<NonNullable<Document['documentColors']>> {
	return (await readDocument(page)).documentColors ?? []
}

/** Types a hex and a name into the slots the test names, in the open dialog. */
export async function fillDocumentColors(
	page: Page,
	slots: { slot: Slot; hex?: string; name?: string }[],
): Promise<void> {
	for (const { slot, hex, name } of slots) {
		if (hex !== undefined) {
			await colorHex(page, slot).fill(hex)
			await colorHex(page, slot).blur()
		}
		if (name !== undefined) await colorName(page, slot).fill(name)
	}
}

/** Opens the Properties dialog, fills the slots it names and presses Apply: one gesture. */
export async function setDocumentColors(
	page: Page,
	slots: { slot: Slot; hex?: string; name?: string }[],
): Promise<void> {
	await openProperties(page)
	await fillDocumentColors(page, slots)
	await applyProperties(page)
}

/** What the six slots of the open dialog show: the hex field and the name field of each. */
export async function readSlots(page: Page): Promise<{ hex: string; name: string }[]> {
	const out: { hex: string; name: string }[] = []
	for (const n of SLOTS) {
		out.push({
			hex: await colorHex(page, n).inputValue(),
			name: await colorName(page, n).inputValue(),
		})
	}
	return out
}

/** Six empty slots, as `readSlots` gives them. */
export const EMPTY_SLOTS = SLOTS.map(() => ({ hex: '', name: '' }))

/** Asserts that the open dialog shows the slots given, the others empty. */
export async function expectSlots(
	page: Page,
	filled: Partial<Record<Slot, { hex: string; name?: string }>>,
): Promise<void> {
	const want = SLOTS.map((n) => ({ hex: filled[n]?.hex ?? '', name: filled[n]?.name ?? '' }))
	await expect.poll(() => readSlots(page)).toEqual(want)
}
