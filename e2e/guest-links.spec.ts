import { expect, test } from '@playwright/test'
import {
	click,
	dragShapeBy,
	make,
	pasteText,
	pressEscape,
	redo,
	undo,
} from './helpers'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { exportButton, exportDialog, exportShortcut } from './helpers/export'
import {
	joinAs,
	lastCopy,
	linkAddress,
	makeLink,
	nameField,
	OWNER,
	openLink,
	ownerOn,
	readLinks,
	shareButton,
	shareDialog,
} from './helpers/links'
import {
	createPage,
	currentPage,
	openPageList,
	pageActions,
	pageAt,
	pageControl,
	pageCreateRow,
	pageListMenu,
	pageNames,
	renamePage,
} from './helpers/pages'
import { placesOf, uniqueBoard } from './helpers/participants'
import { chooseLanguage } from './helpers/properties'

/**
 * The guest and reader links of a board (change `guest-links`, spec `sharing`): the fake provider
 * and a server of their own for each worker, the page served by it, no address trusted; the owner
 * signed in, every visitor in a fresh browser.
 */
let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [OWNER])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/**
 * The ids of the shapes `page` shows, or null while its board is not ready yet (a visitor's page
 * joins after the welcome, which a loaded machine may take a while to send).
 */
async function shownIds(page: import('@playwright/test').Page): Promise<string[] | null> {
	try {
		return (await placesOf(page)).map((s) => s.id)
	} catch {
		return null
	}
}

/** A signed-in owner on a new board holding one Post-it: the page, the board and the Post-it. */
async function boardWithPostIt(browser: import('@playwright/test').Browser, title: string) {
	const board = uniqueBoard(title)
	const { page, frames } = await ownerOn(browser, server, board)
	const id = await make(page, 'postIt', { x: 400, y: 300 })
	await pressEscape(page)
	return { owner: page, board, id, frames }
}

test.describe('A guest gives a name before joining', () => {
	test('A guest types its name and joins', async ({ browser }) => {
		const { owner, board, id } = await boardWithPostIt(browser, 'guest joins')
		const token = await makeLink(owner, board, 'guest')
		const { page, roles } = await openLink(browser, linkAddress(server, board, 'guest', token))
		await joinAs(page, 'Ada')
		await expect.poll(() => roles).toEqual(['guest'])
		await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
		await expect(page.getByTestId('board')).toBeVisible()
		await page.context().close()
		await owner.context().close()
	})

	test('The guest name is remembered', async ({ browser }) => {
		const { owner, board } = await boardWithPostIt(browser, 'guest name remembered')
		const address = linkAddress(server, board, 'guest', await makeLink(owner, board, 'guest'))
		const { page, roles } = await openLink(browser, address)
		await joinAs(page, 'Ada')
		await expect.poll(() => roles).toEqual(['guest'])
		const again = await page.context().newPage()
		await again.goto(address)
		await expect(nameField(again)).toHaveValue('Ada')
		await page.context().close()
		await owner.context().close()
	})

	test('A blank name does not join', async ({ browser }) => {
		const { owner, board } = await boardWithPostIt(browser, 'blank guest name')
		const address = linkAddress(server, board, 'guest', await makeLink(owner, board, 'guest'))
		const { page, sockets } = await openLink(browser, address)
		await nameField(page).fill('   ')
		await expect(page.getByRole('button', { name: 'Join', exact: true })).toBeDisabled()
		await page.waitForTimeout(1_000)
		expect(sockets()).toBe(0)
		await page.context().close()
		await owner.context().close()
	})

	test('A reader joins without a name', async ({ browser }) => {
		const { owner, board, id } = await boardWithPostIt(browser, 'reader joins')
		const token = await makeLink(owner, board, 'reader')
		const { page, roles } = await openLink(browser, linkAddress(server, board, 'reader', token))
		await expect.poll(() => roles).toEqual(['reader'])
		await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
		await expect(nameField(page)).toHaveCount(0)
		await page.context().close()
		await owner.context().close()
	})
})

