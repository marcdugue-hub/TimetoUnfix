import { cards, cardsDialog, cardsTab, openCards, pressCard, watchClipboard } from '../e2e/helpers'
import { chooseMenuItem, chooseMenuLanguage } from './helpers/menu'
import { expect, test } from './helpers/session'

test.describe('The menu commands reach the board while the cards dialog is open', () => {
	test('Desktop: Undo from the Edit menu works while the cards dialog is open', async ({
		start,
	}) => {
		const s = await start()
		await openCards(s.page)
		await pressCard(s.page, 'crew-types', 1)
		expect(await cards(s.page)).toHaveLength(1)
		await chooseMenuItem(s.app, 'undo')
		await expect.poll(async () => (await cards(s.page)).length).toBe(0)
		await expect(cardsDialog(s.page)).toBeVisible()
		await chooseMenuItem(s.app, 'redo')
		await expect.poll(async () => (await cards(s.page)).length).toBe(1)
	})

	test('Desktop: Copy and Paste from the Edit menu work while the cards dialog is open', async ({
		start,
	}) => {
		const s = await start()
		await watchClipboard(s.page)
		await openCards(s.page)
		await pressCard(s.page, 'crew-types', 1)
		await chooseMenuItem(s.app, 'copy')
		await expect.poll(() => s.page.evaluate(() => window.__clip?.events)).toContain('copy:canceled')
		await chooseMenuItem(s.app, 'paste')
		await expect.poll(async () => (await cards(s.page)).length).toBe(2)
		await expect(cardsDialog(s.page)).toBeVisible()
	})

	test('Desktop: the language menu reaches the open cards dialog', async ({ start }) => {
		const s = await start()
		await openCards(s.page)
		await expect(cardsTab(s.page, 'crew-types')).toHaveText('Crew Types')
		await chooseMenuLanguage(s.app, 'fr')
		await expect(cardsDialog(s.page)).toBeVisible()
		await expect(cardsTab(s.page, 'crew-types')).toHaveText("Types d'équipes")
	})

	test('Desktop: Help from the menu replaces the cards dialog', async ({ start }) => {
		const s = await start()
		await openCards(s.page)
		await chooseMenuItem(s.app, 'help')
		await expect(s.page.getByTestId('help-dialog')).toBeVisible()
		await expect(cardsDialog(s.page)).toBeHidden()
	})
})
