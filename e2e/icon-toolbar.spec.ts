import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	base,
	buildTtufx,
	click,
	drag,
	editingId,
	editorText,
	openEditor,
	openFile,
	openFileRefused,
	postIt,
	pressEscape,
	pressedTools,
	readDocument,
	readShape,
	readShapes,
	readTtufx,
	saveFile,
	seed,
	selectedIds,
	toScreen,
} from './helpers'

const KINDS = [
	'base',
	'baseStronglyAligned',
	'baseLooselyAligned',
	'baseFullySegregated',
	'forumBusinessModel',
	'forumChannel',
	'forumCustomerJourney',
	'forumFunctional',
	'forumMarket',
	'forumOrganizational',
	'forumProduct',
	'forumRegional',
	'forumSeasonal',
	'forumTechnological',
	'turf',
	'crewBar',
	'crewGovernance',
	'crewPlatform',
	'crewFacilitation',
	'crewExperience',
	'crewPartnership',
	'crewCapability',
	'avatar',
	'postIt',
	'text',
]

const tile = (page: Page, kind: string) => page.getByTestId(`palette-${kind}`)
const tiles = (page: Page) => page.getByTestId('palette').locator('button')
const toolbarButtons = (page: Page) => page.getByTestId('toolbar').locator('button')
const languageButton = (page: Page) => page.getByTestId('language-button')
const baseSwitch = (page: Page) => page.getByTestId('non-overlap-switch')
const memberSwitch = (page: Page) => page.getByTestId('member-resize-switch')
const scaleSwitch = (page: Page) => page.getByTestId('scale-members-switch')
const shadowsSwitch = (page: Page) => page.getByTestId('shadows-switch')
const tooltip = (page: Page) => page.getByRole('tooltip')

async function chooseLanguage(page: Page, name: string): Promise<void> {
	await languageButton(page).click()
	await page.getByRole('menuitemradio', { name }).click()
}

/** What a switch looks like: its drawing, with no word. */
const drawing = (button: Locator) => button.evaluate((n) => n.innerHTML)

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The toolbar shows icons, not text', () => {
	test('No button shows text', async ({ page }) => {
		for (const buttons of [toolbarButtons(page), tiles(page)]) {
			const texts = await buttons.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim()))
			expect(texts.length).toBeGreaterThan(0)
			expect(texts.every((t) => t === '')).toBe(true)
		}
	})

	test('Every button has a name', async ({ page }) => {
		const names = await page
			.locator('[data-testid="toolbar"] button, [data-testid="palette"] button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''))
		expect(names).toHaveLength(7 + 25)
		expect(names.every((n) => n.trim() !== '')).toBe(true)
		await expect(page.getByRole('button', { name: 'Open', exact: true })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
		const switches = page.getByRole('switch')
		await expect(switches).toHaveCount(4)
		const labels = await switches.evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('aria-label')),
		)
		expect(new Set(labels).size).toBe(4)
	})

	test('The names follow the language', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const page = await context.newPage()
		await openEditor(page)
		await expect(page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Ouvrir')
		await chooseLanguage(page, 'English')
		await expect(page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Open')
		await expect(page.getByTestId('save-button')).toHaveAttribute('aria-label', 'Save')
		await expect(baseSwitch(page)).toHaveAttribute('aria-label', 'Bases do not overlap')
		await expect(memberSwitch(page)).toHaveAttribute('aria-label', 'Resizing stops at other Bases')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-label', 'Scale members with the Base')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-label', 'Shapes cast a shadow')
		await expect(languageButton(page)).toHaveAttribute('aria-label', 'Language')
		await page.getByTestId('save-button').hover()
		await expect(tooltip(page)).toHaveText('Save')
		await context.close()
	})

	test('A tooltip shows on rest', async ({ page }) => {
		await expect(tooltip(page)).toHaveCount(0)
		await page.getByTestId('save-button').hover()
		await expect(tooltip(page)).toBeVisible()
		await expect(tooltip(page)).toHaveText('Save')
		await page.mouse.move(700, 500)
		await expect(tooltip(page)).toHaveCount(0)
	})

	test('A tooltip shows on keyboard focus', async ({ page }) => {
		let focused = ''
		for (let i = 0; i < 60 && !focused.startsWith('palette-'); i++) {
			await page.keyboard.press('Tab')
			focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')
		}
		expect(focused).toMatch(/^palette-/)
		const name = await page.getByTestId(focused).getAttribute('aria-label')
		await expect(tooltip(page)).toBeVisible()
		await expect(tooltip(page)).toHaveText(name ?? 'no name')
	})

	test('A button works with the keyboard', async ({ page }) => {
		await tile(page, 'turf').focus()
		await page.keyboard.press('Enter')
		expect(await pressedTools(page)).toEqual(['turf'])
	})

	test('A refused file still shows its message', async ({ page }) => {
		await openFileRefused(page, buildTtufx({ omit: ['document.json'] }))
		await expect(page.getByRole('alert')).toHaveText(/not a valid document/)
	})
})