/** The screen of a link that does not work, in English. */
const LINK_GONE = 'This link no longer works. Ask the owner of the board for a new one.'

/** A token no link of the server holds. */
const INVENTED = 'Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE'

test.describe('A link that does not work is explained', () => {
	test('An unknown link is explained', async ({ browser }) => {
		const board = uniqueBoard('unknown link')
		const { page, sockets } = await openLink(
			browser,
			linkAddress(server, board, 'reader', INVENTED),
		)
		await expect(page.getByText(LINK_GONE)).toBeVisible()
		await expect(page.getByTestId('board')).toBeHidden()
		const opened = sockets()
		await page.waitForTimeout(3_000)
		expect(sockets()).toBe(opened)
		await page.context().close()
	})
})

test.describe("A reader's board is read-only", () => {
	test("A reader's gesture changes nothing", async ({ browser }) => {
		const { owner, board, id, frames } = await boardWithPostIt(browser, 'reader gesture')
		const token = await makeLink(owner, board, 'reader')
		const { page, roles } = await openLink(browser, linkAddress(server, board, 'reader', token))
		await expect.poll(() => roles).toEqual(['reader'])
		await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
		const before = await placesOf(page)
		const seen = frames.length
		// A reader is offered no creation tool (change `page-tool-sets`): no Post-it tile, so the
		// reader tries a click and a paste of a text on the board instead.
		await expect(page.getByTestId('palette-postIt')).toHaveCount(0)
		await click(page, { x: 700, y: 300 })
		await pasteText(page, 'Idea')
		await pressEscape(page)
		await dragShapeBy(page, id, { x: 200, y: 0 })
		await page.waitForTimeout(500)
		expect(await placesOf(page)).toEqual(before)
		await expect(page.getByText('Reconnecting…')).toHaveCount(0)
		// The reader's pointer and the list of participants are presence (change `presence`), shown
		// to the owner by design; no change of the document reaches it.
		const presence = /"t":"(peers|cursor)"/
		expect(frames.slice(seen).filter((f) => !presence.test(f))).toEqual([])
		await page.context().close()
		await owner.context().close()
	})

	test('A reader still follows the changes of the owner', async ({ browser }) => {
		const board = uniqueBoard('reader follows')
		const { page: owner } = await ownerOn(browser, server, board)
		const token = await makeLink(owner, board, 'reader')
		const { page, roles } = await openLink(browser, linkAddress(server, board, 'reader', token))
		await expect.poll(() => roles).toEqual(['reader'])
		const id = await make(owner, 'postIt', { x: 400, y: 300 })
		await pressEscape(owner)
		const placed = await placesOf(owner)
		expect(placed.map((s) => s.id)).toEqual([id])
		await expect.poll(() => placesOf(page)).toEqual(placed)
		await page.context().close()
		await owner.context().close()
	})
})

/**
 * A signed-in owner on a new board of the pages named `names` (the first one the page of a new
 * board, renamed), showing the last one: the page and the board.
 */
async function boardOfPages(
	browser: import('@playwright/test').Browser,
	title: string,
	names: string[],
	locale = 'en-US',
) {
	const board = uniqueBoard(title)
	const { page, frames } = await ownerOn(browser, server, board, locale)
	await renamePage(page, await pageAt(page, 0), names[0] as string)
	for (const name of names.slice(1)) await createPage(page, name)
	await expect.poll(() => pageNames(page)).toEqual(names)
	return { owner: page, board, frames }
}

