import {
	type Browser,
	type BrowserContextOptions,
	expect,
	type Locator,
	type Page,
	test,
} from '@playwright/test'
import {
	boardPage,
	confirmAtProvider,
	type Fake,
	type SignedInServer,
	signIn,
	signInWith,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { joinAs, linkAddress, makeLink, openLink } from './helpers/links'
import { uniqueBoard } from './helpers/participants'
import { PHONE } from './helpers/touch'

/**
 * The top bar of an online board (change `online-top-bar`): the fake provider and a signed-in
 * server of their own for each worker, the owner "Ada" signed in with her display name, the guest
 * "Bob" by link in a fresh browser.
 */
let fake: Fake
let server: SignedInServer

const ADA = { email: 'ada@example.test', name: 'Ada' }

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA.email])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** Ada signed in on `board` in a browser of her own, its window `viewport`, on `device`. */
async function adaOn(
	browser: Browser,
	board: string,
	viewport = { width: 1280, height: 720 },
	device: BrowserContextOptions = {},
): Promise<Page> {
	const context = await browser.newContext({ ...device, locale: 'en-US', viewport })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	await signIn(page, 'Google', ADA.email, { name: ADA.name })
	await expect.poll(() => roles).toEqual(['owner'])
	return page
}

/** Bob, a guest who joins `board` by its guest link `token`. */
async function bobOn(browser: Browser, board: string, token: string): Promise<Page> {
	const { page, roles } = await openLink(browser, linkAddress(server, board, 'guest', token))
	await joinAs(page, 'Bob')
	await expect.poll(() => roles).toEqual(['guest'])
	return page
}

/** Waits until `page` lists `count` participants. */
async function listed(page: Page, count: number): Promise<void> {
	await expect(page.getByRole('list', { name: 'Participants' }).getByRole('listitem')).toHaveCount(
		count,
		{ timeout: 10_000 },
	)
}

/** Ada on a new board and Bob, a guest of it, both listed. */
async function adaAndBob(
	browser: Browser,
	title: string,
	viewport?: { width: number; height: number },
) {
	const board = uniqueBoard(title)
	const ada = await adaOn(browser, board, viewport)
	const token = await makeLink(ada, board, 'guest')
	const bob = await bobOn(browser, board, token)
	await listed(ada, 2)
	await listed(bob, 2)
	return { board, ada, bob }
}

const displayGroup = (page: Page) => page.getByTestId('display-group')
const fileGroup = (page: Page) => page.getByTestId('file-group')

/** The accessible names of the buttons of `group`, from left to right. */
async function buttonNames(group: Locator): Promise<string[]> {
	const buttons = group.getByRole('button')
	const named = await buttons.evaluateAll((nodes) =>
		nodes.map((n) => ({
			name: n.getAttribute('aria-label') ?? '',
			x: n.getBoundingClientRect().x,
		})),
	)
	return named.sort((a, b) => a.x - b.x).map((b) => b.name)
}

test.describe('The toolbar shows icons, not text', () => {
	test('The Lead the workshop button is an icon', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'lead is an icon')
		const lead = displayGroup(ada).getByRole('button', { name: 'Lead the workshop' })
		await expect(lead).toHaveCount(1)
		await expect(lead).toHaveText('')
		const icon = await lead.locator('svg').getAttribute('data-icon')
		expect(icon).not.toBeNull()
		expect(icon).not.toBe('ui-role-lead')
		await expect(lead).toHaveAttribute('aria-pressed', 'false')
		await lead.hover()
		await expect(ada.getByRole('tooltip')).toHaveText('Lead the workshop')
		await ada.context().close()
		await bob.context().close()
	})
})

