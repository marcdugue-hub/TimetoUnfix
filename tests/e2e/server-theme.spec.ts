import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Locator, type Page, test } from '@playwright/test'
import {
	boardPage,
	confirmAtProvider,
	type Fake,
	type SignedInServer,
	signInWith,
	startFake,
	startSignedIn,
} from './helpers/auth'
import { callServer } from './helpers/documents'
import { joinAs, linkAddress, makeLink, OWNER, openLink, ownerOn } from './helpers/links'
import { ADA } from './helpers/owners'
import { uniqueBoard } from './helpers/participants'

/**
 * The theme of an online server (change `server-theme`, spec `server-theme`): the fake provider,
 * and per test a signed-in server of its own whose `theme_dir` is a temporary directory holding
 * the files the test writes.
 */
let fake: Fake
const started: { server: SignedInServer; dir: string | null }[] = []

test.beforeAll(async () => {
	fake = await startFake()
})

test.afterEach(async () => {
	for (const { server, dir } of started.splice(0)) {
		await server.stop()
		if (dir) rmSync(dir, { recursive: true, force: true })
	}
})

test.afterAll(async () => {
	await fake?.stop()
})

/** A woff2 font of the repository, served by a theme under another name. */
const FONT = 'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2'

/** A plain logo. */
const LOGO_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#336699"/></svg>'

/** A 1x1 PNG. */
const LOGO_PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
	'base64',
)

/** The theme of the logo scenarios: `logo.svg`, `Example organisation`, `https://example.org`. */
const LOGO_THEME = {
	'logo.svg': LOGO_SVG,
	'theme.json': JSON.stringify({
		logo: 'logo.svg',
		logoAlt: 'Example organisation',
		logoLink: 'https://example.org',
	}),
}

/**
 * A server whose theme directory holds `files` (name, content; a content `{ copy }` copies a file
 * of the repository), or a server without `theme_dir` when `files` is null.
 */
async function themed(
	files: Record<string, string | Buffer | { copy: string }> | null,
	owners: string[] = [OWNER],
): Promise<SignedInServer> {
	let dir: string | null = null
	const extra: string[] = []
	if (files) {
		dir = mkdtempSync(join(tmpdir(), 'ttufx-theme-'))
		for (const [name, content] of Object.entries(files)) {
			if (typeof content === 'object' && !Buffer.isBuffer(content))
				copyFileSync(content.copy, join(dir, name))
			else writeFileSync(join(dir, name), content)
		}
		extra.push(`theme_dir = ${JSON.stringify(dir)}`)
	}
	const server = await startSignedIn(fake, owners, extra)
	started.push({ server, dir })
	return server
}

/** The computed value of the CSS property `property` of `locator`. */
function computed(locator: Locator, property: string): Promise<string> {
	return locator.evaluate(
		(element, name) => getComputedStyle(element).getPropertyValue(name),
		property,
	)
}

/** A visitor without a session on the sign-in screen of a new board of `server`. */
async function onSignIn(page: Page, server: SignedInServer): Promise<Locator> {
	await page.goto(boardPage(server, uniqueBoard('server theme')))
	await expect(signInWith(page, 'Google')).toBeVisible()
	return page.locator('.account-screen-card')
}

/** The security policy violations and uncaught errors of `page`, collected from now on. */
async function watchFaults(page: Page): Promise<{ violations: string[]; errors: string[] }> {
	const faults = { violations: [] as string[], errors: [] as string[] }
	page.on('pageerror', (error) => faults.errors.push(error.message))
	await page.exposeFunction('__themeViolation', (text: string) => faults.violations.push(text))
	await page.addInitScript(() => {
		document.addEventListener('securitypolicyviolation', (event) => {
			const report = (window as unknown as { __themeViolation(t: string): void }).__themeViolation
			report(`${event.violatedDirective} ${event.blockedURI}`)
		})
	})
	return faults
}

/** A token no link of the server holds. */
const INVENTED = 'Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE'

/** A second owner of the logo scenarios. */
const GRACE = 'grace@example.test'

/**
 * The logo of `LOGO_THEME` inside `screen`: an image of `/theme/logo.svg` named
 * `Example organisation`, in a link to `https://example.org`, above the title of the screen.
 */
async function expectLogoAboveTitle(screen: Locator): Promise<void> {
	const link = screen.getByRole('link', { name: 'Example organisation' })
	await expect(link).toHaveAttribute('href', 'https://example.org')
	await expect(link).toHaveAttribute('target', '_blank')
	const image = link.locator('img.server-logo')
	await expect(image).toHaveCount(1)
	await expect(image).toHaveAttribute('src', '/theme/logo.svg')
	await expect(image).toHaveAttribute('alt', 'Example organisation')
	await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(40)
	const title = screen.getByRole('heading', { level: 1 })
	const [logoBox, titleBox] = await Promise.all([image.boundingBox(), title.boundingBox()])
	expect(logoBox && titleBox && logoBox.y + logoBox.height <= titleBox.y).toBe(true)
}