test.describe('The Share button opens the Share dialog', () => {
	test('The owner opens the Share dialog', async ({ browser }) => {
		const { owner } = await boardOfPages(browser, 'open share', ['Today', 'Target'])
		expect(await currentPage(owner)).toBe(await pageAt(owner, 1))
		await shareButton(owner).click()
		const dialog = shareDialog(owner)
		await expect(dialog).toBeVisible()
		await expect(dialog.getByRole('radio', { name: 'Guest (can edit)' })).toBeChecked()
		await expect(dialog.getByRole('radio', { name: 'Reader (view only)' })).not.toBeChecked()
		await expect(dialog.getByRole('checkbox', { name: 'Today' })).not.toBeChecked()
		await expect(dialog.getByRole('checkbox', { name: 'Target' })).toBeChecked()
		await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeVisible()
		await expect(dialog.getByRole('button', { name: 'New link' })).toBeVisible()
		await owner.context().close()
	})

	test('A guest sees no Share button', async ({ browser }) => {
		const { owner, board, id } = await boardWithPostIt(browser, 'guest no share')
		await expect(shareButton(owner)).toBeVisible()
		const token = await makeLink(owner, board, 'guest')
		const { page } = await openLink(browser, linkAddress(server, board, 'guest', token))
		await joinAs(page, 'Ada')
		await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
		await expect(page.getByRole('button', { name: 'Export' })).toBeVisible()
		await expect(shareButton(page)).toHaveCount(0)
		await page.context().close()
		await owner.context().close()
	})

	test('The focus returns to the Share button when the dialog closes', async ({ browser }) => {
		const { owner } = await boardWithPostIt(browser, 'share focus back')
		const share = owner
			.getByTestId('display-group')
			.getByRole('button', { name: 'Share', exact: true })
		await share.click()
		await expect(shareDialog(owner)).toBeVisible()
		await owner.keyboard.press('Escape')
		await expect(shareDialog(owner)).toHaveCount(0)
		await expect(share).toBeFocused()
		await owner.context().close()
	})

	test('A local document has no Share button', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(page.getByRole('button', { name: 'Export' })).toBeVisible()
		await expect(shareButton(page)).toHaveCount(0)
	})
})

test.describe('Copy link puts the link on the clipboard', () => {
	test('Copy link puts the guest link on the clipboard', async ({ browser }) => {
		const { owner, board } = await boardWithPostIt(browser, 'copy guest link')
		await shareButton(owner).click()
		const dialog = shareDialog(owner)
		await dialog.getByRole('button', { name: 'Copy link' }).click()
		await expect(dialog.getByText('Link copied')).toBeVisible()
		const copied = await lastCopy(owner)
		expect(copied).toMatch(
			new RegExp(`^${server.origin}/\\?board=${board}&guest=[A-Za-z0-9_-]{43}$`),
		)
		await owner.context().close()
	})

	test('The reader link is another address', async ({ browser }) => {
		const { owner, board } = await boardWithPostIt(browser, 'copy reader link')
		await shareButton(owner).click()
		const dialog = shareDialog(owner)
		await dialog.getByRole('button', { name: 'Copy link' }).click()
		await expect(dialog.getByText('Link copied')).toBeVisible()
		const guest = (await lastCopy(owner)) ?? ''
		await dialog.getByRole('radio', { name: 'Reader (view only)' }).check()
		await dialog.getByRole('button', { name: 'Copy link' }).click()
		await expect.poll(() => lastCopy(owner)).toContain('&reader=')
		const reader = (await lastCopy(owner)) ?? ''
		expect(reader).toMatch(
			new RegExp(`^${server.origin}/\\?board=${board}&reader=[A-Za-z0-9_-]{43}$`),
		)
		expect(reader.split('=').at(-1)).not.toBe(guest.split('=').at(-1))
		await owner.context().close()
	})

	test('Copy link is disabled without a page', async ({ browser }) => {
		const { owner } = await boardOfPages(browser, 'copy without page', ['Today', 'Target'])
		await shareButton(owner).click()
		const dialog = shareDialog(owner)
		await expect(dialog.getByRole('checkbox', { name: 'Target' })).toBeChecked()
		await dialog.getByRole('checkbox', { name: 'Target' }).uncheck()
		await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeDisabled()
		await owner.context().close()
	})

	test('The last page of a link cannot be unticked', async ({ browser }) => {
		const { owner } = await boardOfPages(browser, 'last page', ['Today', 'Target'])
		await shareButton(owner).click()
		let dialog = shareDialog(owner)
		await dialog.getByRole('button', { name: 'Copy link' }).click()
		await expect(dialog.getByText('Link copied')).toBeVisible()
		await owner.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await shareButton(owner).click()
		dialog = shareDialog(owner)
		await expect(dialog.getByRole('radio', { name: 'Guest (can edit)' })).toBeChecked()
		await expect(dialog.getByRole('checkbox', { name: 'Target' })).toBeChecked()
		await expect(dialog.getByRole('checkbox', { name: 'Target' })).toBeDisabled()
		await expect(dialog.getByRole('checkbox', { name: 'Today' })).toBeEnabled()
		await owner.context().close()
	})

	test('Ticking a page shares it with the joined guest', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'tick a page', ['Today', 'Target'])
		const today = await pageAt(owner, 0)
		const token = await makeLink(owner, board, 'guest', [today])
		const { page } = await openLink(browser, linkAddress(server, board, 'guest', token))
		await joinAs(page, 'Ada')
		await expect.poll(() => pageNames(page)).toEqual(['Today'])
		await shareButton(owner).click()
		const dialog = shareDialog(owner)
		await expect(dialog.getByRole('checkbox', { name: 'Today' })).toBeChecked()
		await dialog.getByRole('checkbox', { name: 'Target' }).check()
		await expect.poll(() => pageNames(page)).toEqual(['Today', 'Target'])
		await page.context().close()
		await owner.context().close()
	})
})