test.describe('The top bar is split into a File group and a Display group', () => {
	test('The Display group of an online owner holds Share and Lead after Presentation', async ({
		browser,
	}) => {
		const { ada, bob } = await adaAndBob(browser, 'owner display group')
		expect(await buttonNames(displayGroup(ada))).toEqual([
			'Agent skill',
			'Presentation',
			'Share',
			'Lead the workshop',
			'Behavior settings',
		])
		expect(await buttonNames(fileGroup(ada))).toEqual([
			'New',
			'Open',
			'Save',
			'Save As',
			'Properties',
			'Export',
			'Templates',
			'Help',
		])
		await ada.context().close()
		await bob.context().close()
	})

	test('The File group of a signed-in owner holds Templates before Help', async ({ browser }) => {
		for (const [locale, name, help] of [
			['en-US', 'Templates', 'Help'],
			['fr-FR', 'Modèles', 'Aide'],
		] as const) {
			const context = await browser.newContext({ locale, viewport: { width: 1280, height: 720 } })
			const page = await context.newPage()
			const roles = welcomeRoles(page)
			await page.goto(boardPage(server, uniqueBoard(`templates before help ${locale}`)))
			const link = locale.startsWith('fr')
				? page.getByRole('link', { name: 'Se connecter avec Google' })
				: signInWith(page, 'Google')
			await link.click()
			await confirmAtProvider(page, ADA.email, { name: ADA.name })
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await expect.poll(() => roles).toEqual(['owner'])
			await expect(fileGroup(page).getByRole('button', { name, exact: true })).toHaveCount(1)
			const names = await buttonNames(fileGroup(page))
			expect(names[names.indexOf(help) - 1]).toBe(name)
			const templates = fileGroup(page).getByRole('button', { name, exact: true })
			await expect(templates).toHaveText('')
			await templates.hover()
			await expect(page.getByRole('tooltip')).toHaveText(name)
			const exportName = names[names.indexOf(name) - 1] ?? ''
			await fileGroup(page).getByRole('button', { name: exportName, exact: true }).focus()
			const reached: string[] = []
			for (let i = 0; i < 2; i++) {
				await page.keyboard.press('Tab')
				reached.push(
					await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? ''),
				)
			}
			expect(reached).toEqual([name, help])
			await context.close()
		}
	})
})

test.describe('The top bar is split into a File group and a Display group', () => {
	test("A guest's Display group holds neither Share nor Lead", async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'guest display group')
		// The Presentation and settings buttons are document settings, which a guest does not have
		// (spec `sharing`, design D9).
		expect(await buttonNames(displayGroup(ada))).toContain('Share')
		expect(await buttonNames(displayGroup(bob))).toEqual(['Agent skill'])
		await expect(bob.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0)
		await expect(bob.getByRole('button', { name: 'Lead the workshop' })).toHaveCount(0)
		await ada.context().close()
		await bob.context().close()
	})

	test('The keyboard path of an online owner crosses Share and Lead', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'owner keyboard path')
		await displayGroup(ada).getByRole('button', { name: 'Presentation' }).focus()
		const reached: string[] = []
		for (let i = 0; i < 3; i++) {
			await ada.keyboard.press('Tab')
			reached.push(
				await ada.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? 'nothing'),
			)
		}
		expect(reached).toEqual(['Share', 'Lead the workshop', 'Behavior settings'])
		await ada.context().close()
		await bob.context().close()
	})
})

test.describe('The top bar is split into a File group and a Display group', () => {
	test('The Display group sits next to the avatars at the right edge', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'group by the avatars', {
			width: 1280,
			height: 800,
		})
		for (const page of [ada, bob]) {
			const group = await displayGroup(page).boundingBox()
			const list = await page.getByTestId('presence-list').boundingBox()
			if (!group || !list) throw new Error('the Display group or the list is not shown')
			expect(Math.round(list.x + list.width)).toBe(1280 - 12)
			const gap = list.x - (group.x + group.width)
			expect(gap).toBeGreaterThanOrEqual(0)
			expect(gap).toBeLessThanOrEqual(8)
			// The same row: the middle of the list lies within the height of the group.
			const middle = list.y + list.height / 2
			expect(middle).toBeGreaterThan(group.y)
			expect(middle).toBeLessThan(group.y + group.height)
			// No control between them.
			const between = await page.evaluate(
				([left, right, top, bottom]) =>
					[...document.querySelectorAll('button, [role="status"], a, input')].filter((n) => {
						const r = n.getBoundingClientRect()
						const x = r.x + r.width / 2
						const y = r.y + r.height / 2
						return r.width > 0 && x > left && x < right && y > top && y < bottom
					}).length,
				[group.x + group.width, list.x, group.y, group.y + group.height] as const,
			)
			expect(between).toBe(0)
		}
		await ada.context().close()
		await bob.context().close()
	})
})

