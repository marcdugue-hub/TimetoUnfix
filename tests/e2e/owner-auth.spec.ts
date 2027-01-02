import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { make, pressEscape, redo, undo } from './helpers'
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
import { placesOf, uniqueBoard } from './helpers/participants'
import { chooseLanguage } from './helpers/properties'

/**
 * Owners sign in with Google or Microsoft (change `owner-auth`): the fake provider and a server
 * of their own for each worker, the page served by it under its policy, no address trusted.
 */
const ADA = 'ada@example.test'
const GRACE = 'grace@example.test'

/** Addresses of the whitelist that each name test signs in for the first time. */
const NAMED = [
	'named-1',
	'named-2',
	'named-3',
	'named-4',
	'named-5',
	'named-6',
	'named-7',
	'named-8',
	'named-9',
	'named-10',
	'named-11',
	'named-12',
	'named-13',
	'named-14',
	'named-15',
].map((n) => `${n}@example.test`)

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA, GRACE, ...NAMED])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** A page of a new browser (no cookie) on board `board`, with the roles of its welcomes. */
async function visitor(
	browser: import('@playwright/test').Browser,
	board: string,
	locale = 'en-US',
): Promise<{ page: Page; roles: string[] }> {
	const context = await browser.newContext({ locale })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	return { page, roles }
}

test.describe('Owners sign in with Google or Microsoft', () => {
	test('An owner without a session sees the sign-in screen', async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('sign-in screen'))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await expect(page.getByTestId('board')).toBeHidden()
		await page.context().close()
	})

	test('Signing in with Google brings the owner back to the board', async ({ browser }) => {
		const board = uniqueBoard('google sign-in')
		const { page, roles } = await visitor(browser, board)
		await signIn(page, 'Google', ADA)
		await expect(page).toHaveURL(boardPage(server, board))
		await expect(page.getByTestId('board')).toBeVisible()
		await expect.poll(() => roles).toEqual(['owner'])
		// A second owner tab, signed in by the same cookie.
		const second = await page.context().newPage()
		const secondRoles = welcomeRoles(second)
		await second.goto(boardPage(server, board))
		await second.waitForFunction(() => window.__e2e?.ready === true)
		await expect.poll(() => secondRoles).toEqual(['owner'])
		const id = await make(page, 'postIt', { x: 400, y: 300 })
		await pressEscape(page)
		await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
		await page.context().close()
	})

	test('Signing in with Microsoft brings the owner back to the board', async ({ browser }) => {
		const board = uniqueBoard('microsoft sign-in')
		const { page, roles } = await visitor(browser, board)
		await signIn(page, 'Microsoft', GRACE)
		await expect(page).toHaveURL(boardPage(server, board))
		await expect(page.getByTestId('board')).toBeVisible()
		await expect.poll(() => roles).toEqual(['owner'])
		await page.context().close()
	})
})

/** The colours and border of a provider button, as computed, with no pointer over it. */
async function providerStyle(page: Page, provider: 'Google' | 'Microsoft') {
	const link = signInWith(page, provider)
	await expect(link).toBeVisible()
	return link.evaluate((element) => {
		const style = getComputedStyle(element)
		const sides = ['top', 'right', 'bottom', 'left'].map((side) =>
			[
				style.getPropertyValue(`border-${side}-width`),
				style.getPropertyValue(`border-${side}-style`),
				style.getPropertyValue(`border-${side}-color`),
			].join(' '),
		)
		return { background: style.backgroundColor, color: style.color, borders: sides }
	})
}

/**
 * The mark `id` of the provider button of `provider`: inside the link, hidden from assistive
 * technology, the link still named by its label alone, and left of the label's text.
 */