test.describe('New link stops the old one', () => {
	test("A new link ends the board of the old link's guests", async ({ browser }) => {
		const { owner, board, id } = await boardWithPostIt(browser, 'new link')
		const old = await makeLink(owner, board, 'guest')
		const { page } = await openLink(browser, linkAddress(server, board, 'guest', old))
		await joinAs(page, 'Ada')
		await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
		await shareButton(owner).click()
		const dialog = shareDialog(owner)
		await expect(dialog.getByRole('radio', { name: 'Guest (can edit)' })).toBeChecked()
		await dialog.getByRole('button', { name: 'New link' }).click()
		await expect(
			dialog.getByText('The current link will stop working. Make a new link?'),
		).toBeVisible()
		await dialog.getByRole('button', { name: 'Confirm' }).click()
		await expect.poll(() => lastCopy(owner)).toMatch(/&guest=[A-Za-z0-9_-]{43}$/)
		const copied = (await lastCopy(owner)) ?? ''
		expect(copied.split('&guest=').at(-1)).not.toBe(old)
		await expect(page.getByText(LINK_GONE)).toBeVisible()
		await expect(page.getByTestId('board')).toBeHidden()
		await page.context().close()
		await owner.context().close()
	})
})

test.describe('Sharing is not an undo step', () => {
	test('Undo after sharing undoes the gesture before', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'share undo', ['Today', 'Target'])
		const [today, target] = [await pageAt(owner, 0), await pageAt(owner, 1)]
		await makeLink(owner, board, 'guest', [target])
		const id = await make(owner, 'postIt', { x: 400, y: 300 })
		await pressEscape(owner)
		await shareButton(owner).click()
		const dialog = shareDialog(owner)
		await dialog.getByRole('checkbox', { name: 'Today' }).check()
		const both = [today, target].sort()
		await expect
			.poll(async () => [...((await readLinks(owner, board)).guest?.pages ?? [])].sort())
			.toEqual(both)
		await owner.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await undo(owner)
		await expect.poll(async () => (await placesOf(owner)).map((s) => s.id)).toEqual([])
		expect([...((await readLinks(owner, board)).guest?.pages ?? [])].sort()).toEqual(both)
		await redo(owner)
		await expect.poll(async () => (await placesOf(owner)).map((s) => s.id)).toEqual([id])
		expect([...((await readLinks(owner, board)).guest?.pages ?? [])].sort()).toEqual(both)
		await owner.context().close()
	})
})

