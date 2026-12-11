import { expect, type Locator, type Page, test } from '@playwright/test'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signInWith,
	startFake,
	startSignedIn,
} from './helpers/auth'
import { onDocuments } from './helpers/documents'
import { linkAddress, makeLink, nameField, OWNER, openLink, ownerOn } from './helpers/links'
import { ADA, openShare, signedInOn } from './helpers/owners'
import { uniqueBoard } from './helpers/participants'

/**
 * The design tokens of the screens outside the board (change `design-tokens`, spec
 * `screen-theme`): the fake provider and a signed-in server of their own; a theme is a style tag
 * that gives the tokens other values on the root element, read back through `getComputedStyle`.
 */
let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [OWNER])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** Gives the tokens `tokens` (name without `--ttufx-`, value) on the root element of `page`. */
async function theme(page: Page, tokens: Record<string, string>): Promise<void> {
	const declarations = Object.entries(tokens)
		.map(([name, value]) => `--ttufx-${name}: ${value};`)
		.join(' ')
	await page.addStyleTag({ content: `:root { ${declarations} }` })
}

/** The computed value of the CSS property `property` of `locator`. */
function computed(locator: Locator, property: string): Promise<string> {
	return locator.evaluate(
		(element, name) => getComputedStyle(element).getPropertyValue(name),
		property,
	)
}

/** A visitor without a session on the sign-in screen of a new board. */
async function onSignIn(page: Page): Promise<Locator> {
	await page.goto(boardPage(server, uniqueBoard('theme sign-in')))
	await expect(signInWith(page, 'Google')).toBeVisible()
	return page.locator('.account-screen-card')
}

/** A guest on the name screen of a guest link of a new board of the owner. */
async function onNameScreen(browser: import('@playwright/test').Browser): Promise<Page> {
	const board = uniqueBoard('theme name')
	const owner = await ownerOn(browser, server, board)
	const token = await makeLink(owner.page, board, 'guest')
	await owner.page.context().close()
	const { page } = await openLink(browser, linkAddress(server, board, 'guest', token))
	await expect(nameField(page)).toBeVisible()
	return page
}

/** The Join button of the name screen (English). */
function joinButton(page: Page): Locator {
	return page.getByRole('button', { name: 'Join', exact: true })
}

test.describe('Design tokens style the online screens', () => {
	test('A token restyles the sign-in screen', async ({ page }) => {
		const card = await onSignIn(page)
		await theme(page, { 'color-surface': '#102030', 'color-text': '#f0f0f0' })
		await expect.poll(() => computed(card, 'background-color')).toBe('rgb(16, 32, 48)')
		expect(await computed(card.getByRole('heading').first(), 'color')).toBe('rgb(240, 240, 240)')
	})

	test('A token restyles the documents page', async ({ browser }) => {
		const page = await onDocuments(browser, server, ADA)
		const banner = page.getByRole('note').locator('..')
		await theme(page, { 'color-notice': '#203040' })
		await expect.poll(() => computed(banner, 'background-color')).toBe('rgb(32, 48, 64)')
		await page.context().close()
	})

	test('A token restyles the Share dialog', async ({ browser }) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('theme share'), ADA)
		await openShare(page)
		await theme(page, { 'color-surface': '#102030' })
		await expect
			.poll(() => computed(page.getByRole('dialog', { name: 'Share' }), 'background-color'))
			.toBe('rgb(16, 32, 48)')
		await page.context().close()
	})

	test('A token restyles the account menu', async ({ browser }) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('theme menu'), ADA)
		await page
			.getByRole('list', { name: 'Participants' })
			.getByRole('listitem', { name: 'Ada (you)' })
			.getByRole('button', { name: 'Account: Ada' })
			.click()
		await expect(page.getByRole('textbox', { name: 'Display name' })).toBeVisible()
		const panel = page.locator('.account-menu-panel')
		await theme(page, { 'color-border': '#ff0000' })
		await expect.poll(() => computed(panel, 'border-top-color')).toBe('rgb(255, 0, 0)')
		await page.context().close()
	})

	test('A theme font reaches the screens', async ({ browser }) => {
		const page = await onNameScreen(browser)
		await theme(page, { 'font-body': 'monospace' })
		await expect.poll(() => computed(nameField(page), 'font-family')).toBe('monospace')
		expect(await computed(joinButton(page), 'font-family')).toBe('monospace')
		await page.context().close()
	})
})

