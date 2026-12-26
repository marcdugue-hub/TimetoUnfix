import { resolve } from 'node:path'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { boardPage, type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { onDocuments } from './helpers/documents'
import { linkAddress, makeLink, nameField, OWNER, openLink, ownerOn } from './helpers/links'
import { uniqueBoard } from './helpers/participants'

/**
 * The privacy page (change `account-deletion-privacy`, spec `privacy`): the fake provider and a
 * server of their own for each worker, the page served by it, no address trusted; every visitor
 * in a fresh browser.
 */
let fake: Fake
/** A server stating its contact and its country. */
let server: SignedInServer
/** A server whose configuration leaves out the privacy fields. */
let bare: SignedInServer
/** A server in Germany stating no contact. */
let german: SignedInServer
/** A server stating how long its host keeps the log lines (change `privacy-reauth-retention`). */
let retained: SignedInServer
/** A server wearing the example theme of `deploy/theme/` (change `privacy-cards`). */
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(
		fake,
		[OWNER],
		['privacy_contact = "privacy@example.test"', 'privacy_country = "CA"'],
	)
	bare = await startSignedIn(fake, [OWNER])
	german = await startSignedIn(fake, [OWNER], ['privacy_country = "DE"'])
	retained = await startSignedIn(fake, [OWNER], ['log_retention_days = 14'])
	themed = await startSignedIn(
		fake,
		[OWNER],
		[`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`],
	)
})

test.afterAll(async () => {
	await server?.stop()
	await bare?.stop()
	await german?.stop()
	await retained?.stop()
	await themed?.stop()
	await fake?.stop()
})

/** The address of the privacy page of `on`. */
function privacyPage(on: SignedInServer): string {
	return `${on.origin}/privacy`
}

/** The section of the privacy page titled `name`. */
function privacySection(page: Page, name: string) {
	return page.getByRole('region', { name })
}

/** The sections of the privacy page in English. */
const SECTIONS = [
	'What is stored',
	'What it is used for',
	'Where',
	'How long',
	'Backups',
	'Cookies',
	'Deleting your data',
	'Contact',
] as const

