import { expect, type Locator, type Page } from '@playwright/test'
import { readDocument } from './editor'

/**
 * The Presentation button and panel (spec `presentation`, change `presentation-sequence`): the
 * locators of the panel and of its slides, and the sequence of the document.
 */
export const presentationButton = (page: Page) => page.getByTestId('presentation-button')
export const presentationPanel = (page: Page) => page.getByTestId('presentation-panel')
export const presentationClose = (page: Page) => page.getByTestId('presentation-close')
export const presentButton = (page: Page) => page.getByTestId('presentation-present')
export const slideList = (page: Page) => page.getByTestId('slide-list')
export const slideRows = (page: Page) => page.getByTestId('slide-row')
export const slideNameField = (page: Page) => page.getByTestId('slide-name-field')
export const presentationLive = (page: Page) => page.getByTestId('presentation-live')
export const presentationEmpty = (page: Page) => page.getByTestId('presentation-empty')
export const transitionGroup = (page: Page) => page.getByTestId('presentation-transition')
export const transitionRadio = (page: Page, value: 'animated' | 'cut') =>
	page.getByTestId(`transition-${value}`)

/** Opens the panel with its button and waits for it. */
export async function openPanel(page: Page): Promise<void> {
	await presentationButton(page).click()
	await expect(presentationPanel(page)).toBeVisible()
}

/** One row of the list as it is shown: its number, its name and the name of its page. */
export interface SlideReadout {
	number: string
	name: string
	page: string
}

/** The rows of the list, in order. */
export async function readSlides(page: Page): Promise<SlideReadout[]> {
	return slideRows(page).evaluateAll((rows) =>
		rows.map((row) => ({
			number: row.querySelector('[data-part="slide-number"]')?.textContent ?? '',
			name: row.querySelector('[data-part="slide-name"]')?.textContent ?? '',
			page: row.querySelector('[data-part="slide-page"]')?.textContent ?? '',
		})),
	)
}

/** The names of the rows of the list, in order. */
export async function slideNames(page: Page): Promise<string[]> {
	return (await readSlides(page)).map((s) => s.name)
}

/** The row of the slide whose frame is named `name`. */
export function slideRow(page: Page, name: string): Locator {
	return slideRows(page).filter({
		has: page.locator('[data-part="slide-name"]', { hasText: new RegExp(`^${literal(name)}$`) }),
	})
}

/** The Rename, Move up or Move down button of the row of `name`. */
export function slideButton(page: Page, name: string, action: 'rename' | 'up' | 'down'): Locator {
	return slideRow(page, name).getByTestId(`slide-${action}`)
}

function literal(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The sequence of the document: the ids of its slides, in order. */
export async function readSequence(page: Page): Promise<string[]> {
	return (await readDocument(page)).presentation ?? []
}

/** The names of the frames of the sequence, in order, read from the document of every page. */
export async function sequenceNames(page: Page): Promise<string[]> {
	const doc = await readDocument(page)
	const shapes = [...doc.shapes, ...(doc.pages ?? []).flatMap((p) => p.shapes ?? [])]
	return (doc.presentation ?? []).map((id) => shapes.find((s) => s.id === id)?.name ?? '')
}