test.describe('The palette is a side panel of tiles grouped by family', () => {
	test('The palette lists every kind in groups', async ({ page }) => {
		const keys = await tiles(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '')),
		)
		expect(keys).toEqual(KINDS)
		for (const [family, count] of [
			['base', 4],
			['forum', 10],
			['turf', 1],
			['crew', 7],
			['person', 1],
			['note', 2],
		] as const) {
			await expect(page.getByTestId(`palette-group-${family}`).locator('button')).toHaveCount(count)
		}
	})

	test('The palette sits on the left, below the toolbar', async ({ page }) => {
		const palette = await page.getByTestId('palette').boundingBox()
		const toolbar = await page.getByTestId('toolbar').boundingBox()
		const board = await page.getByTestId('board').boundingBox()
		if (!palette || !toolbar || !board) throw new Error('not drawn')
		expect(palette.x - board.x).toBeLessThan(24)
		expect(palette.y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height)
	})

	test('The palette uses two columns', async ({ page }) => {
		const xs = await page
			.getByTestId('palette-group-forum')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().x)))
		expect(new Set(xs).size).toBe(2)
	})

	test('The palette scrolls in a short window', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 })
		const toolbarBefore = await page.getByTestId('toolbar').boundingBox()
		const palette = page.getByTestId('palette')
		expect(await palette.evaluate((n) => n.scrollHeight > n.clientHeight)).toBe(true)
		await tile(page, 'postIt').scrollIntoViewIfNeeded()
		const last = await tile(page, 'postIt').boundingBox()
		expect(last && last.y + last.height <= 400).toBe(true)
		await tile(page, 'postIt').click()
		expect(await pressedTools(page)).toEqual(['postIt'])
		expect(await page.getByTestId('toolbar').boundingBox()).toEqual(toolbarBefore)
	})

	test('Pressing a tile arms its tool', async ({ page }) => {
		await tile(page, 'crewGovernance').click()
		expect(await pressedTools(page)).toEqual(['crewGovernance'])
	})

	test('A click creates the shape of the armed tile', async ({ page }) => {
		await tile(page, 'baseStronglyAligned').click()
		await click(page, { x: 640, y: 360 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['baseStronglyAligned'])
		expect(await pressedTools(page)).toEqual([])
	})

	test('The avatar tile arms the avatar tool', async ({ page }) => {
		await tile(page, 'avatar').click()
		expect(await pressedTools(page)).toEqual(['avatar'])
	})

	test('Pressing another tile replaces the tool', async ({ page }) => {
		await tile(page, 'crewPlatform').click()
		await tile(page, 'forumMarket').click()
		expect(await pressedTools(page)).toEqual(['forumMarket'])
	})

	test('Escape disarms the tile', async ({ page }) => {
		await tile(page, 'turf').click()
		await pressEscape(page)
		expect(await pressedTools(page)).toEqual([])
		await click(page, { x: 640, y: 360 })
		expect(await readShapes(page)).toEqual([])
	})

	test('A tile leaves the edit mode', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 500, 200, 200, 200, 'Plan')] })
		const at = await toScreen(page, { x: 600, y: 300 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await tile(page, 'turf').click()
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plan')
		expect(await pressedTools(page)).toEqual(['turf'])
	})
})

