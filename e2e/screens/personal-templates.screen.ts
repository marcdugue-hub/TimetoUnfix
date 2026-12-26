import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { make, pressEscape } from '../helpers'
import { type Fake, type SignedInServer, startFake, startSignedIn } from '../helpers/auth'
import { boardTitled, onDocuments } from '../helpers/documents'
import { buildTtufxV2 } from '../helpers/files'
import { base, postIt } from '../helpers/fixtures'
import { openPageList, pageActions, pageActionsMenu } from '../helpers/pages'
import {
	boardFromFile,
	openOwnBoard,
	openTemplate,
	templateStatus,
	templateTitled,
} from '../helpers/templates'
import { capture } from './capture'

/**
 * The screens of the personal templates (change `personal-page-templates`, spec
 * `review-screenshots`): the card Templates of the documents page, the template editor and Export
 * as template in the menu of a page, in English and French, with the default look and the example
 * theme of `deploy/theme/`. One owner per screen and look, so that no screen shows another's
 * templates.
 */
const OWNERS = Array.from({ length: 12 }, (_, i) => ({
	email: `screen-template-${i + 1}@example.test`,
	name: `Template ${i + 1}`,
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

/** The shapes of the template "Crews" and of the page "Crews". */
const CREWS = [
	base('b', 120, 120, 420, 320),
	postIt('n1', 600, 140, 180, 180, 'Plan the next increment'),
	postIt('n2', 820, 140, 180, 180, 'Review'),
]

const SCREENS = [
	['documents-templates', 'en-US'],
	['documents-templates-fr', 'fr-FR'],
	['template-editor', 'en-US'],
	['template-editor-fr', 'fr-FR'],
	['template-export-menu', 'en-US'],
	['template-export-menu-fr', 'fr-FR'],
] as const

for (const [look, offset] of [
	['default', 0],
	['themed', 6],
] as const) {
	SCREENS.forEach(([name, locale], at) => {
		test(`${name} [${look}]`, async ({ browser }) => {
			const server: SignedInServer = look === 'themed' ? themed : plain
			const owner = OWNERS[offset + at] as (typeof OWNERS)[number]
			const page = await onDocuments(browser, server, owner, locale)
			await page.setViewportSize({ width: 1280, height: 800 })
			if (name.startsWith('documents-templates')) {
				await boardTitled(page, 'Quarterly plan')
				await boardTitled(page, 'Workshop notes')
				await templateTitled(page, 'Crews', CREWS)
				await templateTitled(page, 'Flow')
				await templateTitled(page, '')
				await page.reload()
				await expect(page.getByTestId('template-title')).toHaveCount(3)
			} else if (name.startsWith('template-editor')) {
				const id = await templateTitled(page, 'Crews', CREWS)
				await openTemplate(page, server, id)
				await make(page, 'postIt', { x: 900, y: 520 })
				await pressEscape(page)
				await expect(templateStatus(page)).toHaveText(locale === 'fr-FR' ? 'Enregistré' : 'Saved')
			} else {
				const file = buildTtufxV2(
					[
						{ id: 'p1', name: 'Crews', shapes: CREWS },
						{ id: 'p2', name: 'Flow', shapes: [] },
					],
					{ nextId: 100, ...(locale === 'fr-FR' ? { language: 'fr' } : {}) },
				)
				await openOwnBoard(page, server, await boardFromFile(page, file))
				await openPageList(page)
				await pageActions(page, 'Crews').click()
				await expect(pageActionsMenu(page)).toBeVisible()
			}
			await capture(page, name, look)
			await page.context().close()
		})
	})
}