/** A guest of the guest link of `board` sharing the pages at the places `places`, joined as Ada. */
async function guestOf(
	browser: import('@playwright/test').Browser,
	owner: import('@playwright/test').Page,
	board: string,
	places: number[],
) {
	const ids = await Promise.all(places.map((i) => pageAt(owner, i)))
	const token = await makeLink(owner, board, 'guest', ids)
	const { page, roles } = await openLink(browser, linkAddress(server, board, 'guest', token))
	await joinAs(page, 'Ada')
	await expect.poll(() => roles).toEqual(['guest'])
	return page
}

test.describe('The page list of a guest or a reader offers no page operation', () => {
	test("A guest's page list holds the shared pages only", async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'guest page list', [
			'Today',
			'Target',
			'Detail',
		])
		const guest = await guestOf(browser, owner, board, [0, 2])
		await expect.poll(() => pageNames(guest)).toEqual(['Today', 'Detail'])
		await openPageList(guest)
		const rows = pageListMenu(guest).getByRole('menuitemradio')
		await expect(rows).toHaveText(['Today', 'Detail'])
		await expect(pageActions(guest, 'Today')).toHaveCount(0)
		await expect(pageActions(guest, 'Detail')).toHaveCount(0)
		await expect(pageCreateRow(guest)).toHaveCount(0)
		await guest.context().close()
		await owner.context().close()
	})

	test('A guest switches between its shared pages', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'guest switches', [
			'Today',
			'Target',
			'Detail',
		])
		const guest = await guestOf(browser, owner, board, [0, 2])
		await expect(pageControl(guest)).toContainText('Today')
		await guest.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await guest.keyboard.press('PageDown')
		await expect(pageControl(guest)).toContainText('Detail')
		await guest.context().close()
		await owner.context().close()
	})
})

test.describe('A guest or a reader has no access to the document settings', () => {
	test('A guest sees no document settings', async ({ browser }) => {
		const { owner, board } = await boardWithPostIt(browser, 'guest settings')
		const guest = await guestOf(browser, owner, board, [0])
		await expect(guest.getByTestId('export-button')).toBeVisible()
		for (const id of ['properties-button', 'behavior-button', 'presentation-button']) {
			await expect(guest.getByTestId(id), id).toHaveCount(0)
			await expect(owner.getByTestId(id), id).toBeVisible()
		}
		await guest.context().close()
		await owner.context().close()
	})

	test('A reader sees no document settings', async ({ browser }) => {
		const { owner, board, id } = await boardWithPostIt(browser, 'reader settings')
		const token = await makeLink(owner, board, 'reader')
		const { page: reader } = await openLink(browser, linkAddress(server, board, 'reader', token))
		await expect.poll(() => shownIds(reader), { timeout: 15_000 }).toEqual([id])
		for (const button of ['properties-button', 'behavior-button', 'presentation-button']) {
			await expect(reader.getByTestId(button), button).toHaveCount(0)
			await expect(owner.getByTestId(button), button).toBeVisible()
		}
		await reader.context().close()
		await owner.context().close()
	})
})

test.describe('A participant who joined by a link never exports', () => {
	for (const kind of ['guest', 'reader'] as const) {
		test(`A ${kind} of a link cannot export`, async ({ browser }) => {
			const { owner, board, id } = await boardWithPostIt(browser, `${kind} export`)
			await expect(exportButton(owner)).toBeEnabled()
			const token = await makeLink(owner, board, kind)
			const { page } = await openLink(browser, linkAddress(server, board, kind, token))
			if (kind === 'guest') await joinAs(page, 'Ada')
			await expect.poll(() => shownIds(page), { timeout: 15_000 }).toEqual([id])
			await expect(exportButton(page)).toBeDisabled()
			await exportShortcut(page)
			// Time for a dialog the shortcut would have opened.
			await page.waitForTimeout(500)
			await expect(exportDialog(page)).toHaveCount(0)
			await page.context().close()
			await owner.context().close()
		})
	}
})

