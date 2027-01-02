import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from '../helpers/auth'
import { documentsPage, onDocuments, section } from '../helpers/documents'
import { postIt, rect } from '../helpers/fixtures'
import { openOwnBoard } from '../helpers/templates'
import { boardOfPages, previewSent } from '../helpers/thumbnails'
import { capture } from './capture'

/**
 * The screen of the previews (change `board-thumbnails`, spec `review-screenshots`): My boards
 * with one board whose preview is a picture of its first page and one never opened, with the
 * placeholder, with the default look and the example theme of `deploy/theme/`. One owner per look.
 */
const OWNERS = Array.from({ length: 2 }, (_, i) => ({
	email: `screen-thumb-${i + 1}@example.test`,
	name: `Ada Lovelace ${i + 1}`,
}))

let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	const owners = OWNERS.map((owner) => owner.email)
	plain = await startSignedIn(fake, owners)
	themed = await startSignedIn(fake, owners, [
		`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`,
	])
})

test.afterAll(async () => {
	await themed?.stop()
	await plain?.stop()
	await fake?.stop()
})

for (const [look, at] of [
	['default', 0],
	['themed', 1],
] as const) {
	test(`documents-thumbnails [${look}]`, async ({ browser }) => {
		const server = look === 'themed' ? themed : plain
		const owner = OWNERS[at] as (typeof OWNERS)[number]
		const page = await onDocuments(browser, server, owner, 'en-US', 'Ada')
		await page.setViewportSize({ width: 1280, height: 800 })
		await boardOfPages(page, 'Workshop notes', [
			{ id: 'p-one', name: 'One', shapes: [postIt('N', 100, 100)] },
		])
		const board = await boardOfPages(page, 'Quarterly plan', [
			{
				id: 'p-one',
				name: 'Plan',
				background: '#ffe2df',
				shapes: [
					rect('R', 0, 0, 900, 420),
					postIt('A', 80, 80),
					postIt('B', 340, 80),
					postIt('C', 600, 80),
				],
			},
		])
		const sent = previewSent(page, board)
		await openOwnBoard(page, server, board)
		expect((await sent).status()).toBe(204)
		await page.goto(documentsPage(server))
		const mine = section(page, 'My boards')
		await expect(mine.getByTestId('board-preview').locator('img')).toHaveCount(1)
		await expect(mine.getByTestId('board-preview-empty')).toHaveCount(1)
		await capture(page, 'documents-thumbnails', look)
		await page.context().close()
	})
}