async function expectMarkBeforeLabel(
	page: Page,
	provider: 'Google' | 'Microsoft',
	id: string,
): Promise<void> {
	const link = page.getByRole('link', { name: `Sign in with ${provider}`, exact: true })
	await expect(link).toHaveCount(1)
	const mark = link.getByTestId(`provider-mark-${id}`)
	await expect(mark).toHaveCount(1)
	await expect(mark).toHaveAttribute('aria-hidden', 'true')
	const markBox = await mark.boundingBox()
	const labelLeft = await link.evaluate((element) => {
		const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
		let node = walker.nextNode()
		while (node && (node.textContent ?? '').trim() === '') node = walker.nextNode()
		if (!node) return null
		const range = document.createRange()
		range.selectNodeContents(node)
		return range.getBoundingClientRect().left
	})
	expect(markBox).not.toBeNull()
	expect(labelLeft).not.toBeNull()
	expect((markBox?.x ?? 0) + (markBox?.width ?? 0)).toBeLessThanOrEqual(labelLeft ?? 0)
}

test.describe("The provider buttons follow the provider's guidelines", () => {
	test("The Google button follows Google's guidelines", async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('google button'))
		expect(await providerStyle(page, 'Google')).toEqual({
			background: 'rgb(255, 255, 255)',
			color: 'rgb(31, 31, 31)',
			borders: Array(4).fill('1px solid rgb(116, 119, 117)'),
		})
		await expectMarkBeforeLabel(page, 'Google', 'google')
		await page.context().close()
	})

	test("The Microsoft button follows Microsoft's guidelines", async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('microsoft button'))
		expect(await providerStyle(page, 'Microsoft')).toEqual({
			background: 'rgb(255, 255, 255)',
			color: 'rgb(94, 94, 94)',
			borders: Array(4).fill('1px solid rgb(140, 140, 140)'),
		})
		await expectMarkBeforeLabel(page, 'Microsoft', 'microsoft')
		await page.context().close()
	})

	test('A provider button focused from the keyboard shows the focus ring', async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('provider focus ring'))
		const google = signInWith(page, 'Google')
		const microsoft = signInWith(page, 'Microsoft')
		await expect(google).toBeVisible()
		const outline = (link: typeof google) =>
			link.evaluate((element) => {
				const style = getComputedStyle(element)
				return [style.outlineWidth, style.outlineStyle, style.outlineColor].join(' ')
			})
		for (let i = 0; i < 150; i++) {
			if (await google.evaluate((element) => element === document.activeElement)) break
			await page.keyboard.press('Tab')
		}
		await expect(google).toBeFocused()
		expect(await outline(google)).toBe('2px solid rgb(11, 87, 208)')
		await page.keyboard.press('Tab')
		await expect(microsoft).toBeFocused()
		expect(await outline(microsoft)).toBe('2px solid rgb(11, 87, 208)')
		await page.keyboard.press('Enter')
		await expect(page.getByRole('heading', { name: 'Fake provider' })).toBeVisible()
		await page.context().close()
	})
})

/**
 * The mark of `provider` is an image of the official file `file` of `assets/brands/`: inside the
 * mark `provider-mark-<id>`, which is hidden from assistive technology, an `img` with an empty
 * alternative whose bytes are those of the file on disk, and the mark shows `size` by `size` pixels.
 */
async function expectOfficialMark(
	page: Page,
	provider: 'Google' | 'Microsoft',
	id: string,
	file: string,
	size: number,
): Promise<void> {
	const mark = signInWith(page, provider).getByTestId(`provider-mark-${id}`)
	await expect(mark).toHaveCount(1)
	await expect(mark).toHaveAttribute('aria-hidden', 'true')
	const image = mark.locator('img')
	await expect(image).toHaveCount(1)
	await expect(image).toHaveAttribute('alt', '')
	await expect
		.poll(() =>
			image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0),
		)
		.toBe(true)
	const src = await image.evaluate((element: HTMLImageElement) => element.currentSrc)
	const response = await page.request.get(src)
	expect(response.status()).toBe(200)
	const official = readFileSync(join(process.cwd(), 'assets/brands', file))
	expect(Buffer.from(await response.body()).equals(official)).toBe(true)
	const box = await mark.boundingBox()
	expect(box).not.toBeNull()
	expect([box?.width, box?.height]).toEqual([size, size])
}

