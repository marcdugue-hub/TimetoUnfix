import { type Browser, expect, type Locator, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { boardTitled, callServer, onDocuments, row, rowAction, section } from './helpers/documents'
import type { TestOwner } from './helpers/owners'
import { templateRow, templateTitled } from './helpers/templates'

/**
 * The documents page restyled on the tokens (change `themed-documents-page`, decision 0138): the
 * fake provider and a signed-in server of their own, whitelisted owners of their own (one per
 * test, so that each test sees only its own boards), a window of 1280 by 800 pixels. Colours are
 * read through `getComputedStyle` as `rgb()` strings, positions through `boundingBox()`.
 */
const OWNERS: readonly string[] = Array.from(
	{ length: 12 },
	(_, i) => `themed-doc-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [...OWNERS])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** `who` on the documents page in a window of 1280 by 800, after `prepare` ran on it, reloaded. */
async function openPage(
	browser: Browser,
	who: TestOwner,
	prepare: (page: Page) => Promise<void> = async () => {},
): Promise<Page> {
	const page = await onDocuments(browser, server, who)
	await page.setViewportSize({ width: 1280, height: 800 })
	await prepare(page)
	await page.reload()
	await expect(page.getByTestId('documents-list')).toBeVisible()
	return page
}

/** The computed value of the CSS property `property` of `locator`. */
function computed(locator: Locator, property: string): Promise<string> {
	return locator.evaluate(
		(element, name) => getComputedStyle(element).getPropertyValue(name),
		property,
	)
}

/** The button named `name` (exact) inside `scope`. */
function button(scope: Page | Locator, name: string): Locator {
	return scope.getByRole('button', { name, exact: true })
}

/** The box of `locator`, which must be shown. */
async function box(locator: Locator) {
	const found = await locator.boundingBox()
	if (found === null) throw new Error('no box')
	return found
}

/** Makes a board "Plan" and a board "Old" moved to the trash, through the server. */
async function planAndOld(page: Page): Promise<void> {
	await boardTitled(page, 'Plan')
	const old = await boardTitled(page, 'Old')
	expect((await callServer(page, 'DELETE', `/board/${old}`)).status).toBe(204)
}

/** The vertical centre of `locator`. */
async function middle(locator: Locator): Promise<number> {
	const found = await box(locator)
	return found.y + found.height / 2
}

/** Checks that `items` sit left to right in this order, centred on the line of `items[0]`. */
async function oneLine(items: Locator[]): Promise<void> {
	const centre = await middle(items[0] as Locator)
	let left = Number.NEGATIVE_INFINITY
	for (const item of items) {
		expect(Math.abs((await middle(item)) - centre)).toBeLessThanOrEqual(2)
		const x = (await box(item)).x
		expect(x).toBeGreaterThan(left)
		left = x
	}
}

/** Checks that the right edge of `last` is at the right end of `line`, within its padding. */
async function atRightEnd(line: Locator, last: Locator): Promise<void> {
	const outer = await box(line)
	const inner = await box(last)
	const padding = Number.parseFloat(await computed(line, 'padding-right'))
	expect(outer.x + outer.width - (inner.x + inner.width)).toBeLessThanOrEqual(padding + 1)
}

/** Checks that `locator` has a 1px solid border of the colour `colour` (an `rgb()` string). */
async function border(locator: Locator, colour: string): Promise<void> {
	expect(await computed(locator, 'border-top-width')).toBe('1px')
	expect(await computed(locator, 'border-top-style')).toBe('solid')
	expect(await computed(locator, 'border-top-color')).toBe(colour)
}

test.describe('The documents page shows each board as a row', () => {
	test('A board row holds its title, its date and its actions on one line', async ({ browser }) => {
		const page = await openPage(browser, owner(1), planAndOld)
		const plan = row(page, 'My boards', 'Plan')
		const more = button(plan, 'More actions for Plan')
		const planDate = plan.locator('.documents-date')
		expect(await computed(planDate, 'color')).toBe('rgb(107, 107, 112)')
		// The preview first (change `board-thumbnails`): the placeholder of a board never opened.
		const preview = plan.getByTestId('board-preview-empty')
		const shown = await box(preview)
		expect([Math.round(shown.width), Math.round(shown.height)]).toEqual([64, 40])
		await oneLine([
			plan.getByTestId('board-preview'),
			plan.getByTestId('board-title'),
			planDate,
			more,
		])
		await atRightEnd(plan, more)
		expect((await box(plan)).height).toBeLessThanOrEqual(56)
		await expect(plan.getByRole('button')).toHaveCount(1)
		const old = row(page, 'Trash', 'Old')
		await expect(old.getByTestId('board-preview')).toHaveCount(0)
		const oldActions = [button(old, 'Restore'), button(old, 'Delete forever')]
		await oneLine([old.getByTestId('board-title'), old.locator('.documents-date'), ...oldActions])
		await atRightEnd(old, button(old, 'Delete forever'))
		for (const action of [more, ...oldActions]) {
			expect(await computed(action, 'background-color')).toBe('rgb(255, 255, 255)')
		}
		await border(more, 'rgb(138, 138, 138)')
		await border(button(old, 'Restore'), 'rgb(138, 138, 138)')
		await page.context().close()
	})
})

test.describe('The documents page sets its primary and destructive actions apart', () => {
	test('New board and Import a board lead the page', async ({ browser }) => {
		const page = await openPage(browser, owner(0), async (p) => {
			await boardTitled(p, 'Plan')
		})
		const create = button(page, 'New board')
		const importing = button(page, 'Import a board')
		expect(await computed(create, 'background-color')).toBe('rgb(11, 87, 208)')
		expect(await computed(create, 'color')).toBe('rgb(255, 255, 255)')
		expect(await computed(importing, 'background-color')).toBe('rgb(255, 255, 255)')
		expect(await computed(importing, 'border-top-width')).toBe('1px')
		expect(await computed(importing, 'border-top-style')).toBe('solid')
		expect(await computed(importing, 'border-top-color')).toBe('rgb(138, 138, 138)')
		expect(await computed(importing, 'color')).toBe('rgb(26, 26, 26)')
		const fromTemplate = button(page, 'New board from template')
		expect(await computed(fromTemplate, 'background-color')).toBe('rgb(255, 255, 255)')
		expect(await computed(fromTemplate, 'border-top-width')).toBe('1px')
		expect(await computed(fromTemplate, 'border-top-style')).toBe('solid')
		expect(await computed(fromTemplate, 'border-top-color')).toBe('rgb(138, 138, 138)')
		expect(await computed(fromTemplate, 'color')).toBe('rgb(26, 26, 26)')
		const newFolder = button(page, 'New folder')
		expect(await computed(newFolder, 'background-color')).toBe('rgb(255, 255, 255)')
		expect(await computed(newFolder, 'border-top-width')).toBe('1px')
		expect(await computed(newFolder, 'border-top-style')).toBe('solid')
		expect(await computed(newFolder, 'border-top-color')).toBe('rgb(138, 138, 138)')
		expect(await computed(newFolder, 'color')).toBe('rgb(26, 26, 26)')
		// New board from template comes right after Import a board, New folder right after it.
		const order = await section(page, 'My boards')
			.getByRole('button')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim() ?? ''))
		expect(order[order.indexOf('Import a board') + 1]).toBe('New board from template')
		expect(order[order.indexOf('New board from template') + 1]).toBe('New folder')
		// The four inside the card My boards, below its heading and above the row of Plan.
		const mine = section(page, 'My boards')
		await expect(button(mine, 'New board')).toBeVisible()
		await expect(button(mine, 'Import a board')).toBeVisible()
		await expect(button(mine, 'New board from template')).toBeVisible()
		await expect(button(mine, 'New folder')).toBeVisible()
		const heading = await box(mine.getByRole('heading', { name: 'My boards' }))
		const plan = await box(row(page, 'My boards', 'Plan'))
		for (const control of [create, importing, fromTemplate, newFolder]) {
			const at = await box(control)
			expect(at.y).toBeGreaterThanOrEqual(heading.y + heading.height)
			expect(at.y + at.height).toBeLessThanOrEqual(plan.y)
		}
		await page.context().close()
	})

	test('New template leads the Templates card', async ({ browser }) => {
		const page = await openPage(browser, owner(8), async (p) => {
			await templateTitled(p, 'Crews')
		})
		const card = section(page, 'Templates')
		const create = button(card, 'New template')
		expect(await computed(create, 'background-color')).toBe('rgb(11, 87, 208)')
		expect(await computed(create, 'color')).toBe('rgb(255, 255, 255)')
		const heading = await box(card.getByRole('heading', { name: 'Templates' }))
		const crews = await box(templateRow(page, 'Crews'))
		const at = await box(create)
		expect(at.y).toBeGreaterThanOrEqual(heading.y + heading.height)
		expect(at.y + at.height).toBeLessThanOrEqual(crews.y)
		await page.context().close()
	})

	test('The deletion of a template wears the danger colour', async ({ browser }) => {
		const page = await openPage(browser, owner(9), async (p) => {
			await templateTitled(p, 'Crews')
		})
		const danger = 'rgb(179, 38, 30)'
		await button(templateRow(page, 'Crews'), 'More actions for Crews').click()
		const menu = page.getByRole('menu', { name: 'More actions for Crews' })
		const kinds = await menu.evaluate((element) =>
			Array.from(element.children).map((child) =>
				child.getAttribute('role') === 'separator' ? '-' : (child.textContent ?? '').trim(),
			),
		)
		expect(kinds.slice(-2)).toEqual(['-', 'Delete'])
		const del = menu.getByRole('menuitem', { name: 'Delete' })
		expect(await computed(del, 'color')).toBe(danger)
		await del.click()
		const dialog = page.getByRole('dialog', { name: 'Delete this template?' })
		await expect(dialog).toBeVisible()
		const confirm = button(dialog, 'Delete')
		expect([
			await computed(confirm, 'color'),
			await computed(confirm, 'background-color'),
		]).toContain(danger)
		expect(await computed(button(dialog, 'Cancel'), 'color')).toBe('rgb(26, 26, 26)')
		await page.context().close()
	})

	test('The deletion of a folder wears the danger colour', async ({ browser }) => {
		const page = await openPage(browser, owner(10), async (p) => {
			expect((await callServer(p, 'POST', '/folders', { name: 'Clients' })).status).toBe(200)
		})
		const danger = 'rgb(179, 38, 30)'
		await button(section(page, 'My boards'), 'More actions for folder Clients').click()
		const menu = page.getByRole('menu', { name: 'More actions for folder Clients' })
		const kinds = await menu.evaluate((element) =>
			Array.from(element.children).map((child) =>
				child.getAttribute('role') === 'separator' ? '-' : (child.textContent ?? '').trim(),
			),
		)
		expect(kinds).toEqual(['Rename', '-', 'Delete'])
		expect(await computed(menu.getByRole('menuitem', { name: 'Rename' }), 'color')).toBe(
			'rgb(26, 26, 26)',
		)
		const del = menu.getByRole('menuitem', { name: 'Delete' })
		expect(await computed(del, 'color')).toBe(danger)
		await del.click()
		const dialog = page.getByRole('dialog', { name: 'Delete this folder?' })
		await expect(dialog).toBeVisible()
		const confirm = button(dialog, 'Delete')
		expect([
			await computed(confirm, 'color'),
			await computed(confirm, 'background-color'),
		]).toContain(danger)
		expect(await computed(button(dialog, 'Cancel'), 'color')).toBe('rgb(26, 26, 26)')
		await page.context().close()
	})

	test('Delete is set apart at the end of a board row', async ({ browser }) => {
		const page = await openPage(browser, owner(2), async (p) => {
			await boardTitled(p, 'Plan')
		})
		const plan = row(page, 'My boards', 'Plan')
		await button(plan, 'More actions for Plan').click()
		const menu = page.getByRole('menu', { name: 'More actions for Plan' })
		const items = menu.getByRole('menuitem')
		await expect(items).toHaveText([
			'Rename',
			'Duplicate',
			'Share',
			'Versions',
			'Download',
			'Move to',
			'Delete',
		])
		// One separator, between Move to and Delete: the other items follow one another.
		const kinds = await menu.evaluate((element) =>
			Array.from(element.children).map((child) =>
				child.getAttribute('role') === 'separator' ? '-' : (child.textContent ?? '').trim(),
			),
		)
		expect(kinds).toEqual([
			'Rename',
			'Duplicate',
			'Share',
			'Versions',
			'Download',
			'Move to',
			'-',
			'Delete',
		])
		const separator = await box(menu.getByRole('separator'))
		const moveTo = await box(items.nth(5))
		const del = await box(items.nth(6))
		expect(separator.y).toBeGreaterThanOrEqual(moveTo.y + moveTo.height - 1)
		expect(separator.y + separator.height).toBeLessThanOrEqual(del.y + 1)
		await page.context().close()
	})

	test('The destructive actions wear the danger colour', async ({ browser }) => {
		const page = await openPage(browser, owner(3), planAndOld)
		const danger = 'rgb(179, 38, 30)'
		const text = 'rgb(26, 26, 26)'
		/** Checks that `locator` wears the danger colour: its text or background, and its border. */
		const wearsDanger = async (locator: Locator) => {
			const colours = [
				await computed(locator, 'color'),
				await computed(locator, 'background-color'),
			]
			expect(colours).toContain(danger)
			expect(await computed(locator, 'border-top-color')).toBe(danger)
		}
		const plan = row(page, 'My boards', 'Plan')
		const old = row(page, 'Trash', 'Old')
		const more = button(plan, 'More actions for Plan')
		const menu = page.getByRole('menu', { name: 'More actions for Plan' })
		await more.click()
		expect(await computed(menu.getByRole('menuitem', { name: 'Delete' }), 'color')).toBe(danger)
		expect(await computed(menu.getByRole('menuitem', { name: 'Rename' }), 'color')).toBe(text)
		await more.click()
		await expect(menu).toHaveCount(0)
		await wearsDanger(button(old, 'Delete forever'))
		const account = section(page, 'Account')
		await wearsDanger(button(account, 'Delete my account'))
		expect(await computed(more, 'color')).toBe(text)
		expect(await computed(button(old, 'Restore'), 'color')).toBe(text)
		await button(account, 'Delete my account').click()
		const dialog = page.getByRole('dialog', { name: 'Delete your account?' })
		await expect(dialog).toBeVisible()
		await wearsDanger(button(dialog, 'Delete my account'))
		expect(await computed(button(dialog, 'Cancel'), 'color')).toBe(text)
		await button(dialog, 'Cancel').click()
		await expect(dialog).toBeHidden()
		await page.context().close()
	})
})

test.describe('The documents page and its dialogs wear the tokens', () => {
	test('The board sections are cards on the page background', async ({ browser }) => {
		const page = await openPage(browser, owner(4), async (p) => {
			await boardTitled(p, 'Plan')
		})
		expect(await computed(page.getByTestId('documents-page'), 'background-color')).toBe(
			'rgb(244, 244, 244)',
		)
		for (const name of ['My boards', 'Templates', 'Account']) {
			const card = section(page, name)
			expect(await computed(card, 'background-color')).toBe('rgb(255, 255, 255)')
			await border(card, 'rgb(208, 208, 208)')
			expect(await computed(card, 'border-top-left-radius')).toBe('8px')
		}
		await page.context().close()
	})

	test('The dialogs of the documents page use the buttons of the page', async ({ browser }) => {
		const page = await openPage(browser, owner(5), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await (await rowAction(page, row(page, 'My boards', 'Plan'), 'Versions')).click()
		const versions = page.getByTestId('versions-dialog')
		const create = button(versions, 'Create a version')
		await create.click()
		await expect(versions).toContainText('Version created.')
		const restore = versions
			.getByRole('listitem')
			.filter({ hasText: 'Created by hand' })
			.getByRole('button', { name: 'Restore' })
		await expect(restore).toBeVisible()
		expect(await computed(create, 'background-color')).toBe('rgb(11, 87, 208)')
		expect(await computed(create, 'color')).toBe('rgb(255, 255, 255)')
		expect(await computed(restore, 'background-color')).toBe('rgb(255, 255, 255)')
		await border(restore, 'rgb(138, 138, 138)')
		await page.keyboard.press('Escape')
		await expect(versions).toBeHidden()
		await button(section(page, 'Account'), 'Delete my account').click()
		const deletion = page.getByRole('dialog', { name: 'Delete your account?' })
		const cancel = button(deletion, 'Cancel')
		await expect(cancel).toBeVisible()
		expect(await computed(cancel, 'background-color')).toBe('rgb(255, 255, 255)')
		await border(cancel, 'rgb(138, 138, 138)')
		await cancel.click()
		await page.context().close()
	})

	test('A button of the documents page focused from the keyboard shows the focus ring', async ({
		browser,
	}) => {
		const page = await openPage(browser, owner(6), async (p) => {
			await boardTitled(p, 'Plan')
		})
		/** Presses Tab until `target` has the focus, at most 40 times. */
		const tabTo = async (target: Locator) => {
			for (let i = 0; i < 40; i++) {
				if (await target.evaluate((element) => element === document.activeElement)) return
				await page.keyboard.press('Tab')
			}
			await expect(target).toBeFocused()
		}
		for (const target of [
			button(page, 'New board'),
			button(row(page, 'My boards', 'Plan'), 'More actions for Plan'),
		]) {
			await tabTo(target)
			expect(await computed(target, 'outline-style')).toBe('solid')
			expect(await computed(target, 'outline-width')).toBe('2px')
			expect(await computed(target, 'outline-color')).toBe('rgb(11, 87, 208)')
		}
		await page.context().close()
	})

	test('The More menu wears the tokens', async ({ browser }) => {
		const page = await openPage(browser, owner(7), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await button(row(page, 'My boards', 'Plan'), 'More actions for Plan').click()
		const menu = page.getByRole('menu', { name: 'More actions for Plan' })
		await expect(menu).toBeVisible()
		expect(await computed(menu, 'background-color')).toBe('rgb(255, 255, 255)')
		await border(menu, 'rgb(208, 208, 208)')
		expect(await computed(menu, 'border-top-left-radius')).toBe('6px')
		expect(await computed(menu.getByRole('separator'), 'background-color')).toBe(
			'rgb(224, 224, 224)',
		)
		expect(await computed(menu.getByRole('menuitem', { name: 'Rename' }), 'color')).toBe(
			'rgb(26, 26, 26)',
		)
		await page.context().close()
	})

	test('An item of the More menu focused from the keyboard shows the focus ring', async ({
		browser,
	}) => {
		const page = await openPage(browser, owner(8), async (p) => {
			await boardTitled(p, 'Plan')
		})
		await button(row(page, 'My boards', 'Plan'), 'More actions for Plan').focus()
		await page.keyboard.press('Enter')
		await page.keyboard.press('ArrowDown')
		const item = page
			.getByRole('menu', { name: 'More actions for Plan' })
			.getByRole('menuitem', { name: 'Duplicate' })
		await expect(item).toBeFocused()
		expect(await computed(item, 'outline-style')).toBe('solid')
		expect(await computed(item, 'outline-width')).toBe('2px')
		expect(await computed(item, 'outline-color')).toBe('rgb(11, 87, 208)')
		await page.context().close()
	})
})