/** The words of the Share dialog in one language. */
const SHARE_WORDS = {
	en: {
		button: 'Share',
		dialog: 'Share',
		guest: 'Guest (can edit)',
		reader: 'Reader (view only)',
		pages: 'Pages shared',
		copy: 'Copy link',
		new: 'New link',
		copied: 'Link copied',
		confirm: 'The current link will stop working. Make a new link?',
	},
	fr: {
		button: 'Partager',
		dialog: 'Partager',
		guest: 'Invité (peut modifier)',
		reader: 'Lecteur (lecture seule)',
		pages: 'Pages partagées',
		copy: 'Copier le lien',
		new: 'Nouveau lien',
		copied: 'Lien copié',
		confirm: 'Le lien actuel cessera de fonctionner. Créer un nouveau lien ?',
	},
} as const

/** A signed-in owner on a new board with a Post-it, its document in `language`. */
async function ownerIn(
	browser: import('@playwright/test').Browser,
	title: string,
	language: 'en' | 'fr',
) {
	const { owner, board } = await boardWithPostIt(browser, title)
	if (language === 'fr') await chooseLanguage(owner, 'fr')
	return { owner, board }
}

test.describe('The Share dialog is named in both languages', () => {
	for (const [language, name] of [
		['en', 'The Share dialog is written in English'],
		['fr', 'The Share dialog is written in French'],
	] as const) {
		test(name, async ({ browser }) => {
			const words = SHARE_WORDS[language]
			const { owner } = await ownerIn(browser, `share words ${language}`, language)
			await owner.getByRole('button', { name: words.button, exact: true }).click()
			const dialog = owner.getByRole('dialog', { name: words.dialog })
			await expect(dialog).toBeVisible()
			await expect(dialog.getByRole('radio', { name: words.guest })).toBeVisible()
			await expect(dialog.getByRole('radio', { name: words.reader })).toBeVisible()
			await expect(dialog.getByRole('group', { name: words.pages })).toBeVisible()
			await expect(dialog.getByRole('button', { name: words.new })).toBeVisible()
			await dialog.getByRole('button', { name: words.copy }).click()
			await expect(dialog.getByText(words.copied)).toBeVisible()
			await owner.context().close()
		})
	}

	test('The confirmation of a new link is written in both languages', async ({ browser }) => {
		for (const language of ['en', 'fr'] as const) {
			const words = SHARE_WORDS[language]
			const { owner, board } = await ownerIn(browser, `confirm words ${language}`, language)
			await makeLink(owner, board, 'guest')
			await owner.getByRole('button', { name: words.button, exact: true }).click()
			const dialog = owner.getByRole('dialog', { name: words.dialog })
			await dialog.getByRole('button', { name: words.new }).click()
			await expect(dialog.getByText(words.confirm)).toBeVisible()
			await owner.context().close()
		}
	})
})

test.describe('The screens of a link are named in both languages', () => {
	test('The name screen is written in both languages', async ({ browser }) => {
		const { owner, board } = await boardWithPostIt(browser, 'name screen words')
		const address = linkAddress(server, board, 'guest', await makeLink(owner, board, 'guest'))
		for (const [locale, title, field, button] of [
			['en-US', 'Join the board', 'Your name', 'Join'],
			['fr-FR', 'Rejoindre le tableau', 'Votre nom', 'Rejoindre'],
		] as const) {
			const { page } = await openLink(browser, address, locale)
			await expect(page.getByRole('heading', { name: title })).toBeVisible()
			await expect(page.getByRole('textbox', { name: field })).toBeVisible()
			await expect(page.getByRole('button', { name: button, exact: true })).toBeVisible()
			await page.context().close()
		}
		await owner.context().close()
	})

	test('The screen of a link that no longer works is written in both languages', async ({
		browser,
	}) => {
		const board = uniqueBoard('link screen words')
		for (const [locale, text] of [
			['en-US', LINK_GONE],
			['fr-FR', 'Ce lien ne fonctionne plus. Demandez-en un nouveau au propriétaire du tableau.'],
		] as const) {
			const { page } = await openLink(
				browser,
				linkAddress(server, board, 'reader', INVENTED),
				locale,
			)
			await expect(page.getByText(text)).toBeVisible()
			await page.context().close()
		}
	})
})
