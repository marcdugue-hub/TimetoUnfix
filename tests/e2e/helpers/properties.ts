import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { openEditor, rememberLanguage } from './editor'
import { modifier } from './gestures'

/**
 * The Properties dialog (spec `document-properties`): the button of the File group, the three
 * fields of the dialog, its formatting toolbar and the two ways of closing it. Every helper acts
 * as the user does, through the page.
 */

export const propertiesButton = (page: Page) => page.getByTestId('properties-button')
export const propertiesDialog = (page: Page) => page.getByTestId('properties-dialog')
export const propertiesTitle = (page: Page) => page.getByTestId('properties-title')
export const propertiesAuthor = (page: Page) => page.getByTestId('properties-author')
export const propertiesDescription = (page: Page) => page.getByTestId('properties-description')
export const propertiesLanguage = (page: Page) => page.getByTestId('properties-language')
/** The Frame ratio selector of the Presentation section (spec `document-properties`, `frames`). */
export const propertiesFrameRatio = (page: Page) => page.getByTestId('properties-frame-ratio')
export const propertiesPresentation = (page: Page) => page.getByTestId('properties-presentation')
export const propertiesApply = (page: Page) => page.getByTestId('properties-apply')
export const propertiesCancel = (page: Page) => page.getByTestId('properties-cancel')
/** A button of the description's formatting row, by its name: `bold`, `h2`, `center`, … */
export const propertiesFormat = (page: Page, name: string) => page.getByTestId(`properties-${name}`)
export const propertiesLinkInput = (page: Page) => page.getByTestId('properties-link-input')

/** Opens the Properties dialog with the button of the File group. */
export async function openProperties(page: Page): Promise<void> {
	await propertiesButton(page).click()
	await expect(propertiesDialog(page)).toBeVisible()
}

/** What the three fields hold, as the user sees them. */
export interface PropertiesReadout {
	title: string
	author: string
	/** The text of the description field, as the editor draws it. */
	description: string
}

export async function readProperties(page: Page): Promise<PropertiesReadout> {
	return {
		title: await propertiesTitle(page).inputValue(),
		author: await propertiesAuthor(page).inputValue(),
		description: await propertiesDescription(page).evaluate((el) =>
			(el as HTMLElement).innerText.replace(/\n$/, ''),
		),
	}
}

/** Replaces the text of the description field, as a user typing it would. */
export async function typeDescription(page: Page, text: string): Promise<void> {
	await propertiesDescription(page).click()
	await page.keyboard.press(`${await modifier(page)}+a`)
	await page.keyboard.press('Delete')
	if (text !== '') await page.keyboard.type(text)
}

/** Fills the fields a test names and leaves the others as they are. */
export async function fillProperties(
	page: Page,
	values: { title?: string; author?: string; description?: string },
): Promise<void> {
	if (values.title !== undefined) await propertiesTitle(page).fill(values.title)
	if (values.author !== undefined) await propertiesAuthor(page).fill(values.author)
	if (values.description !== undefined) await typeDescription(page, values.description)
}

/** Presses Apply and waits until the dialog is closed. */
export async function applyProperties(page: Page): Promise<void> {
	await propertiesApply(page).click()
	await expect(propertiesDialog(page)).toBeHidden()
}

/** Opens the dialog, fills the fields it names and applies: one gesture of the user. */
export async function setProperties(
	page: Page,
	values: { title?: string; author?: string; description?: string },
): Promise<void> {
	await openProperties(page)
	await fillProperties(page, values)
	await applyProperties(page)
}

/**
 * Changes the language of the document the way every build offers it (change `language-menu`): opens
 * the Properties dialog, chooses the language in its selector, presses Apply and waits until the
 * dialog is closed. One gesture of the user. The desktop app also has the View menu
 * (`chooseMenuItem(app, 'language-fr')`).
 */
export async function chooseLanguage(page: Page, code: 'en' | 'fr'): Promise<void> {
	await openProperties(page)
	await propertiesLanguage(page).selectOption(code)
	await applyProperties(page)
	rememberLanguage(page, code)
}

/** Opens the editor and puts the document in French: the language is chosen, never inherited. */
export async function openEditorInFrench(page: Page, query = ''): Promise<void> {
	await openEditor(page, query)
	await chooseLanguage(page, 'fr')
}

/** Opens the editor as a user of a system in `locale` does: the locale chooses nothing, French is chosen. */
export async function openEditorFor(page: Page, locale: string, query = ''): Promise<void> {
	if (/^fr(-|$)/i.test(locale)) await openEditorInFrench(page, query)
	else await openEditor(page, query)
}

/** Opens the Properties dialog, chooses a frame ratio and applies: one gesture of the user. */
export async function chooseFrameRatio(page: Page, ratio: '16:9' | '4:3'): Promise<void> {
	await openProperties(page)
	await propertiesFrameRatio(page).selectOption(ratio)
	await applyProperties(page)
}
