import { expect, type Page, test } from '@playwright/test'
import { make, pressEscape, readDocument, selectedIds, toScreen } from './helpers'
import { idsOf, joinBoard, leave, uniqueBoard } from './helpers/participants'
import { patches } from './helpers/patches'

/**
 * Spec `stacking-order` (change `board-context-menu`): the menus of a read-only board. The e2e
 * config starts the server; each `test.describe` is a requirement, each test one of its scenarios.
 */

test.use({ locale: 'en-US' })

const menu = (page: Page) => page.getByTestId('context-menu')

/** The entries of the open menu in order: the id of each item, `|` for a separator. */
async function entries(page: Page): Promise<string[]> {
	return menu(page)
		.locator('[role="menuitem"], [role="separator"]')
		.evaluateAll((els) =>
			els.map((el) =>
				el.getAttribute('role') === 'separator'
					? '|'
					: (el.getAttribute('data-testid') ?? '').replace('context-menu-', ''),
			),
		)
}

/** An owner page holding one Post-it and a reader page on the same board: the Post-it's center. */
async function ownerAndReader(
	browser: import('@playwright/test').Browser,
	title: string,
): Promise<{ owner: Page; reader: Page; center: { x: number; y: number } }> {
	const board = uniqueBoard(title)
	const owner = await joinBoard(browser, board, { role: 'owner' })
	await make(owner, 'postIt', { x: 300, y: 300 })
	await pressEscape(owner)
	// The owner lets go of the Post-it, which its selection holds (spec `presence`): the reader may
	// select it.
	await pressEscape(owner)
	await expect.poll(() => selectedIds(owner)).toEqual([])
	const reader = await joinBoard(browser, board, { role: 'reader' })
	await expect.poll(async () => (await idsOf(reader)).length).toBe(1)
	const shape = (await readDocument(reader)).shapes[0]
	if (!shape) throw new Error('no Post-it')
	return { owner, reader, center: { x: shape.x + shape.w / 2, y: shape.y + shape.h / 2 } }
}

/** A right click at a document point. */
async function rightClick(page: Page, at: { x: number; y: number }): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.click(s.x, s.y, { button: 'right' })
}

test.describe('A read-only board shows only the menu items that change nothing', () => {
	test("A reader's menu of the selection holds Copy only", async ({ browser }) => {
		const { owner, reader, center } = await ownerAndReader(browser, 'reader menu')
		await rightClick(reader, center)
		await expect(menu(reader)).toBeVisible()
		expect(await entries(reader)).toEqual(['copy'])
		await leave([owner, reader])
	})

	test("A reader's board menu holds the view items", async ({ browser }) => {
		const { owner, reader } = await ownerAndReader(browser, 'reader board menu')
		await rightClick(reader, { x: 900, y: 600 })
		await expect(menu(reader)).toBeVisible()
		expect(await entries(reader)).toEqual(['selectAll', 'fitContent', 'zoomReset'])
		await leave([owner, reader])
	})

	test('A reader copies from the menu', async ({ browser }) => {
		const { owner, reader, center } = await ownerAndReader(browser, 'reader copy')
		await reader.context().grantPermissions(['clipboard-read', 'clipboard-write'])
		await reader.evaluate(() => navigator.clipboard.writeText('before'))
		const ownerDocument = await readDocument(owner)
		const received = (await patches(owner)).length
		await rightClick(reader, center)
		await reader.getByTestId('context-menu-copy').click()
		await expect(menu(reader)).toHaveCount(0)
		await expect
			.poll(async () => {
				const text = await reader.evaluate(() => navigator.clipboard.readText())
				try {
					return (JSON.parse(text) as { shapes?: { kind: string }[] }).shapes?.map((s) => s.kind)
				} catch {
					return null
				}
			})
			.toEqual(['postIt'])
		await owner.waitForTimeout(300)
		expect((await patches(owner)).length).toBe(received)
		expect(await readDocument(owner)).toEqual(ownerDocument)
		await leave([owner, reader])
	})
})
