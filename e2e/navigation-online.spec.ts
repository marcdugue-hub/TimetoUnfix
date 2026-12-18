import { resolve } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { readCamera, toScreen } from './helpers'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { OWNER, ownerOn } from './helpers/links'
import { leave, openPair, uniqueBoard } from './helpers/participants'

/**
 * The navigation modes on an online board (change `mouse-wheel-zoom`): the theme of a server, the
 * privacy of the choice, readers, led participants and followed presentations.
 */

let fake: Fake
const servers: SignedInServer[] = []

test.beforeAll(async () => {
	fake = await startFake()
})

test.afterEach(async () => {
	for (const server of servers.splice(0)) await server.stop()
})

test.afterAll(async () => {
	await fake?.stop()
})

test.describe('The cluster opens with the navigation choice', () => {
	test('The inactive button stays enabled under a server theme', async ({ browser }) => {
		const server = await startSignedIn(
			fake,
			[OWNER],
			[`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`],
		)
		servers.push(server)
		const { page } = await ownerOn(browser, server, uniqueBoard('navigation theme'))
		const mouse = page.getByTestId('navigation-mouse')
		await expect(page.getByTestId('navigation-trackpad')).toHaveAttribute('aria-pressed', 'true')
		await expect(mouse).toHaveAttribute('aria-pressed', 'false')
		await expect(mouse).not.toHaveAttribute('disabled', /.*/)
		await expect(mouse).not.toHaveAttribute('aria-disabled', /.*/)
		await mouse.click()
		await expect(mouse).toHaveAttribute('aria-pressed', 'true')
		await expect(page.getByTestId('navigation-trackpad')).toHaveAttribute('aria-pressed', 'false')
		await page.context().close()
	})
})

/** The mode the buttons of `page` show, after checking that exactly one is pressed. */
async function shownMode(page: Page): Promise<'trackpad' | 'mouse'> {
	const t = await page.getByTestId('navigation-trackpad').getAttribute('aria-pressed')
	const m = await page.getByTestId('navigation-mouse').getAttribute('aria-pressed')
	expect([t, m].sort()).toEqual(['false', 'true'])
	return t === 'true' ? 'trackpad' : 'mouse'
}

/** Turns the wheel by `dy` over the client point of the document point `at`. */
async function wheelAt(page: Page, at: { x: number; y: number }, dy: number): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
	await page.mouse.wheel(0, dy)
}

test.describe('The navigation choice is remembered on the device', () => {
	test('Navigation is private on an online board', async ({ browser }) => {
		const [ada, bob] = await openPair(browser, uniqueBoard('navigation private'))
		expect(await shownMode(ada)).toBe('trackpad')
		expect(await shownMode(bob)).toBe('trackpad')
		await ada.getByTestId('navigation-mouse').click()
		expect(await shownMode(ada)).toBe('mouse')
		// Give a frame of Ada's page the time to reach Bob, if one were sent.
		await ada.waitForTimeout(300)
		expect(await shownMode(bob)).toBe('trackpad')
		const before = await readCamera(bob)
		await wheelAt(bob, { x: 300, y: 300 }, 100)
		const after = await readCamera(bob)
		expect(after.zoom).toBe(before.zoom)
		expect(after.y).toBeCloseTo(before.y + 100 / before.zoom, 5)
		await leave([ada, bob])
	})
})
