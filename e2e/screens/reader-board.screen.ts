import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import {
	BASE_TILE_KIND,
	cards,
	closeCards,
	createShape,
	dragShapeBy,
	legends,
	openCards,
	pressCard,
	pressEscape,
	pressLegend,
} from '../helpers'
import {
	type Fake,
	type SignedInServer,
	startFake,
	startSignedIn,
	welcomeRoles,
} from '../helpers/auth'
import { linkAddress, makeLink } from '../helpers/links'
import { ADA, signedInOn } from '../helpers/owners'
import { placesOf, uniqueBoard } from '../helpers/participants'
import { chooseLanguage } from '../helpers/properties'
import { capture } from './capture'

/**
 * The reader's board (change `reader-palette-empty`, spec `review-screenshots`): the fake provider
 * and two signed-in servers, the second with the example theme of `deploy/theme/`; one test per
 * screen and look, titled `<name> [default]` or `<name> [themed]`.
 */
let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	plain = await startSignedIn(fake, [ADA.email])
	themed = await startSignedIn(
		fake,
		[ADA.email],
		[`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`],
	)
})

test.afterAll(async () => {
	await themed?.stop()
	await plain?.stop()
	await fake?.stop()
})

for (const look of ['default', 'themed'] as const) {
	for (const [name, language] of [
		['reader-board', 'en'],
		['reader-board-fr', 'fr'],
	] as const) {
		test(`${name} [${look}]`, async ({ browser }) => {
			const server = look === 'themed' ? themed : plain
			const board = uniqueBoard(`screen ${name}`)
			const { page: owner } = await signedInOn(browser, server, board, ADA)
			// The reader follows the language of the document, which the owner chooses first.
			if (language === 'fr') await chooseLanguage(owner, 'fr')
			await createShape(owner, BASE_TILE_KIND, { x: 330, y: 230 })
			await pressEscape(owner)
			await createShape(owner, 'postIt', { x: 560, y: 230 })
			await pressEscape(owner)
			await createShape(owner, 'shapeRect', { x: 440, y: 430 })
			await pressEscape(owner)
			await pressLegend(owner)
			await expect.poll(async () => (await legends(owner)).length).toBe(1)
			// The legend and the card land on the middle of the board: set them apart from the shapes.
			const [legend] = await legends(owner)
			if (!legend) throw new Error('no legend')
			await dragShapeBy(owner, legend.id, { x: -80, y: 230 })
			await pressEscape(owner)
			await openCards(owner)
			await pressCard(owner, 'crew-types', 1)
			await closeCards(owner)
			const [card] = await cards(owner)
			if (!card) throw new Error('no card')
			await dragShapeBy(owner, card.id, { x: 330, y: -60 })
			await pressEscape(owner)
			await expect.poll(async () => (await placesOf(owner)).length).toBeGreaterThanOrEqual(5)
			const token = await makeLink(owner, board, 'reader')
			const context = await browser.newContext({ locale: language === 'fr' ? 'fr-FR' : 'en-US' })
			const reader = await context.newPage()
			const roles = welcomeRoles(reader)
			await reader.goto(linkAddress(server, board, 'reader', token))
			await expect.poll(() => roles).toEqual(['reader'])
			await reader.waitForFunction(() => window.__e2e?.ready === true)
			await expect(reader.locator('html')).toHaveAttribute('lang', language)
			await expect
				.poll(async () => (await placesOf(reader)).length)
				.toBe((await placesOf(owner)).length)
			await expect(reader.getByTestId('palette')).toHaveCount(0)
			await expect(reader.getByTestId('zoom-controls')).toBeVisible()
			await expect(reader.getByTestId('hand-tool')).toBeVisible()
			await capture(reader, name, look)
			await context.close()
			await owner.context().close()
		})
	}
}
