import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { OWNER, ownerOn } from './helpers/links'
import { uniqueBoard } from './helpers/participants'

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