test.describe('The privacy page tells what the server keeps', () => {
	test('The privacy page tells what is stored', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		await page.goto(privacyPage(server))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		for (const name of SECTIONS) {
			await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
			await expect(privacySection(page, name)).toBeVisible()
		}
		await expect(privacySection(page, 'What is stored')).toContainText('salted hash')
		await expect(privacySection(page, 'What is stored')).toContainText(
			'last signed in at the provider',
		)
		await expect(privacySection(page, 'Where')).toContainText('Canada')
		await expect(privacySection(page, 'How long')).toContainText('30 days')
		await expect(privacySection(page, 'How long')).toContainText('7 days')
		await expect(privacySection(page, 'Backups')).toContainText('no backup')
		await expect(privacySection(page, 'Deleting your data')).toContainText('Delete my account')
		await expect(privacySection(page, 'Contact')).toContainText('privacy@example.test')
		await expect(page.getByTestId('board')).toHaveCount(0)
		await context.close()
	})

	test('The privacy page tells how long each kind of data is kept', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(retained), 'en-US')
		const items = privacySection(page, 'How long').getByRole('listitem')
		const item = (text: string) => items.filter({ hasText: text })
		await expect(item('An account')).toContainText('until its owner deletes it')
		await expect(item('A session')).toContainText('30 days')
		await expect(item('A board')).toContainText('until it is deleted')
		await expect(item('A board')).toContainText('30 days')
		await expect(item('A version')).toContainText('7 days')
		await expect(item('An image')).toContainText('until no board nor version names it')
		await expect(item('An image')).toContainText('1 day')
		await expect(item('A guest or reader link')).toContainText(
			'until it is revoked or its board is removed',
		)
		await expect(item('log lines')).toContainText('14 days')
		// The MODIFIED requirement adds the item of a personal template (`personal-page-templates`)
		// and of a folder (`board-folders`).
		await expect(items).toHaveCount(9)
		await page.context().close()
	})

	test('The privacy page names the personal templates', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(server), 'en-US')
		await expect(privacySection(page, 'What is stored')).toContainText('personal templates')
		await expect(
			privacySection(page, 'How long')
				.getByRole('listitem')
				.filter({ hasText: 'personal template' }),
		).toContainText('until its owner deletes it or its account')
		await expect(privacySection(page, 'Deleting your data')).toContainText(
			'deletes a personal template with Delete in its More menu',
		)
		await page.context().close()
	})

	test('The privacy page names the folders', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(server), 'en-US')
		await expect(privacySection(page, 'What is stored')).toContainText('folders')
		await expect(privacySection(page, 'What is stored')).toContainText('given name')
		await expect(
			privacySection(page, 'How long').getByRole('listitem').filter({ hasText: 'folder' }),
		).toContainText('until its owner deletes it or its account')
		await expect(privacySection(page, 'Deleting your data')).toContainText(
			'a folder with Delete in the More menu of the folder',
		)
		await page.context().close()
	})

	test('A server that states no log retention leaves it to the host', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(bare), 'en-US')
		await expect(
			privacySection(page, 'How long').getByRole('listitem').filter({ hasText: 'log lines' }),
		).toContainText('The host of this server decides how long it keeps them.')
		await page.context().close()
	})

	test('The privacy page tells what the data is used for', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(server), 'en-US')
		const used = privacySection(page, 'What it is used for')
		await expect(used).toContainText(
			'The data is used only to run the application: signing in, storing and sharing boards, and live collaboration.',
		)
		await expect(used).toContainText(
			'No commercial use, no advertising, no sale or transfer to third parties, no tracking or analytics.',
		)
		const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
		expect(headings.indexOf('What it is used for')).toBe(headings.indexOf('What is stored') + 1)
		await page.context().close()
	})

	test('A page without a contact says so', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		await page.goto(privacyPage(bare))
		await expect(privacySection(page, 'Contact')).toContainText('This server states no contact.')
		await expect(privacySection(page, 'Where')).toContainText('this server states no country')
		await context.close()
	})
	test('The privacy page sets no cookie', async ({ browser }) => {
		const board = uniqueBoard('privacy no cookie')
		const owner = await ownerOn(browser, server, board)
		const token = await makeLink(owner.page, board, 'guest')
		const { page } = await openLink(browser, privacyPage(server))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		await page.goto(linkAddress(server, board, 'guest', token))
		await expect(nameField(page)).toBeVisible()
		expect(await page.context().cookies()).toEqual([])
		await page.context().close()
		await owner.page.context().close()
	})
})

/** Presses the link "Privacy" of `page`: the new tab it opens, once it shows the privacy page. */
async function openPrivacyLink(page: Page, name = 'Privacy'): Promise<Page> {
	const opened = page.context().waitForEvent('page')
	await page.getByRole('link', { name, exact: true }).click()
	const tab = await opened
	await expect(tab.getByRole('heading', { level: 1, name })).toBeVisible()
	expect(new URL(tab.url()).pathname).toBe('/privacy')
	return tab
}

test.describe('The privacy page is reachable from the sign-in, documents and guest screens', () => {
	test('The sign-in screen links to the privacy page', async ({ browser }) => {
		const { page } = await openLink(browser, boardPage(server, 'a'))
		await expect(page.getByTestId('sign-in-screen')).toBeVisible()
		await openPrivacyLink(page)
		await expect(page.getByTestId('sign-in-screen')).toBeVisible()
		await page.context().close()
	})

	test('The documents page links to the privacy page', async ({ browser }) => {
		const page = await onDocuments(browser, server, { email: OWNER, name: 'Ada' })
		await openPrivacyLink(page)
		await expect(page.getByTestId('documents-list')).toBeVisible()
		await page.context().close()
	})

	test('The guest name screen links to the privacy page', async ({ browser }) => {
		const board = uniqueBoard('privacy guest link')
		const owner = await ownerOn(browser, server, board)
		const token = await makeLink(owner.page, board, 'guest')
		const { page } = await openLink(browser, linkAddress(server, board, 'guest', token))
		await expect(nameField(page)).toBeVisible()
		await openPrivacyLink(page)
		await expect(nameField(page)).toBeVisible()
		await page.context().close()
		await owner.page.context().close()
	})
	test('A local document has no privacy link', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(page.getByRole('link', { name: 'Privacy' })).toHaveCount(0)
	})
})