/** `ADA` signs in on the documents page of `server` in `page`. */
async function signInOnDocuments(page: Page, server: SignedInServer): Promise<void> {
	await page.goto(`${server.origin}/documents`)
	await signInWith(page, 'Google').click()
	await confirmAtProvider(page, ADA.email, { name: ADA.name })
	await expect(page.getByTestId('documents-list')).toBeVisible()
}

test.describe('The documents page has a floating themed header', () => {
	test('The default header stays visible when scrolling', async ({ page }) => {
		const server = await themed(null)
		await signInOnDocuments(page, server)
		await page.setViewportSize({ width: 390, height: 360 })
		const header = page.getByRole('banner', { name: 'TimeToUnfix' })
		await expect(header.getByRole('heading', { name: 'TimeToUnfix' })).toBeVisible()
		const placeholder = header.getByTestId('documents-logo-placeholder')
		await expect(placeholder).toBeVisible()
		const logoBox = await placeholder.boundingBox()
		expect(logoBox?.width).toBeGreaterThan((logoBox?.height ?? 0) * 2)
		const documents = page.getByTestId('documents-page')
		await documents.hover({ position: { x: 180, y: 250 } })
		await page.mouse.wheel(0, 400)
		await expect.poll(() => documents.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
		await expect(header).toBeInViewport()
		await expect(page.getByRole('note')).toBeInViewport()
		expect(await documents.evaluate((element) => element.scrollWidth)).toBe(390)
	})

	test('The server logo and CSS style the header', async ({ page }) => {
		const server = await themed({
			...LOGO_THEME,
			'theme.css': ':root { --ttufx-color-surface: #ede5d6; --ttufx-color-text: #28201c; }',
		})
		await signInOnDocuments(page, server)
		const header = page.getByRole('banner', { name: 'TimeToUnfix' })
		const logo = header.getByRole('link', { name: 'Example organisation' })
		await expect(logo).toHaveAttribute('href', 'https://example.org')
		await expect(logo.getByRole('img')).toHaveAttribute('src', '/theme/logo.svg')
		await expect(header.getByTestId('documents-logo-placeholder')).toHaveCount(0)
		const logoBox = await logo.boundingBox()
		const titleBox = await header.getByRole('heading', { name: 'TimeToUnfix' }).boundingBox()
		expect(logoBox && titleBox && logoBox.x + logoBox.width <= titleBox.x).toBe(true)
		await expect(header).toHaveCSS('background-color', 'rgb(237, 229, 214)')
		await expect(header).toHaveCSS('color', 'rgb(40, 32, 28)')
	})
})

test.describe('About explains the project and its credits', () => {
	test('The owner reads and closes About', async ({ page }) => {
		const server = await themed(null)
		await signInOnDocuments(page, server)
		const button = page.getByRole('banner').getByRole('button', { name: 'About', exact: true })
		await expect(button).toBeVisible()
		await button.press('Enter')
		const dialog = page.getByRole('dialog', { name: 'About' })
		await expect(dialog.getByText('Created by Marc Dugué')).toBeVisible()
		await expect(dialog.getByRole('link', { name: 'Le Sens de l’IA' })).toHaveAttribute(
			'href',
			'https://lesensdelia.fr/',
		)
		await expect(dialog.getByText('MIT OR Apache-2.0')).toBeVisible()
		await expect(dialog.getByText('CC BY-NC-SA')).toBeVisible()
		await expect(dialog.getByRole('link', { name: 'unFIX / M3K' })).toHaveAttribute(
			'href',
			'https://unfix.com/',
		)
		await page.keyboard.press('Escape')
		await expect(dialog).not.toBeVisible()
		await expect(button).toBeFocused()
	})

	test('About uses French in a French browser', async ({ browser }) => {
		const server = await themed(null)
		const context = await browser.newContext({ locale: 'fr-FR' })
		try {
			const page = await context.newPage()
			await page.goto(`${server.origin}/documents`)
			await page.getByRole('link', { name: 'Se connecter avec Google' }).click()
			await confirmAtProvider(page, ADA.email, { name: ADA.name })
			const button = page.getByRole('banner').getByRole('button', { name: 'À propos' })
			await expect(button).toBeVisible()
			await button.click()
			const dialog = page.getByRole('dialog', { name: 'À propos' })
			await expect(dialog.getByText('Créé par Marc Dugué')).toBeVisible()
			await dialog.getByRole('button', { name: 'Fermer' }).click()
			await expect(dialog).not.toBeVisible()
		} finally {
			await context.close()
		}
	})
})

test.describe('The online screens wear the theme of their server', () => {
	test('A theme stylesheet restyles the sign-in screen', async ({ page }) => {
		const server = await themed({ 'theme.css': ':root { --ttufx-color-surface: #102030; }' })
		const card = await onSignIn(page, server)
		await expect.poll(() => computed(card, 'background-color')).toBe('rgb(16, 32, 48)')
	})

	test('A theme font reaches the documents page and not the board font', async ({ browser }) => {
		const server = await themed({
			'brand.woff2': { copy: FONT },
			'theme.css': [
				'@font-face { font-family: "Brand"; src: url("brand.woff2") format("woff2"); }',
				':root { --ttufx-font-body: Brand, monospace; }',
			].join('\n'),
		})
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		const faults = await watchFaults(page)
		const fonts: number[] = []
		page.on('response', (response) => {
			if (new URL(response.url()).pathname === '/theme/brand.woff2') fonts.push(response.status())
		})
		await signInOnDocuments(page, server)
		const documents = page.getByTestId('documents-page')
		await expect.poll(() => computed(documents, 'font-family')).toBe('Brand, monospace')
		await expect
			.poll(() =>
				page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px Brand'))),
			)
			.toBe(true)
		// Loaded on the sign-in screen, then again on the documents page after the provider.
		expect(fonts.length).toBeGreaterThan(0)
		expect(fonts.every((status) => status === 200)).toBe(true)
		await page.getByRole('button', { name: 'New board', exact: true }).click()
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(page.getByTestId('file-group')).toBeVisible()
		expect(await computed(page.getByTestId('file-group'), 'font-family')).toBe(
			'system-ui, sans-serif',
		)
		expect(faults.violations).toEqual([])
		await context.close()
	})

	test('Without a theme the screens keep the default look', async ({ page }) => {
		const server = await themed(null)
		const card = await onSignIn(page, server)
		expect(await page.locator('link[rel="stylesheet"][href^="/theme/"]').count()).toBe(0)
		expect(await computed(card, 'background-color')).toBe('rgb(255, 255, 255)')
		expect(await computed(card, 'color')).toBe('rgb(26, 26, 26)')
	})

	test('A broken theme leaves a working page', async ({ browser }) => {
		const server = await themed({
			'theme.css': ':root { --ttufx-color-surface: #102030 }} this is ]] not { css',
			'theme.json': '{ not json',
			'logo.svg': LOGO_SVG,
		})
		const context = await browser.newContext({ locale: 'en-US' })
		const page = await context.newPage()
		const faults = await watchFaults(page)
		await signInOnDocuments(page, server)
		await expect(page.locator('.server-logo')).toHaveCount(0)
		await expect(page.getByTestId('documents-logo-placeholder')).toBeVisible()
		await page.getByRole('button', { name: 'New board', exact: true }).click()
		await expect(page).toHaveURL(/\?board=[A-Za-z0-9_-]{22}$/)
		await expect(page.getByTestId('board')).toBeVisible()
		expect(faults.errors).toEqual([])
		await context.close()
	})
})

test.describe('The online screens show the logo of the theme', () => {
	test('The logo shows on the sign-in screen', async ({ page }) => {
		const server = await themed(LOGO_THEME)
		const card = await onSignIn(page, server)
		const link = card.getByRole('link', { name: 'Example organisation' })
		await expect(link).toHaveAttribute('href', 'https://example.org')
		await expect(link).toHaveAttribute('target', '_blank')
		await expect(link).toHaveAttribute('rel', /noopener/)
		const image = link.getByRole('img', { name: 'Example organisation' })
		await expect(image).toHaveAttribute('src', '/theme/logo.svg')
		await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(40)
	})

	test('The logo shows in the documents page header', async ({ page }) => {
		const server = await themed(LOGO_THEME)
		await signInOnDocuments(page, server)
		const header = page.locator('.documents-top')
		await expect(header.getByRole('img', { name: 'Example organisation' })).toHaveAttribute(
			'src',
			'/theme/logo.svg',
		)
		const first = header.locator(':scope > *').first()
		await expect(first.locator('img.server-logo')).toHaveCount(1)
	})

	test('The logo shows on the privacy page', async ({ page }) => {
		const server = await themed(LOGO_THEME)
		await page.goto(`${server.origin}/privacy`)
		const title = page.getByRole('heading', { level: 1 })
		await expect(title).toBeVisible()
		const image = page.getByRole('img', { name: 'Example organisation' })
		await expect(image).toHaveAttribute('src', '/theme/logo.svg')
		const [logoBox, titleBox] = await Promise.all([image.boundingBox(), title.boundingBox()])
		expect(logoBox && titleBox && logoBox.y + logoBox.height <= titleBox.y).toBe(true)
	})

	test('A logo without a link is an image only', async ({ page }) => {
		const server = await themed({
			'logo.png': LOGO_PNG,
			'theme.json': JSON.stringify({ logo: 'logo.png', logoAlt: 'Example' }),
		})
		const card = await onSignIn(page, server)
		const image = card.getByRole('img', { name: 'Example' })
		await expect(image).toHaveAttribute('src', '/theme/logo.png')
		await expect(card.locator('a:has(img.server-logo)')).toHaveCount(0)
	})

	test('A logo that fails to load leaves nothing', async ({ page }) => {
		const server = await themed({ ...LOGO_THEME, 'logo.svg': 'this is not an image' })
		const tried: number[] = []
		page.on('response', (response) => {
			if (new URL(response.url()).pathname === '/theme/logo.svg') tried.push(response.status())
		})
		const card = await onSignIn(page, server)
		// The description names the logo, so the screen tries it, then hides it.
		await expect.poll(() => tried).toEqual([200])
		await expect(card.getByRole('img', { name: 'Example organisation' })).toHaveCount(0)
		await expect(card.getByRole('link', { name: 'Example organisation' })).toHaveCount(0)
		await expect(card.locator('.server-logo')).toHaveCount(0)
	})

	test('The logo shows on the owner and trash screens', async ({ browser }) => {
		const server = await themed(LOGO_THEME, [OWNER, GRACE])
		const board = uniqueBoard('logo owner screen')
		const owner = await ownerOn(browser, server, board)
		const context = await browser.newContext({ locale: 'en-US' })
		const other = await context.newPage()
		await other.goto(boardPage(server, board))
		await signInWith(other, 'Google').click()
		await confirmAtProvider(other, GRACE)
		const ownerScreen = other.getByTestId('owner-screen')
		await expect(ownerScreen).toBeVisible()
		await expectLogoAboveTitle(ownerScreen)
		await context.close()

		const created = await callServer(owner.page, 'POST', '/documents')
		expect(created.status).toBe(200)
		const name = (created.json as { name: string }).name
		expect((await callServer(owner.page, 'DELETE', `/board/${name}`)).status).toBe(204)
		await owner.page.goto(boardPage(server, name))
		const trashScreen = owner.page.getByTestId('trash-screen')
		await expect(trashScreen).toBeVisible()
		await expectLogoAboveTitle(trashScreen)
		await owner.page.context().close()
	})

	test('The logo shows on the guest link and name screens', async ({ browser }) => {
		const server = await themed(LOGO_THEME)
		const board = uniqueBoard('logo guest screens')
		const owner = await ownerOn(browser, server, board)
		const token = await makeLink(owner.page, board, 'guest')

		const guest = await openLink(browser, linkAddress(server, board, 'guest', token))
		const nameScreen = guest.page.getByTestId('name-screen')
		await expect(nameScreen).toBeVisible()
		await expectLogoAboveTitle(nameScreen)
		await joinAs(guest.page, 'Ada')
		await expect.poll(() => guest.roles).toEqual(['guest'])
		await expect(guest.page.getByTestId('board')).toBeVisible()
		await guest.page.context().close()

		// An unknown guest link first asks for a name; the server refuses it once the visitor joins.
		const lost = await openLink(browser, linkAddress(server, board, 'guest', INVENTED))
		await joinAs(lost.page, 'Bob')
		const linkScreen = lost.page.getByTestId('link-screen')
		await expect(linkScreen).toBeVisible()
		await expectLogoAboveTitle(linkScreen)
		await lost.page.context().close()
		await owner.page.context().close()
	})
})

test.describe("The provider buttons follow the provider's guidelines", () => {
	test('A theme leaves the provider buttons as their guidelines ask', async ({ page }) => {
		const server = await themed({
			'theme.css': [
				':root {',
				'	--ttufx-color-surface: #102030;',
				'	--ttufx-color-text: #ffffff;',
				'	--ttufx-button-background: #ff0000;',
				'	--ttufx-button-text: #00ff00;',
				'}',
			].join('\n'),
		})
		const card = await onSignIn(page, server)
		await expect.poll(() => computed(card, 'background-color')).toBe('rgb(16, 32, 48)')
		await expect
			.poll(() => computed(card.getByRole('heading', { level: 1 }), 'color'))
			.toBe('rgb(255, 255, 255)')
		const expected = {
			Google: ['rgb(255, 255, 255)', 'rgb(116, 119, 117)', 'rgb(31, 31, 31)'],
			Microsoft: ['rgb(255, 255, 255)', 'rgb(140, 140, 140)', 'rgb(94, 94, 94)'],
		} as const
		for (const provider of ['Google', 'Microsoft'] as const) {
			const link = signInWith(page, provider)
			const seen = await Promise.all(
				['background-color', 'border-top-color', 'color'].map((name) => computed(link, name)),
			)
			expect(seen).toEqual([...expected[provider]])
		}
	})
})