test.describe("The provider marks are the providers' official files", () => {
	test("The Google button draws Google's official file", async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('google official file'))
		await expectOfficialMark(page, 'Google', 'google', 'google-g.svg', 20)
		await page.context().close()
	})

	test("The Microsoft button draws Microsoft's official file", async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('microsoft official file'))
		await expectOfficialMark(page, 'Microsoft', 'microsoft', 'microsoft.svg', 21)
		await page.context().close()
	})
})

/** A font response of the page: its address, status and type. */
type FontResponse = { url: string; status: number; type: string }

/**
 * A visitor without a session on a new board, recording every response of the page whose type
 * starts with `font/`, with the sign-in screen shown and its fonts loaded.
 */
async function fontVisitor(
	browser: import('@playwright/test').Browser,
	board: string,
): Promise<{ page: Page; fonts: FontResponse[] }> {
	const context = await browser.newContext({ locale: 'en-US' })
	const page = await context.newPage()
	const fonts: FontResponse[] = []
	page.on('response', (response) => {
		const type = response.headers()['content-type'] ?? ''
		if (type.startsWith('font/'))
			fonts.push({ url: response.url(), status: response.status(), type })
	})
	await page.goto(boardPage(server, board))
	await expect(signInWith(page, 'Google')).toBeVisible()
	await expect(signInWith(page, 'Microsoft')).toBeVisible()
	await page.evaluate(() => document.fonts.ready.then(() => undefined))
	return { page, fonts }
}

/**
 * The label of `provider` renders in the bundled `family` of `weight`: one woff2 file whose
 * address holds `needle` answered 200 from the page's origin, a loaded face of that family and
 * weight, `document.fonts.check(check)` true, and the link's font family starting with it.
 */
