import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { DECKS } from '../../src/app/cards/catalog'
import type { Shape } from '../../src/core-pkg/board'
import { readShapes } from './editor'

/**
 * Helpers of `unfix-cards`: the Cards button, the dialog, a card and a deck. They share the editor
 * helpers and the image helpers; only what is specific to the cards is here.
 */

export const CARDS_DIR = fileURLToPath(new URL('../../assets/cards/', import.meta.url))

export const cardsButton = (page: Page) => page.getByTestId('palette-cards')
export const cardsDialog = (page: Page) => page.getByTestId('cards-dialog')
export const cardsClose = (page: Page) => page.getByTestId('cards-close')
export const cardsTab = (page: Page, deck: string) => page.getByTestId(`cards-tab-${deck}`)
export const cardsTabs = (page: Page) => cardsDialog(page).getByRole('tab')
export const cardsPanel = (page: Page) => page.getByTestId('cards-panel')
export const deckButton = (page: Page) => page.getByTestId('cards-add-deck')
export const cardsMessage = (page: Page) => page.getByTestId('cards-message')

/** The test id of the thumbnail of a card: its deck and its number (three digits) or `cover`. */
export function thumbId(deck: string, file: string): string {
	const number = file.slice(0, 3)
	return `card-${deck}-${number === '000' ? 'cover' : number}`
}

/** The thumbnail of a card of a deck, by its file name. */
export const thumb = (page: Page, deck: string, file: string) =>
	page.getByTestId(thumbId(deck, file))

/** The file of the card of a deck by its number (1 for 001), as the catalog names it. */
export function fileOf(deck: string, number: number | null): string {
	const found = DECKS.find((d) => d.id === deck)?.cards.find((c) => c.number === number)
	if (!found) throw new Error(`no card ${number} in ${deck}`)
	return found.file
}

/** Presses the Cards button, as the user would, and waits for the dialog. */
export async function openCards(page: Page): Promise<void> {
	await cardsButton(page).click()
	await cardsDialog(page).waitFor({ state: 'visible' })
}

/** Closes the dialog with its close button. */
export async function closeCards(page: Page): Promise<void> {
	await cardsClose(page).click()
	await cardsDialog(page).waitFor({ state: 'hidden' })
}

/** Presses the tab of a deck. */
export async function openDeck(page: Page, deck: string): Promise<void> {
	await cardsTab(page, deck).click()
}

/** The number of cards on the board when `n` more are expected, waiting for the board to settle. */
export async function waitForCards(page: Page, n: number): Promise<void> {
	await page.waitForFunction(
		(wanted) =>
			window.__e2e?.readDocument().shapes.filter((s) => s.kind === 'card').length === wanted,
		n,
	)
}

/** Presses the thumbnail of a card (the dialog is open on its deck) and waits for it to land. */
export async function pressCard(page: Page, deck: string, number: number | null): Promise<void> {
	const before = (await cards(page)).length
	await thumb(page, deck, fileOf(deck, number)).click()
	await waitForCards(page, before + 1)
}

/** Presses "Add the whole deck" and waits for `count` more cards. */
export async function pressDeck(page: Page, count: number): Promise<void> {
	const before = (await cards(page)).length
	await deckButton(page).click()
	await waitForCards(page, before + count)
}

/** The cards of the document, in paint order. */
export async function cards(page: Page): Promise<Shape[]> {
	return (await readShapes(page)).filter((s) => s.kind === 'card')
}

/** The picture of a card on the board, its banner and the text of its banner. */
export const cardPicture = (page: Page, id: string) =>
	page.locator(`[data-shape-id="${id}"] [data-part="picture"]`)
export const cardBanner = (page: Page, id: string) =>
	page.locator(`[data-shape-id="${id}"] [data-part="card-banner"]`)
export const cardBannerText = (page: Page, id: string) =>
	page.locator(`[data-shape-id="${id}"] [data-part="card-banner-text"]`)

/** The English and French banner texts the spec writes. */
export const BANNER_EN = 'Official unFIX card · © M3K · CC BY-NC-SA'
export const BANNER_FR = 'Carte officielle unFIX · © M3K · CC BY-NC-SA'

/** The names of the PNG files under `assets/cards/<language>/<deck>/`, sorted. */
export function filesOnDisk(language: 'en' | 'fr', deck: string): string[] {
	return readdirSync(`${CARDS_DIR}${language}/${deck}`).sort()
}
