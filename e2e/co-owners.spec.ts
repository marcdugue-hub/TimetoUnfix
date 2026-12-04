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