async function expectBundledFont(
	page: Page,
	fonts: FontResponse[],
	provider: 'Google' | 'Microsoft',
	needle: string,
	family: string,
	weight: string,
	check: string,
): Promise<void> {
	const origin = new URL(page.url()).origin
	await expect
		.poll(() =>
			fonts
				.filter((font) => font.url.toLowerCase().includes(needle))
				.map((font) => ({
					origin: new URL(font.url).origin,
					status: font.status,
					type: font.type,
				})),
		)
		.toEqual([{ origin, status: 200, type: 'font/woff2' }])
	const faces = await page.evaluate(() =>
		[...document.fonts].map((face) => ({
			family: face.family.replace(/["']/g, ''),
			weight: face.weight,
			status: face.status,
		})),
	)
	expect(faces).toContainEqual({ family, weight, status: 'loaded' })
	expect(await page.evaluate((font) => document.fonts.check(font), check)).toBe(true)
	const fontFamily = await signInWith(page, provider).evaluate(
		(element) => getComputedStyle(element).fontFamily,
	)
	expect(fontFamily.replace(/["']/g, '').startsWith(family)).toBe(true)
}

test.describe('The provider buttons render in a bundled font', () => {
	test('The Google button renders in the bundled Roboto', async ({ browser }) => {
		const { page, fonts } = await fontVisitor(browser, uniqueBoard('bundled roboto'))
		await expectBundledFont(page, fonts, 'Google', 'roboto', 'Roboto', '500', '500 14px Roboto')
		await page.context().close()
	})

	test('The Microsoft button renders in the bundled Selawik', async ({ browser }) => {
		const { page, fonts } = await fontVisitor(browser, uniqueBoard('bundled selawik'))
		await expectBundledFont(page, fonts, 'Microsoft', 'selaw', 'Selawik', '600', '600 15px Selawik')
		await page.context().close()
	})

	test('The licence notices carry both fonts', async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('font notices'))
		const response = await page.request.get(new URL('/THIRD_PARTY_NOTICES', page.url()).href)
		expect(response.status()).toBe(200)
		const blocks = (await response.text()).split(/\n\n(?=\S[^\n]*\nhttps:\/\/)/)
		const block = (name: string) => blocks.find((text) => text.startsWith(name)) ?? ''
		expect(block('Roboto')).toContain('The Roboto Project Authors')
		expect(block('Roboto')).toContain('SIL Open Font License, Version 1.1')
		expect(block('Selawik')).toContain('Microsoft Corporation')
		expect(block('Selawik')).toContain('SIL Open Font License, Version 1.1')
		await page.context().close()
	})

	test('The sign-in screen loads no font from another origin', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		const requests: string[] = []
		page.on('request', (request) => {
			if (request.resourceType() === 'font' || /\.(woff2?|ttf|otf)(\?|#|$)/i.test(request.url()))
				requests.push(request.url())
		})
		const response = await page.goto(boardPage(server, uniqueBoard('no foreign font')))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await page.evaluate(() => document.fonts.ready.then(() => undefined))
		const origin = new URL(page.url()).origin
		expect(requests.length).toBeGreaterThan(0)
		expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([])
		expect(response?.headers()['content-security-policy'] ?? '').toContain("font-src 'self' data:")
		await context.close()
	})
})

const EVE = 'eve@example.test'

/** The refusal of an address outside the whitelist, in English. */
const REFUSED =
	'This account is not an owner of this server. Ask its administrator, or sign in with another account.'

test.describe('Only the addresses of the whitelist become owners', () => {
	test('An address outside the whitelist is refused with a clear page', async ({ browser }) => {
		const board = uniqueBoard('refused')
		const { page } = await visitor(browser, board)
		await signIn(page, 'Google', EVE)
		await expect(page.getByText(REFUSED)).toBeVisible()
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await expect(page.getByTestId('board')).toBeHidden()
		const cookies = await page.context().cookies()
		expect(cookies.filter((c) => c.name === '__Host-ttufx_session')).toEqual([])
		await page.context().close()
	})
})

test.describe('The page explains a board of another owner', () => {
	test('The board of another owner is explained', async ({ browser }) => {
		const board = uniqueBoard('another owner')
		const first = await visitor(browser, board)
		await signIn(first.page, 'Google', ADA)
		await expect.poll(() => first.roles).toEqual(['owner'])
		const { page } = await visitor(browser, board)
		let sockets = 0
		page.on('websocket', () => {
			sockets += 1
		})
		await signIn(page, 'Google', GRACE)
		await expect(page.getByText('This board belongs to another owner.')).toBeVisible()
		await expect(page.getByTestId('board')).toBeHidden()
		const opened = sockets
		await page.waitForTimeout(3_000)
		expect(sockets).toBe(opened)
		await first.page.context().close()
		await page.context().close()
	})
})

/** The account button of the top bar, named after `name`. */
function accountButton(page: Page, name: string) {
	return page.getByRole('button', { name: `Account: ${name}` })
}

/** A new browser signed in as `email` (given the provider's name `name`) on its new board. */
async function signedIn(
	browser: import('@playwright/test').Browser,
	title: string,
	email: string,
	name: string,
): Promise<{ page: Page; board: string }> {
	const board = uniqueBoard(title)
	const { page, roles } = await visitor(browser, board)
	await signIn(page, 'Google', email, { name })
	await expect.poll(() => roles).toEqual(['owner'])
	return { page, board }
}

/** Writes `name` in the name field of the account menu, opened from the button of `current`. */
async function rename(page: Page, current: string, name: string): Promise<void> {
	await accountButton(page, current).click()
	const field = page.getByRole('textbox', { name: 'Display name' })
	await field.fill(name)
	await field.press('Enter')
}

test.describe('An owner signs out', () => {
	test('Signing out shows the sign-in screen', async ({ browser }) => {
		const { page, board } = await signedIn(browser, 'sign out', NAMED[0] as string, 'Ada Lovelace')
		await accountButton(page, 'Ada Lovelace').click()
		await page.getByRole('button', { name: 'Sign out' }).click()
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(page.getByTestId('board')).toBeHidden()
		await page.goto(boardPage(server, board))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await page.context().close()
	})
})

test.describe('An owner has a display name it can change', () => {
	test('The display name comes from the provider', async ({ browser }) => {
		const { page } = await signedIn(browser, 'provider name', NAMED[1] as string, 'Ada Lovelace')
		await expect(accountButton(page, 'Ada Lovelace')).toBeVisible()
		await page.context().close()
	})

	test('The owner changes the display name', async ({ browser }) => {
		const { page } = await signedIn(browser, 'change name', NAMED[2] as string, 'Ada Lovelace')
		await rename(page, 'Ada Lovelace', 'Ada')
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await page.reload()
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await page.context().close()
	})

	test('A later sign-in keeps the changed name', async ({ browser }) => {
		const { page, board } = await signedIn(
			browser,
			'later sign-in',
			NAMED[3] as string,
			'Ada Lovelace',
		)
		await rename(page, 'Ada Lovelace', 'Ada')
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await accountButton(page, 'Ada').click()
		await page.getByRole('button', { name: 'Sign out' }).click()
		await signIn(page, 'Google', NAMED[3] as string, { name: 'Ada Lovelace' })
		await expect(page).toHaveURL(boardPage(server, board))
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await page.context().close()
	})

	test('An empty name is refused', async ({ browser }) => {
		const { page } = await signedIn(browser, 'empty name', NAMED[4] as string, 'Ada Lovelace')
		await rename(page, 'Ada Lovelace', 'Ada')
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await rename(page, 'Ada', '')
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await page.reload()
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await page.context().close()
	})

	test('The name change is not an undo step', async ({ browser }) => {
		const { page } = await signedIn(browser, 'name undo', NAMED[5] as string, 'Ada Lovelace')
		const id = await make(page, 'postIt', { x: 400, y: 300 })
		await pressEscape(page)
		await rename(page, 'Ada Lovelace', 'Ada')
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await page.getByTestId('board').click({ position: { x: 700, y: 500 } })
		await undo(page)
		await expect.poll(async () => (await placesOf(page)).map((s) => s.id)).toEqual([])
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await redo(page)
		await expect.poll(async () => (await placesOf(page)).map((s) => s.id)).toEqual([id])
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await page.context().close()
	})
})

/** The own avatar of `page` in the list of participants, named after `name`. */
function ownAvatar(page: Page, name: string) {
	return page
		.getByRole('list', { name: 'Participants' })
		.getByRole('listitem', { name: `${name} (you)` })
}

test.describe("The account menu opens from the owner's own avatar", () => {
	test('A press on the own avatar opens the account menu', async ({ browser }) => {
		const { page } = await signedIn(browser, 'avatar menu', NAMED[7] as string, 'Ada')
		const avatar = ownAvatar(page, 'Ada')
		await expect(avatar).toHaveText('AD')
		await avatar.click()
		await expect(page.getByRole('textbox', { name: 'Display name' })).toHaveValue('Ada')
		await expect(page.getByRole('link', { name: 'My boards' })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
		await expect(avatar.getByRole('button', { name: 'Account: Ada' })).toHaveAttribute(
			'aria-expanded',
			'true',
		)
		await page.context().close()
	})

	test('The top bar has no separate account button', async ({ browser }) => {
		const { page } = await signedIn(browser, 'no account pill', NAMED[8] as string, 'Ada')
		await expect(ownAvatar(page, 'Ada')).toBeVisible()
		await expect(page.getByRole('button', { name: 'Account: Ada' })).toHaveCount(1)
		await expect(ownAvatar(page, 'Ada').getByRole('button', { name: 'Account: Ada' })).toHaveCount(
			1,
		)
		const texts = await page
			.getByTestId('toolbar')
			.getByRole('button')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim() ?? ''))
		expect(texts).not.toContain('Ada')
		await page.context().close()
	})

	test('The keyboard opens and Escape closes the account menu', async ({ browser }) => {
		const { page } = await signedIn(browser, 'avatar keyboard', NAMED[9] as string, 'Ada')
		const button = ownAvatar(page, 'Ada').getByRole('button', { name: 'Account: Ada' })
		const field = page.getByRole('textbox', { name: 'Display name' })
		await button.focus()
		await page.keyboard.press('Enter')
		await expect(field).toBeFocused()
		await page.keyboard.press('Escape')
		await expect(field).toBeHidden()
		await expect(button).toBeFocused()
		await expect(button).toHaveAttribute('aria-expanded', 'false')
		await page.keyboard.press('Space')
		await expect(field).toBeFocused()
		await expect(button).toHaveAttribute('aria-expanded', 'true')
		await page.context().close()
	})

	test('Escape from a menu entry closes the account menu', async ({ browser }) => {
		const { page } = await signedIn(browser, 'avatar entry escape', NAMED[13] as string, 'Ada')
		const button = ownAvatar(page, 'Ada').getByRole('button', { name: 'Account: Ada' })
		const field = page.getByRole('textbox', { name: 'Display name' })
		const myBoards = page.getByRole('link', { name: 'My boards' })
		const signOut = page.getByRole('button', { name: 'Sign out' })
		await button.focus()
		await page.keyboard.press('Enter')
		await expect(field).toBeFocused()
		await page.keyboard.press('Tab')
		await expect(myBoards).toBeFocused()
		await page.keyboard.press('Escape')
		await expect(field).toBeHidden()
		await expect(button).toHaveAttribute('aria-expanded', 'false')
		await expect(button).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(field).toBeFocused()
		await page.keyboard.press('Tab')
		await page.keyboard.press('Tab')
		await expect(signOut).toBeFocused()
		await page.keyboard.press('Escape')
		await expect(field).toBeHidden()
		await expect(button).toHaveAttribute('aria-expanded', 'false')
		await expect(button).toBeFocused()
		await page.context().close()
	})

	test('Shift+Tab from the name field returns to the avatar', async ({ browser }) => {
		const { page } = await signedIn(browser, 'avatar shift tab', NAMED[14] as string, 'Ada')
		const button = ownAvatar(page, 'Ada').getByRole('button', { name: 'Account: Ada' })
		const field = page.getByRole('textbox', { name: 'Display name' })
		await button.focus()
		await page.keyboard.press('Enter')
		await expect(field).toBeFocused()
		await page.keyboard.press('Shift+Tab')
		await expect(button).toBeFocused()
		await page.context().close()
	})

	test('A press outside closes the account menu', async ({ browser }) => {
		const { page } = await signedIn(browser, 'avatar outside', NAMED[10] as string, 'Ada')
		await ownAvatar(page, 'Ada').click()
		const field = page.getByRole('textbox', { name: 'Display name' })
		await expect(field).toBeVisible()
		await page.getByTestId('board').click({ position: { x: 700, y: 500 } })
		await expect(field).toBeHidden()
		await expect(
			ownAvatar(page, 'Ada').getByRole('button', { name: 'Account: Ada' }),
		).toHaveAttribute('aria-expanded', 'false')
		await page.context().close()
	})

	test('The account menu holds no Share entry', async ({ browser }) => {
		const { page } = await signedIn(browser, 'avatar no share', NAMED[11] as string, 'Ada')
		const button = ownAvatar(page, 'Ada').getByRole('button', { name: 'Account: Ada' })
		await button.click()
		const menu = page.locator(`[id="${await button.getAttribute('aria-controls')}"]`)
		await expect(menu.getByRole('button', { name: 'Sign out' })).toBeVisible()
		await expect(menu.getByRole('button', { name: 'Share' })).toHaveCount(0)
		await expect(menu.getByRole('link', { name: 'Share' })).toHaveCount(0)
		await page.context().close()
	})

	test("The screen of another owner's board keeps its account button", async ({ browser }) => {
		const { page: owner, board } = await signedIn(
			browser,
			'another owner menu',
			NAMED[12] as string,
			'Grace',
		)
		const { page } = await visitor(browser, board)
		await signIn(page, 'Google', NAMED[7] as string, { name: 'Ada' })
		await expect(page.getByText('This board belongs to another owner.')).toBeVisible()
		await page.getByRole('button', { name: 'Account: Ada' }).click()
		await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
		await owner.context().close()
		await page.context().close()
	})
})

/** The French texts of the screens (spec `i18n`). */
const FR = {
	title: 'Connectez-vous pour ouvrir ce tableau',
	google: 'Se connecter avec Google',
	microsoft: 'Se connecter avec Microsoft',
	refused:
		"Ce compte n'est pas propriétaire sur ce serveur. Demandez à son administrateur, ou connectez-vous avec un autre compte.",
	notOwner: 'Ce tableau appartient à un autre propriétaire.',
}

/** Signs `email` in through the link named `link` of the sign-in screen of `page`. */
async function signInThrough(page: Page, link: string, email: string): Promise<void> {
	await page.getByRole('link', { name: link }).click()
	await confirmAtProvider(page, email)
	await page.waitForFunction(() => window.__e2e?.ready === true)
}

test.describe('The sign-in screens are named in both languages', () => {
	test('The sign-in screen is written in English', async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('english screen'), 'en-US')
		await expect(page.getByRole('heading', { name: 'Sign in to open this board' })).toBeVisible()
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await page.context().close()
	})

	test('The sign-in screen is written in French', async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('french screen'), 'fr-FR')
		await expect(page.getByRole('heading', { name: FR.title })).toBeVisible()
		await expect(page.getByRole('link', { name: FR.google })).toBeVisible()
		await expect(page.getByRole('link', { name: FR.microsoft })).toBeVisible()
		await page.context().close()
	})

	test('The refusal screen is written in both languages', async ({ browser }) => {
		const english = await visitor(browser, uniqueBoard('refused en'), 'en-US')
		await signIn(english.page, 'Google', EVE)
		await expect(english.page.getByText(REFUSED)).toBeVisible()
		await english.page.context().close()
		const french = await visitor(browser, uniqueBoard('refused fr'), 'fr-FR')
		await signInThrough(french.page, FR.google, EVE)
		await expect(french.page.getByText(FR.refused)).toBeVisible()
		await french.page.context().close()
	})

	test("The screen of another owner's board is written in both languages", async ({ browser }) => {
		for (const [locale, text, link] of [
			['en-US', 'This board belongs to another owner.', 'Sign in with Google'],
			['fr-FR', FR.notOwner, FR.google],
		] as const) {
			const board = uniqueBoard(`another owner ${locale}`)
			const first = await visitor(browser, board)
			await signIn(first.page, 'Google', ADA)
			await expect.poll(() => first.roles).toEqual(['owner'])
			const other = await visitor(browser, board, locale)
			await signInThrough(other.page, link, GRACE)
			await expect(other.page.getByText(text)).toBeVisible()
			await first.page.context().close()
			await other.page.context().close()
		}
	})
})

test.describe('The account menu is named in both languages', () => {
	test('The account menu follows the language', async ({ browser }) => {
		const { page } = await signedIn(browser, 'menu language', NAMED[6] as string, 'Ada')
		await expect(accountButton(page, 'Ada')).toBeVisible()
		await chooseLanguage(page, 'fr')
		const button = page.getByRole('button', { name: 'Compte : Ada' })
		await button.click()
		await expect(page.getByRole('textbox', { name: 'Nom affiché' })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible()
		await page.context().close()
	})
})