test.describe('A tile looks like its shape', () => {
	const body = (page: Page, kind: string) => tile(page, kind).locator('[data-part="body"]')

	test('A Crew tile has the fill of its type', async ({ page }) => {
		await expect(body(page, 'crewCapability')).toHaveAttribute('fill', '#fa5a5a')
		await expect(body(page, 'crewFacilitation')).toHaveAttribute('fill', '#715afa')
		await expect(body(page, 'crewCapability')).toHaveAttribute('stroke', '#000')
		await expect(tile(page, 'crewCapability').locator('[data-part="icon"]')).toHaveCount(1)
	})

	test('A Base tile shows the outline of its type', async ({ page }) => {
		await expect(body(page, 'base')).not.toHaveAttribute('stroke-dasharray', /./)
		await expect(body(page, 'baseFullySegregated')).toHaveAttribute('stroke-dasharray', /./)
		expect(await body(page, 'base').evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
		await expect(tile(page, 'base').locator('[data-part="icon"]')).toHaveCount(1)
	})

	test('The Base tiles differ', async ({ page }) => {
		const drawings = await Promise.all(
			KINDS.slice(0, 4).map((k) => tile(page, k).evaluate((n) => n.innerHTML)),
		)
		expect(new Set(drawings).size).toBe(4)
	})

	test('A Forum tile shows the rim of its type', async ({ page }) => {
		await expect(tile(page, 'forumRegional').locator('[data-part="card"]')).toHaveAttribute(
			'fill',
			'#fff',
		)
		await expect(tile(page, 'forumRegional').locator('[data-part="rim"]')).toHaveAttribute(
			'stroke',
			'#c3fdbb',
		)
	})

	test('The Forum tiles differ', async ({ page }) => {
		const drawings = await Promise.all(
			KINDS.slice(4, 14).map((k) => tile(page, k).evaluate((n) => n.innerHTML)),
		)
		expect(new Set(drawings).size).toBe(10)
	})
})

test.describe('The toolbar commands keep their behavior', () => {
	test('Save still downloads the document', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const saved = await saveFile(page)
		expect(saved.name).toMatch(/\.ttufx$/)
		expect(readTtufx(saved.bytes).document.shapes).toEqual([
			expect.objectContaining({ id: 'A', kind: 'base' }),
		])
	})

	test('Open still loads a file', async ({ page }) => {
		const document = { shapes: [base('Z', 300, 300)] }
		const opened = await openFile(page, buildTtufx({ document }))
		expect((await readDocument(opened)).shapes.map((s) => s.id)).toEqual(['Z'])
	})

	test('The switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(baseSwitch(page))
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await baseSwitch(page).click()
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(baseSwitch(page))).not.toBe(before)
		expect(((await baseSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The switch still turns the rule off', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), base('B', 500, 100)] })
		await baseSwitch(page).click()
		await drag(page, { x: 100, y: 200 }, { x: 600, y: 200 })
		expect((await readShape(page, 'A')).x).toBe(600)
		expect((await readDocument(page)).settings?.nonOverlap).toBe(false)
	})

	test('The member resize switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(memberSwitch(page))
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await memberSwitch(page).click()
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(memberSwitch(page))).not.toBe(before)
		expect(((await memberSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The member scaling switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(scaleSwitch(page))
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await scaleSwitch(page).click()
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(scaleSwitch(page))).not.toBe(before)
		expect(((await scaleSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The shadows switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(shadowsSwitch(page))
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await shadowsSwitch(page).click()
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(shadowsSwitch(page))).not.toBe(before)
		expect(((await shadowsSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The member scaling switch turns the rule off', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{ id: 'L', kind: 'crewPlatform', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
			],
		})
		await scaleSwitch(page).click()
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
		// Select the Base, then resize it: the Crew stays where it is.
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 300, h: 250 })
		expect(await readShape(page, 'L')).toMatchObject({ x: 150, y: 150, w: 100, h: 40 })
		expect((await readDocument(page)).settings?.scaleMembers).toBe(false)
	})

	test('The two switches are two controls', async ({ page }) => {
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		const names = await Promise.all(
			[baseSwitch(page), memberSwitch(page)].map((s) => s.getAttribute('aria-label')),
		)
		expect(names[0]).not.toBe(names[1])
		expect(await drawing(baseSwitch(page))).not.toBe(await drawing(memberSwitch(page)))
		await memberSwitch(page).click()
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'false')
	})

	test('The three switches are three controls', async ({ page }) => {
		const switches = [baseSwitch(page), memberSwitch(page), scaleSwitch(page)]
		for (const s of switches) await expect(s).toHaveAttribute('aria-checked', 'true')
		const names = await Promise.all(switches.map((s) => s.getAttribute('aria-label')))
		const drawings = await Promise.all(switches.map((s) => drawing(s)))
		expect(new Set(names).size).toBe(3)
		expect(new Set(drawings).size).toBe(3)
		await scaleSwitch(page).click()
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
	})

	test('The four switches are four controls', async ({ page }) => {
		const switches = [baseSwitch(page), memberSwitch(page), scaleSwitch(page), shadowsSwitch(page)]
		for (const s of switches) await expect(s).toHaveAttribute('aria-checked', 'true')
		const names = await Promise.all(switches.map((s) => s.getAttribute('aria-label')))
		const drawings = await Promise.all(switches.map((s) => drawing(s)))
		expect(new Set(names).size).toBe(4)
		expect(new Set(drawings).size).toBe(4)
		await shadowsSwitch(page).click()
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'false')
	})

	test('Choosing a language', async ({ page }) => {
		await languageButton(page).click()
		await expect(page.getByRole('menu')).toBeVisible()
		await page.getByRole('menuitemradio', { name: 'Français' }).click()
		await expect(page.getByRole('menu')).toHaveCount(0)
		await expect(languageButton(page)).toHaveAttribute('aria-label', 'Langue')
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
	})

	test('The menu names the languages', async ({ page }) => {
		await languageButton(page).click()
		const items = page.getByRole('menuitemradio')
		await expect(items).toHaveText(['English', 'Français'])
		await expect(items.nth(0)).toHaveAttribute('aria-checked', 'true')
		await expect(items.nth(1)).toHaveAttribute('aria-checked', 'false')
	})

	test('Escape closes the menu', async ({ page }) => {
		await languageButton(page).click()
		await expect(page.getByRole('menu')).toBeVisible()
		await pressEscape(page)
		await expect(page.getByRole('menu')).toHaveCount(0)
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
	})

	test('Switching the language leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await click(page, { x: 100, y: 200 })
		await tile(page, 'crewBar').click()
		const document = await readDocument(page)
		await chooseLanguage(page, 'Français')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
		expect(await readDocument(page)).toEqual(document)
	})

	test('Switching the language keeps an open text open', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{
					id: 'C',
					kind: 'crewGovernance',
					parent: 'A',
					x: 80,
					y: 180,
					w: 240,
					h: 44,
					text: 'Team',
				},
			],
		})
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('C')
		await chooseLanguage(page, 'Français')
		expect(await editingId(page)).toBe('C')
		expect(await editorText(page)).toBe('Team')
	})
})