test.describe('The privacy page is written in both languages', () => {
	test('The privacy page is written in English', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(german), 'en-US')
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		for (const name of SECTIONS) await expect(privacySection(page, name)).toBeVisible()
		await expect(privacySection(page, 'Where')).toContainText('Germany')
		await expect(privacySection(page, 'How long')).toContainText('30 days')
		await expect(privacySection(page, 'How long')).toContainText('7 days')
		await page.context().close()
	})

	test('The privacy page is written in French', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(german), 'fr-FR')
		await expect(page.getByRole('heading', { level: 1, name: 'Confidentialité' })).toBeVisible()
		for (const name of [
			'Ce qui est conservé',
			'À quoi elles servent',
			'Où',
			'Combien de temps',
			'Sauvegardes',
			'Cookies',
			'Supprimer vos données',
			'Contact',
		]) {
			await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
			await expect(privacySection(page, name)).toBeVisible()
		}
		await expect(privacySection(page, 'Où')).toContainText('Allemagne')
		await expect(privacySection(page, 'Combien de temps')).toContainText('30 jours')
		await expect(privacySection(page, 'Combien de temps')).toContainText('7 jours')
		await expect(privacySection(page, 'Contact')).toContainText(
			"Ce serveur n'indique aucun contact.",
		)
		await expect(privacySection(page, 'Combien de temps')).toContainText(
			"L'hébergeur de ce serveur décide combien de temps il les garde.",
		)
		await page.context().close()
	})

	test('The purpose of the data is written in French', async ({ browser }) => {
		const { page } = await openLink(browser, privacyPage(german), 'fr-FR')
		const used = privacySection(page, 'À quoi elles servent')
		await expect(used).toContainText(
			"Les données servent uniquement à faire fonctionner l'application : la connexion, la conservation et le partage des tableaux, et la collaboration en direct.",
		)
		await expect(used).toContainText(
			"Aucun usage commercial, aucune publicité, aucune vente ni transmission à des tiers, aucun pistage ni mesure d'audience.",
		)
		await page.context().close()
	})

	test('The privacy link follows the language', async ({ browser }) => {
		const { page } = await openLink(browser, boardPage(server, 'a'), 'fr-FR')
		await expect(page.getByTestId('sign-in-screen')).toBeVisible()
		await expect(page.getByRole('link', { name: 'Confidentialité', exact: true })).toBeVisible()
		await page.context().close()
	})
})

/** The computed value of the CSS property `property` of `locator`. */
function computed(locator: Locator, property: string): Promise<string> {
	return locator.evaluate(
		(element, name) => getComputedStyle(element).getPropertyValue(name),
		property,
	)
}

/** The labels of the sections of the privacy page, in document order. */
function sectionOrder(page: Page): Promise<string[]> {
	return page
		.locator('section[aria-label]')
		.evaluateAll((sections) => sections.map((s) => s.getAttribute('aria-label') ?? ''))
}

/** The WCAG 2.1 contrast ratio of two opaque `rgb()` colours. */
function contrast(a: string, b: string): number {
	const luminance = (colour: string): number => {
		const channels = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
		const [r = 0, g = 0, bl = 0] = channels.map((c) => {
			const v = c / 255
			return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
		})
		return 0.2126 * r + 0.7152 * g + 0.0722 * bl
	}
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
	return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05)
}

