import { resolve } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from '../helpers/auth'
import { boardTitled, callServer, onDocuments, section } from '../helpers/documents'
import { capture } from './capture'

/**
 * The screens of the folders (change `board-folders`, spec `review-screenshots`): My boards and
 * Shared with me grouped by folder, the dialog Move to and the confirmation of a folder's
 * deletion, in English and French, with the default look and the example theme of
 * `deploy/theme/`. One owner per screen and look (and two creators of its shared boards), so that
 * no screen shows another's boards.
 */
const OWNERS = Array.from({ length: 12 }, (_, i) => ({
	email: `screen-folder-${i + 1}@example.test`,
	name: `Ada Lovelace ${i + 1}`,
}))
const CREATORS = Array.from({ length: 24 }, (_, i) => ({
	email: `screen-folder-creator-${i + 1}@example.test`,
	name: i % 2 === 0 ? 'Bea Martin' : 'Cleo Durand',
}))

let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	const owners = [...OWNERS, ...CREATORS].map((owner) => owner.email)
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

/** Creates the folder `name` of the owner of `page`: its id. */
async function folderNamed(page: Page, name: string): Promise<string> {
	const created = await callServer(page, 'POST', '/folders', { name })
	expect(created.status).toBe(200)
	return (created.json as { id: string }).id
}

/** Moves the board `board` of the owner of `page` into the folder `id`. */
async function moveInto(page: Page, board: string, id: string): Promise<void> {
	expect((await callServer(page, 'PUT', `/board/${board}/folder`, { folder: id })).status).toBe(204)
}

const SCREENS = [
	['documents-folders', 'en-US'],
	['documents-folders-fr', 'fr-FR'],
	['documents-move-to', 'en-US'],
	['documents-move-to-fr', 'fr-FR'],
	['documents-delete-folder', 'en-US'],
	['documents-delete-folder-fr', 'fr-FR'],
] as const

for (const [look, offset] of [
	['default', 0],
	['themed', 6],
] as const) {
	SCREENS.forEach(([name, locale], at) => {
		test(`${name} [${look}]`, async ({ browser }) => {
			const server: SignedInServer = look === 'themed' ? themed : plain
			const owner = OWNERS[offset + at] as (typeof OWNERS)[number]
			const french = locale === 'fr-FR'
			const page = await onDocuments(browser, server, owner, locale, 'Ada')
			await page.setViewportSize({ width: 1280, height: 800 })
			const clients = await folderNamed(page, 'Clients')
			await boardTitled(page, 'Quarterly plan')
			await moveInto(page, await boardTitled(page, 'Workshop notes'), clients)
			await moveInto(page, await boardTitled(page, 'Retrospective'), clients)
			if (name.startsWith('documents-folders')) {
				await folderNamed(page, 'Archive')
				// Two creators share a board each: Bea from its folder "Clients", Cleo from its default
				// folder, never named (no given name).
				for (const [i, title, folder, given] of [
					[0, 'Team topology', 'Clients', 'Bea'],
					[1, 'Onboarding', null, undefined],
				] as const) {
					const creator = CREATORS[(offset + at) * 2 + i] as (typeof CREATORS)[number]
					const other = await onDocuments(browser, server, creator, locale, given)
					const board = await boardTitled(other, title)
					if (folder !== null) await moveInto(other, board, await folderNamed(other, folder))
					expect(
						(await callServer(other, 'POST', `/board/${board}/owners`, { email: owner.email }))
							.status,
					).toBe(200)
					await other.context().close()
				}
			} else {
				await folderNamed(page, 'Archive')
			}
			await page.reload()
			const mine = section(page, french ? 'Mes tableaux' : 'My boards')
			await expect(mine.getByRole('group')).toHaveCount(3)
			if (name.startsWith('documents-move-to')) {
				await mine
					.getByRole('button', {
						name: french ? "Plus d'actions pour Quarterly plan" : 'More actions for Quarterly plan',
						exact: true,
					})
					.click()
				await page
					.getByRole('menuitem', { name: french ? 'Déplacer vers' : 'Move to', exact: true })
					.click()
				await expect(page.getByRole('dialog')).toBeVisible()
			} else if (name.startsWith('documents-delete-folder')) {
				await mine
					.getByRole('button', {
						name: french
							? "Plus d'actions pour le dossier Clients"
							: 'More actions for folder Clients',
						exact: true,
					})
					.click()
				await page
					.getByRole('menuitem', { name: french ? 'Supprimer' : 'Delete', exact: true })
					.click()
				await expect(page.getByRole('dialog')).toBeVisible()
			} else {
				await expect(
					section(page, french ? 'Partagés avec moi' : 'Shared with me').getByRole('group'),
				).toHaveCount(2)
			}
			await capture(page, name, look)
			await page.context().close()
		})
	})
}