test.describe('The Share button opens the Share dialog', () => {
	test('The Share button sits in the Display group after Presentation', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'share in display group')
		const names = await buttonNames(displayGroup(ada))
		expect(names[names.indexOf('Presentation') + 1]).toBe('Share')
		const share = displayGroup(ada).getByRole('button', { name: 'Share', exact: true })
		await expect(share).toHaveText('')
		await expect(fileGroup(ada).getByRole('button', { name: 'Share', exact: true })).toHaveCount(0)
		await ada.context().close()
		await bob.context().close()
	})
})

/** Ada signed in on a new board on a phone (a coarse pointer, a window of 390 by 844). */
async function adaOnPhone(browser: Browser, title: string): Promise<Page> {
	const page = await adaOn(browser, uniqueBoard(title), { width: 390, height: 844 }, PHONE)
	await listed(page, 1)
	return page
}

const phoneBar = (page: Page) => page.getByTestId('phone-bar')

test.describe('A phone keeps the Lead button and the account menu', () => {
	test('A phone owner opens the account menu from its avatar', async ({ browser }) => {
		const ada = await adaOnPhone(browser, 'phone account menu')
		const avatar = ada
			.getByRole('list', { name: 'Participants' })
			.getByRole('listitem', { name: 'Ada (you)' })
		await expect(avatar).toHaveText('AD')
		await avatar.tap()
		await expect(ada.getByRole('textbox', { name: 'Display name' })).toBeVisible()
		await expect(ada.getByRole('button', { name: 'Sign out' })).toBeVisible()
		await expect(phoneBar(ada).getByRole('button', { name: 'Account: Ada' })).toHaveCount(1)
		await expect(avatar.getByRole('button', { name: 'Account: Ada' })).toHaveCount(1)
		const width = await ada.evaluate(() => document.documentElement.scrollWidth)
		expect(width).toBeLessThanOrEqual(390)
		await ada.context().close()
	})

	test('A phone owner sees the Lead button as an icon', async ({ browser }) => {
		const ada = await adaOnPhone(browser, 'phone lead icon')
		const lead = phoneBar(ada).getByRole('button', { name: 'Lead the workshop' })
		await expect(lead).toHaveCount(1)
		await expect(lead).toHaveText('')
		await expect(lead.locator('svg')).toHaveCount(1)
		const list = await ada.getByTestId('presence-list').boundingBox()
		const button = await lead.boundingBox()
		if (!list || !button) throw new Error('the Lead button or the list is not shown')
		expect(button.x + button.width).toBeLessThanOrEqual(list.x)
		await expect(ada.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0)
		await ada.context().close()
	})
})

/** The computed font family of every element `locator` matches. */
function families(locator: Locator): Promise<string[]> {
	return locator.evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).fontFamily))
}

test.describe('The page has a base font', () => {
	test('No control of the top bar is written in a serif font', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'no serif')
		await displayGroup(ada).getByRole('button', { name: 'Lead the workshop' }).click()
		const status = bob.getByRole('status').filter({ hasText: /^Following / })
		await expect(status).toHaveText('Following Ada')
		await ada
			.getByRole('listitem', { name: 'Ada (you)' })
			.getByRole('button', { name: 'Account: Ada' })
			.click()
		const field = ada.getByRole('textbox', { name: 'Display name' })
		await expect(field).toBeVisible()
		const menu = ada.locator(
			`[id="${await ada.getByRole('button', { name: 'Account: Ada' }).getAttribute('aria-controls')}"]`,
		)
		const found = [
			...(await families(ada.locator('html'))),
			...(await families(ada.getByTestId('toolbar').getByRole('button'))),
			...(await families(menu)),
			...(await families(menu.locator('*'))),
			...(await families(status)),
			...(await families(bob.getByTestId('toolbar').getByRole('button'))),
		]
		expect(found.length).toBeGreaterThan(15)
		const serif = found.filter((family) => !family.startsWith('system-ui'))
		expect(serif).toEqual([])
		await ada.context().close()
		await bob.context().close()
	})
})