test.describe('The avatar tile shows the default smiley', () => {
	test('The avatar tile shows the default face', async ({ page }) => {
		const avatarTile = tile(page, 'avatar')
		await expect(avatarTile.locator('[data-part="disc"]')).toHaveAttribute('fill', '#ffffff')
		await expect(avatarTile.locator('[data-part="ring"]')).toHaveCount(0)
		await expect(avatarTile.locator('[data-part="face"]')).toHaveAttribute(
			'data-glyph',
			'grinning-face',
		)
		expect(await avatarTile.evaluate((n) => n.textContent?.trim())).toBe('')
	})

	test('The avatar tile has a name', async ({ browser }) => {
		for (const [locale, family] of [
			['fr-FR', 'Avatars'],
			['en-US', 'Avatars'],
		] as const) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditor(page)
			await expect(tile(page, 'avatar')).toHaveAttribute('aria-label', 'Avatar')
			await expect(page.getByTestId('palette-group-person')).toHaveAttribute('aria-label', family)
			await context.close()
		}
	})
})

test.describe('The Text tile shows lines on a transparent square', () => {
	const lines = (page: Page) => tile(page, 'text').locator('[data-part="tile-line"]')

	test('The Text tile shows lines and no fill', async ({ page }) => {
		await expect(lines(page)).toHaveCount(3)
		await expect(tile(page, 'text').locator('[data-part="body"]')).toHaveCount(0)
		await expect(tile(page, 'text').locator('[data-part="icon"]')).toHaveCount(0)
		await expect(tile(page, 'text').locator('rect, ellipse')).toHaveCount(0)
		const strokes = await lines(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('stroke')),
		)
		expect(strokes).toEqual(['#1f1f1f', '#1f1f1f', '#1f1f1f'])
	})

	test('The Text tile follows the Post-it tile', async ({ page }) => {
		const keys = await tiles(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '') ?? ''),
		)
		expect(keys).toHaveLength(25)
		expect(keys.indexOf('text')).toBe(keys.indexOf('postIt') + 1)
		await expect(page.getByTestId('palette-group-note').locator('button')).toHaveCount(2)
	})

	test('The Text tile arms the creation of a free text', async ({ page }) => {
		await tile(page, 'text').click()
		expect(await pressedTools(page)).toEqual(['text'])
		await click(page, { x: 640, y: 360 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['text'])
		expect(await pressedTools(page)).toEqual([])
	})

	test('The Text tile differs from the Post-it tile', async ({ page }) => {
		await expect(tile(page, 'postIt').locator('[data-part="body"]')).toHaveAttribute(
			'fill',
			'#fff3a0',
		)
		await expect(tile(page, 'postIt').locator('[data-part="icon"]')).toHaveCount(1)
		const [note, text] = await Promise.all([
			tile(page, 'postIt').evaluate((n) => n.innerHTML),
			tile(page, 'text').evaluate((n) => n.innerHTML),
		])
		expect(note).not.toBe(text)
	})
})