test.describe('The default theme keeps the current look', () => {
	test('The sign-in card keeps its colours', async ({ page }) => {
		const card = await onSignIn(page)
		expect(await computed(page.locator('.account-screen'), 'background-color')).toBe(
			'rgb(244, 244, 244)',
		)
		expect(await computed(card, 'background-color')).toBe('rgb(255, 255, 255)')
		expect(await computed(card, 'border-top-color')).toBe('rgb(208, 208, 208)')
		expect(await computed(card, 'border-top-left-radius')).toBe('8px')
		expect(await computed(card, 'color')).toBe('rgb(26, 26, 26)')
		expect(await computed(card, 'font-family')).toBe('system-ui, sans-serif')
	})

	test('The documents banner keeps its colours', async ({ browser }) => {
		const page = await onDocuments(browser, server, ADA)
		const banner = page.getByRole('note').locator('..')
		expect(await computed(banner, 'background-color')).toBe('rgb(255, 244, 206)')
		expect(await computed(banner, 'color')).toBe('rgb(61, 47, 0)')
		expect(await computed(banner, 'border-bottom-color')).toBe('rgb(230, 212, 138)')
		await page.context().close()
	})
})

test.describe('Text colours of the default theme meet WCAG AA', () => {
	test('A disabled button reads at AA', async ({ browser }) => {
		const page = await onNameScreen(browser)
		await nameField(page).fill('')
		await expect(joinButton(page)).toBeDisabled()
		expect(await computed(joinButton(page), 'color')).toBe('rgb(118, 118, 118)')
		expect(await computed(joinButton(page), 'background-color')).toBe('rgb(255, 255, 255)')
		await page.context().close()
	})
})

test.describe('Control boundaries of the default theme meet WCAG 1.4.11', () => {
	test('The name field border reads at 3 to 1', async ({ browser }) => {
		const page = await onNameScreen(browser)
		expect(await computed(nameField(page), 'border-top-color')).toBe('rgb(138, 138, 138)')
		expect(await computed(nameField(page), 'background-color')).toBe('rgb(255, 255, 255)')
		await page.context().close()
	})
})

/** The background, colour and font family of `locator`. */
async function look(locator: Locator): Promise<string[]> {
	return Promise.all(
		['background-color', 'color', 'font-family'].map((name) => computed(locator, name)),
	)
}

/** A theme that changes the surface, the text and the body font. */
const DARK_MONOSPACE = {
	'color-surface': '#102030',
	'color-text': '#f0f0f0',
	'font-body': 'monospace',
}

test.describe('The board keeps its look under a theme', () => {
	test('A theme leaves the top bar unchanged', async ({ browser }) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('theme top bar'), ADA)
		const group = page.getByTestId('file-group')
		const palette = page.getByTestId('palette')
		const parts = [group, group.getByTestId('help-button'), palette]
		await expect(palette).toBeVisible()
		const before = await Promise.all(parts.map(look))
		await theme(page, DARK_MONOSPACE)
		expect(await Promise.all(parts.map(look))).toEqual(before)
		await page.context().close()
	})

	test('A theme leaves the Help dialog unchanged', async ({ browser }) => {
		const { page } = await signedInOn(browser, server, uniqueBoard('theme help'), ADA)
		await page.getByTestId('file-group').getByTestId('help-button').click()
		const dialog = page.getByTestId('help-dialog')
		await expect(dialog).toBeVisible()
		await theme(page, DARK_MONOSPACE)
		expect(await computed(dialog, 'background-color')).toBe('rgb(255, 255, 255)')
		expect(await computed(dialog, 'color')).toBe('rgb(31, 31, 31)')
		await page.context().close()
	})
})