test.describe('The privacy page shows its sections as cards', () => {
	test('The privacy sections are cards on the page background', async ({ browser }) => {
		const context = await browser.newContext({
			locale: 'en-US',
			viewport: { width: 1280, height: 800 },
		})
		const page = await context.newPage()
		await page.goto(privacyPage(server))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		expect(await computed(page.getByTestId('privacy-page'), 'background-color')).toBe(
			'rgb(244, 244, 244)',
		)
		expect(await sectionOrder(page)).toEqual([...SECTIONS])
		for (const name of SECTIONS) {
			const card = privacySection(page, name)
			expect(await computed(card, 'background-color'), name).toBe('rgb(255, 255, 255)')
			expect(await computed(card, 'border-top-width'), name).toBe('1px')
			expect(await computed(card, 'border-top-style'), name).toBe('solid')
			expect(await computed(card, 'border-top-color'), name).toBe('rgb(208, 208, 208)')
			expect(await computed(card, 'border-top-left-radius'), name).toBe('8px')
		}
		const title = page.getByRole('heading', { level: 1, name: 'Privacy' })
		expect(await title.evaluate((h) => h.closest('section') === null)).toBe(true)
		await context.close()
	})

	test('The privacy cards stay readable under the example theme', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		await page.goto(privacyPage(themed))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		// The example theme is served: its background token reaches the page.
		await expect
			.poll(async () => (await computed(page.locator('html'), '--ttufx-color-background')).trim())
			.toBe('#f4f6f8')
		for (const name of SECTIONS) {
			const card = privacySection(page, name)
			const background = await computed(card, 'background-color')
			expect(background, name).toBe('rgb(255, 255, 255)')
			expect(await computed(card, 'border-top-width'), name).toBe('1px')
			expect(await computed(card, 'border-top-style'), name).toBe('solid')
			expect(await computed(card, 'border-top-color'), name).toBe('rgb(208, 208, 208)')
			const texts = card.locator('h2, p, li')
			for (const text of await texts.all()) {
				const colour = await computed(text, 'color')
				expect(contrast(colour, background), `${name}: ${colour}`).toBeGreaterThanOrEqual(4.5)
			}
		}
		await context.close()
	})

	test('The privacy cards fit a phone screen', async ({ browser }) => {
		const context = await browser.newContext({
			locale: 'en-US',
			viewport: { width: 390, height: 844 },
		})
		const page = await context.newPage()
		await page.goto(privacyPage(server))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		for (const name of SECTIONS) {
			const card = privacySection(page, name)
			expect(await computed(card, 'background-color'), name).toBe('rgb(255, 255, 255)')
			const found = await card.boundingBox()
			if (found === null) throw new Error(`no box for ${name}`)
			expect(found.x, name).toBeGreaterThanOrEqual(0)
			expect(found.x + found.width, name).toBeLessThanOrEqual(390)
		}
		const scrolls = (locator: Locator) =>
			locator.evaluate((element) => element.scrollWidth <= element.clientWidth)
		expect(await scrolls(page.getByTestId('privacy-page'))).toBe(true)
		expect(await scrolls(page.locator('html'))).toBe(true)
		await context.close()
	})

	test('The first list of a privacy card sits as close to its heading as a first paragraph', async ({
		browser,
	}) => {
		const context = await browser.newContext({
			locale: 'en-US',
			viewport: { width: 1280, height: 800 },
		})
		const page = await context.newPage()
		await page.goto(privacyPage(server))
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		/** The space between the heading of the section `name` and the first block after it. */
		const gap = (name: string) =>
			privacySection(page, name).evaluate((section) => {
				const heading = section.querySelector('h2')
				const next = heading?.nextElementSibling
				if (!heading || !next) throw new Error('no heading or block')
				return next.getBoundingClientRect().top - heading.getBoundingClientRect().bottom
			})
		expect(await gap('How long')).toBe(await gap('What is stored'))
		await context.close()
	})
})
