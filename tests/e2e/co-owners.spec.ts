import { expect, test } from '@playwright/test'
import { make, pressEscape, redo, undo } from './helpers'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import {
	ADA,
	addOwner,
	NEWCOMERS,
	OUTSIDE,
	openShare,
	ownerRows,
	ownersSection,
	readOwners,
	removeOwner,
	signedInOn,
} from './helpers/owners'
import { placesOf, uniqueBoard } from './helpers/participants'
import { chooseLanguage } from './helpers/properties'

/**
 * The owners of a board (change `co-owners`, spec `sharing`): the fake provider and a server of
 * their own for each worker, the page served by it, no address trusted; every owner in a browser
 * of its own.
 */
let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA.email, ...NEWCOMERS])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

test.describe('The Share dialog lists the owners', () => {
	test('The owner sees the owners of its board', async ({ browser }) => {
		const board = uniqueBoard('owners list')
		const { page } = await signedInOn(browser, server, board, ADA)
		await openShare(page)
		await expect(ownersSection(page)).toBeVisible()
		await expect(ownerRows(page)).toHaveText(['Ada (you)'])
		await expect(ownersSection(page).getByRole('button', { name: 'Remove Ada' })).toBeDisabled()
		await page.context().close()
	})

	test('An owner adds a co-owner from the Share dialog', async ({ browser }) => {
		const board = uniqueBoard('owners add')
		const bea = { email: NEWCOMERS[0] ?? '', name: 'Bea' }
		const { page } = await signedInOn(browser, server, board, ADA)
		await openShare(page)
		await addOwner(page, bea.email)
		await expect(ownerRows(page)).toHaveText(['Ada (you)', 'Not signed in yet'])
		await expect(
			ownersSection(page).getByRole('textbox', { name: "Owner's e-mail address" }),
		).toHaveValue('')
		const other = await signedInOn(browser, server, board, bea)
		await expect(other.page.getByTestId('board')).toBeVisible()
		await other.page.context().close()
		await page.context().close()
	})

	test('An address outside the whitelist is explained', async ({ browser }) => {
		const board = uniqueBoard('owners outside')
		const { page } = await signedInOn(browser, server, board, ADA)
		await openShare(page)
		await expect(ownerRows(page)).toHaveText(['Ada (you)'])
		await addOwner(page, OUTSIDE)
		await expect(
			ownersSection(page).getByText('This address is not on the list of owners of this server.'),
		).toBeVisible()
		await expect(ownerRows(page)).toHaveText(['Ada (you)'])
		await page.context().close()
	})

	test('An owner removes a co-owner from the Share dialog', async ({ browser }) => {
		const board = uniqueBoard('owners remove')
		const bea = { email: NEWCOMERS[1] ?? '', name: 'Bea' }
		const { page } = await signedInOn(browser, server, board, ADA)
		await openShare(page)
		await addOwner(page, bea.email)
		await expect(ownerRows(page)).toHaveText(['Ada (you)', 'Not signed in yet'])
		await page.keyboard.press('Escape')
		const other = await signedInOn(browser, server, board, bea)
		await expect(other.page.getByTestId('board')).toBeVisible()
		await openShare(page)
		await expect(ownerRows(page)).toHaveText(['Ada (you)', 'Bea'])
		await removeOwner(page, 'Remove Bea')
		await expect(ownerRows(page)).toHaveText(['Ada (you)'])
		await expect(other.page.getByText('This board belongs to another owner.')).toBeVisible()
		await other.page.context().close()
		await page.context().close()
	})

	test('An owner who removes itself leaves the board', async ({ browser }) => {
		const board = uniqueBoard('owners leave')
		const cyd = { email: NEWCOMERS[2] ?? '', name: 'Cyd' }
		const { page } = await signedInOn(browser, server, board, ADA)
		await openShare(page)
		await addOwner(page, cyd.email)
		await expect(ownerRows(page)).toHaveText(['Ada (you)', 'Not signed in yet'])
		await page.context().close()
		const other = await signedInOn(browser, server, board, cyd)
		await openShare(other.page)
		await expect(ownerRows(other.page)).toHaveText(['Ada', 'Cyd (you)'])
		await removeOwner(other.page, 'Remove Cyd')
		await expect(other.page.getByText('This board belongs to another owner.')).toBeVisible()
		await expect(other.page.getByRole('dialog', { name: 'Share' })).toHaveCount(0)
		const again = await signedInOn(browser, server, board, ADA)
		await expect(again.page.getByTestId('board')).toBeVisible()
		await again.page.context().close()
		await other.page.context().close()
	})
})

