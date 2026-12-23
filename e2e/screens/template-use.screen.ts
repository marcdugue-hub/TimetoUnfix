import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from '../helpers/auth'
import { onDocuments } from '../helpers/documents'
import { buildTtufxV2 } from '../helpers/files'
import { base, postIt } from '../helpers/fixtures'
import { boardFromFile, openOwnBoard, templateFile, templateTitled } from '../helpers/templates'
import { capture } from './capture'

/**
 * The screens of the use of page templates (change `insert-page-template`, spec
 * `review-screenshots`): the Templates menu of a board and the dialog New board from template of
 * the documents page, with the default look and the example theme of `deploy/theme/`. One owner per
 * screen and look, a catalogue holding "Team start".
 */
const OWNERS = Array.from({ length: 4 }, (_, i) => ({
	email: `screen-use-${i + 1}@example.test`,
	name: `Use ${i + 1}`,
}))

const CREWS = [
	base('b', 120, 120, 420, 320),
	postIt('n1', 600, 140, 180, 180, 'Plan the next increment'),
]

let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	const owners = OWNERS.map((owner) => owner.email)
	const catalogue = mkdtempSync(join(tmpdir(), 'ttufx-screens-catalogue-'))
	writeFileSync(
		join(catalogue, 'team-start.ttufx'),
		templateFile('Team start', [base('b', 100, 100), postIt('p', 700, 100)], 'Teams'),
	)
	const templates = `templates_dir = ${JSON.stringify(catalogue)}`
	plain = await startSignedIn(fake, owners, [templates])
	themed = await startSignedIn(fake, owners, [
		templates,
		`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`,
	])
})

test.afterAll(async () => {
	await themed?.stop()
	await plain?.stop()
	await fake?.stop()
})

const SCREENS = ['templates-menu', 'new-board-from-template'] as const

for (const [look, offset] of [
	['default', 0],
	['themed', 2],
] as const) {
	SCREENS.forEach((name, at) => {
		test(`${name} [${look}]`, async ({ browser }) => {
			const server: SignedInServer = look === 'themed' ? themed : plain
			const owner = OWNERS[offset + at] as (typeof OWNERS)[number]
			const page = await onDocuments(browser, server, owner)
			await page.setViewportSize({ width: 1280, height: 800 })
			await templateTitled(page, 'Crews', CREWS)
			if (name === 'templates-menu') {
				const file = buildTtufxV2([{ id: 'p1', name: 'Today', shapes: CREWS }], { nextId: 100 })
				await openOwnBoard(page, server, await boardFromFile(page, file))
				await page
					.getByTestId('file-group')
					.getByRole('button', { name: 'Templates', exact: true })
					.click()
				await expect(page.getByRole('menuitem', { name: 'Crews' })).toBeVisible()
			} else {
				await page.reload()
				await page.getByRole('button', { name: 'New board from template', exact: true }).click()
				await expect(
					page.getByRole('dialog').getByRole('button', { name: 'Crews', exact: true }),
				).toBeVisible()
			}
			await capture(page, name, look)
			await page.context().close()
		})
	})
}