test.describe('Managing owners is not an undo step', () => {
	test('Undo after adding an owner undoes the gesture before', async ({ browser }) => {
		const board = uniqueBoard('owners undo')
		const { page } = await signedInOn(browser, server, board, ADA)
		const id = await make(page, 'postIt', { x: 400, y: 300 })
		await pressEscape(page)
		await openShare(page)
		await addOwner(page, NEWCOMERS[3] ?? '')
		await expect(ownerRows(page)).toHaveText(['Ada (you)', 'Not signed in yet'])
		await page.keyboard.press('Escape')
		await expect(page.getByRole('dialog', { name: 'Share' })).toBeHidden()
		await undo(page)
		await expect.poll(async () => (await placesOf(page)).map((s) => s.id)).toEqual([])
		expect(await readOwners(page, board)).toEqual(['Ada', null])
		await redo(page)
		await expect.poll(async () => (await placesOf(page)).map((s) => s.id)).toEqual([id])
		expect(await readOwners(page, board)).toEqual(['Ada', null])
		await page.context().close()
	})
})

/** The words of the owners section in one language. */
const OWNER_WORDS = {
	en: {
		share: 'Share',
		section: 'Owners',
		field: "Owner's e-mail address",
		add: 'Add',
		remove: 'Remove',
		you: '(you)',
		refusal: 'This address is not on the list of owners of this server.',
		notSignedIn: 'Not signed in yet',
		confirm: 'Remove this owner from the board?',
	},
	fr: {
		share: 'Partager',
		section: 'Propriétaires',
		field: 'Adresse e-mail du propriétaire',
		add: 'Ajouter',
		remove: 'Retirer',
		you: '(vous)',
		refusal: 'Cette adresse ne figure pas dans la liste des propriétaires de ce serveur.',
		notSignedIn: 'Pas encore connecté',
		confirm: 'Retirer ce propriétaire du tableau ?',
	},
} as const

/** Ada on a new board in `language`, its Share dialog open: the page and the owners section. */
async function sectionIn(
	browser: import('@playwright/test').Browser,
	title: string,
	language: 'en' | 'fr',
) {
	const words = OWNER_WORDS[language]
	const { page } = await signedInOn(browser, server, uniqueBoard(title), ADA)
	if (language === 'fr') await chooseLanguage(page, 'fr')
	await page.getByRole('button', { name: words.share, exact: true }).click()
	const section = page.getByRole('dialog').getByRole('group', { name: words.section })
	await expect(section).toBeVisible()
	return { page, section }
}

test.describe('The owners section of the Share dialog is named in both languages', () => {
	for (const [language, name] of [
		['en', 'The owners section is written in English'],
		['fr', 'The owners section is written in French'],
	] as const) {
		test(name, async ({ browser }) => {
			const words = OWNER_WORDS[language]
			const { page, section } = await sectionIn(browser, `owner words ${language}`, language)
			await expect(section.getByTestId('owner-name')).toHaveText([`Ada ${words.you}`])
			await expect(
				section.getByRole('button', { name: `${words.remove} Ada`, exact: true }),
			).toHaveText(words.remove)
			await section.getByRole('textbox', { name: words.field }).fill(OUTSIDE)
			await section.getByRole('button', { name: words.add, exact: true }).click()
			await expect(section.getByText(words.refusal)).toBeVisible()
			await page.context().close()
		})
	}

	test('The confirmation of a removal and an owner not signed in yet are written in both languages', async ({
		browser,
	}) => {
		for (const [language, newcomer] of [
			['en', NEWCOMERS[4] ?? ''],
			['fr', NEWCOMERS[5] ?? ''],
		] as const) {
			const words = OWNER_WORDS[language]
			const { page, section } = await sectionIn(browser, `remove words ${language}`, language)
			await section.getByRole('textbox', { name: words.field }).fill(newcomer)
			await section.getByRole('button', { name: words.add, exact: true }).click()
			await expect(section.getByTestId('owner-name')).toHaveText([
				`Ada ${words.you}`,
				words.notSignedIn,
			])
			await section.getByRole('button', { name: words.remove, exact: true }).click()
			await expect(section.getByText(words.confirm)).toBeVisible()
			await page.context().close()
		}
	})
})
