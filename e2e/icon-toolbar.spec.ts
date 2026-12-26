import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	buildTtufx,
	chooseLanguage as chooseLanguageByCode,
	click,
	drag,
	editingId,
	moveTo,
	openBehaviorPanel,
	openEditor,
	openEditorFor,
	openEditorInFrench,
	openFile,
	openFileRefused,
	postIt,
	press,
	pressBehaviorSwitch,
	pressEscape,
	pressedTools,
	readDocument,
	readGuides,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	redo,
	release,
	saveFile,
	seed,
	selectedIds,
	toScreen,
	undo,
} from './helpers'

const KINDS = [
	'baseStronglyAligned',
	'turfTeamOfTeams',
	'crewBar',
	'crewGovernance',
	'crewPlatform',
	'crewFacilitation',
	'crewExperience',
	'crewPartnership',
	'crewCapability',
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
	'avatar',
	'avatarSlightlySmiling',
	'avatarRobot',
	'avatarLead',
	'starMaintenance',
	'lifecycleBadge',
	'teamSteady',
	'postIt',
	'text',
	// The Frame tile after the Text tile (change `frames`).
	'frame',
	'shapeOval',
	'shapeRect',
	'shapeDiamond',
	'shapeTriangle',
	'shapeStart',
	'shapeSubprocess',
]

/** The six tiles of the Shapes group, in their order (spec `icon-toolbar`, change `shapes-core`). */
const SHAPES = KINDS.slice(29)

/** The ten Forum tiles and the four Avatar tiles, by their place in `KINDS`. */
const FORUMS = KINDS.slice(9, 19)
const AVATARS = KINDS.slice(19, 23)

/**
 * The groups of the palette, in the order of the spec (issue #127: the order the owner builds a
 * diagram in), with their number of tiles.
 */
const GROUPS = [
	['palette-group-base-turf', 2],
	['palette-group-crew', 7],
	['palette-group-forum', 10],
	['palette-group-person', 4],
	['palette-group-annotation', 3],
	// The Post-it, the Text and the Frame tiles (change `frames`), then the Legend, Cards and
	// Import image buttons, which are commands (spec `legend`, spec `unfix-cards`, spec
	// `image-import`).
	['palette-group-facilitation', 6],
	['palette-group-shapes', 6],
] as const

const tile = (page: Page, kind: string) => page.getByTestId(`palette-${kind}`)
/** The shape tiles of the palette: the laser pointer toggle is in the zoom cluster, not a kind. */
const tiles = (page: Page) =>
	page
		.getByTestId('palette')
		.locator(
			'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"]):not([data-testid="palette-import-image"])',
		)
const paletteButtons = (page: Page) => page.getByTestId('palette').locator('button')
/** The laser pointer toggle of the zoom cluster, which is not a palette tile (`zoom-controls`). */
const laserTile = (page: Page) => page.getByTestId('laser-tile')
const toolbarButtons = (page: Page) => page.getByTestId('toolbar').locator('button')
const baseSwitch = (page: Page) => page.getByTestId('non-overlap-switch')
const memberSwitch = (page: Page) => page.getByTestId('member-resize-switch')
const scaleSwitch = (page: Page) => page.getByTestId('scale-members-switch')
const shadowsSwitch = (page: Page) => page.getByTestId('shadows-switch')
const gridToggle = (page: Page) => page.getByTestId('grid-toggle')
const snapToggle = (page: Page) => page.getByTestId('snap-toggle')
const guidesSwitch = (page: Page) => page.getByTestId('guides-toggle')
const helpButton = (page: Page) => page.getByTestId('help-button')
const tooltip = (page: Page) => page.getByRole('tooltip')
const fileGroup = (page: Page) => page.getByTestId('file-group')
const displayGroup = (page: Page) => page.getByTestId('display-group')
const behaviorButton = (page: Page) => page.getByTestId('behavior-button')
const presentationButton = (page: Page) => page.getByTestId('presentation-button')
const agentSkillButton = (page: Page) => page.getByTestId('agent-skill-button')
const behaviorPanel = (page: Page) => page.getByTestId('behavior-panel')

/** The buttons of a group, with the test id and the left edge of each, in the order they are drawn. */
async function buttonsOf(group: Locator) {
	return group.locator('button').evaluateAll((nodes) =>
		nodes.map((n) => ({
			id: n.getAttribute('data-testid') ?? '',
			x: Math.round(n.getBoundingClientRect().x),
		})),
	)
}

/** Changes the language through the Properties dialog (the one entry every build has). */
async function chooseLanguage(page: Page, name: string): Promise<void> {
	await chooseLanguageByCode(page, name === 'English' ? 'en' : 'fr')
}

/** What a switch looks like: its drawing, with no word. */
const drawing = (button: Locator) => button.evaluate((n) => n.innerHTML)

/** The names of the four avatar tiles, in the order of the Avatar group (spec `i18n`). */
const AVATAR_NAMES_EN = ['Avatar', 'Slightly smiling avatar', 'Robot avatar', 'Lead avatar']
const AVATAR_NAMES_FR = ['Avatar', 'Avatar légèrement souriant', 'Avatar robot', 'Avatar Lead']

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The toolbar shows icons, not text', () => {
	test('No button shows text', async ({ page }) => {
		for (const buttons of [toolbarButtons(page), paletteButtons(page)]) {
			const texts = await buttons.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim()))
			expect(texts.length).toBeGreaterThan(0)
			expect(texts.every((t) => t === '')).toBe(true)
		}
	})

	test('Every button has a name', async ({ page }) => {
		const names = await page
			.locator('[data-testid="toolbar"] button, [data-testid="palette"] button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''))
		// New, Open, Save, Save As, Properties, Export (change `export`), the seven switches and the Help button; the 28 shape tiles, the Legend, Cards and Import image
		// buttons (change `palette-order`: the Import image button left the File group for the
		// palette) (change `document-properties`:
		// Properties joins the File group after Save; change `save-as-button`: Save As sits between
		// them; change `legend`: the Legend button joins the Facilitation tools group).
		// Change `top-bar-tidy`: the seven switches are in the panel of the settings button, which
		// adds one button (7 + 1 + 7 in the top bar).
		// Change `shapes-core`: the four tiles of the Shapes group join the palette (32 tiles).
		// Change `frames`: the Frame tile joins the Facilitation tools group. Start and Subprocess bring the count to 35.
		// Change `presentation-sequence`: the Presentation button joins the Display group (7 + 2 + 7
		// in the top bar). Change `agent-skill`: the Agent skill button joins the Display group (7 + 3 +
		// 7 in the top bar).
		expect(names).toHaveLength(17 + 35 + 3)
		expect(names.every((n) => n.trim() !== '')).toBe(true)
		await expect(behaviorButton(page)).toHaveAttribute('aria-label', 'Behavior settings')
		await expect(presentationButton(page)).toHaveAttribute('aria-label', 'Presentation')
		await expect(agentSkillButton(page)).toHaveAttribute('aria-label', 'Agent skill')
		await expect(page.getByRole('button', { name: 'New', exact: true })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Open', exact: true })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Save As', exact: true })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Properties', exact: true })).toBeVisible()
		await expect(
			page.getByTestId('palette').getByRole('button', { name: 'Import image', exact: true }),
		).toBeVisible()
		await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Help', exact: true })).toBeVisible()
		await expect(paletteButtons(page)).toHaveCount(35 + 3)
		expect(await tiles(page).count()).toBe(35)
		// The seven switches are named once the panel is unfolded.
		await openBehaviorPanel(page)
		const switches = page.getByRole('switch')
		await expect(switches).toHaveCount(7)
		const labels = await switches.evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('aria-label')),
		)
		expect(new Set(labels).size).toBe(7)
	})

	test('The names follow the language', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const page = await context.newPage()
		await openEditorInFrench(page)
		await expect(page.getByTestId('new-button')).toHaveAttribute('aria-label', 'Nouveau')
		await expect(page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Ouvrir')
		await expect(page.getByTestId('save-as-button')).toHaveAttribute(
			'aria-label',
			'Enregistrer sous',
		)
		await expect(page.getByTestId('properties-button')).toHaveAttribute('aria-label', 'Propriétés')
		await expect(page.getByTestId('palette-import-image')).toHaveAttribute(
			'aria-label',
			'Importer une image',
		)
		await expect(page.getByTestId('export-button')).toHaveAttribute('aria-label', 'Exporter')
		await expect(gridToggle(page)).toHaveAttribute('aria-label', 'Afficher la grille')
		await expect(snapToggle(page)).toHaveAttribute('aria-label', 'Aligner sur la grille')
		await expect(guidesSwitch(page)).toHaveAttribute('aria-label', "Repères d'alignement")
		await expect(helpButton(page)).toHaveAttribute('aria-label', 'Aide')
		await expect(presentationButton(page)).toHaveAttribute('aria-label', 'Présentation')
		await expect(agentSkillButton(page)).toHaveAttribute('aria-label', 'Skill pour agent')
		await expect(behaviorButton(page)).toHaveAttribute('aria-label', 'Réglages du comportement')
		await chooseLanguage(page, 'English')
		await expect(page.getByTestId('new-button')).toHaveAttribute('aria-label', 'New')
		await expect(page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Open')
		await expect(page.getByTestId('save-button')).toHaveAttribute('aria-label', 'Save')
		await expect(page.getByTestId('save-as-button')).toHaveAttribute('aria-label', 'Save As')
		await expect(page.getByTestId('properties-button')).toHaveAttribute('aria-label', 'Properties')
		await expect(page.getByTestId('palette-import-image')).toHaveAttribute(
			'aria-label',
			'Import image',
		)
		await expect(page.getByTestId('export-button')).toHaveAttribute('aria-label', 'Export')
		await expect(baseSwitch(page)).toHaveAttribute('aria-label', 'Bases do not overlap')
		await expect(memberSwitch(page)).toHaveAttribute('aria-label', 'Resizing stops at other Bases')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-label', 'Scale members with the Base')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-label', 'Shapes cast a shadow')
		await expect(gridToggle(page)).toHaveAttribute('aria-label', 'Show the grid')
		await expect(snapToggle(page)).toHaveAttribute('aria-label', 'Snap to the grid')
		await expect(guidesSwitch(page)).toHaveAttribute('aria-label', 'Alignment guides')
		await expect(helpButton(page)).toHaveAttribute('aria-label', 'Help')
		await expect(presentationButton(page)).toHaveAttribute('aria-label', 'Presentation')
		await expect(agentSkillButton(page)).toHaveAttribute('aria-label', 'Agent skill')
		await expect(behaviorButton(page)).toHaveAttribute('aria-label', 'Behavior settings')
		await page.getByTestId('save-button').hover()
		await expect(tooltip(page)).toHaveText('Save')
		await presentationButton(page).hover()
		await expect(tooltip(page)).toHaveText('Presentation')
		await context.close()
	})

	test('The New button comes just before Open', async ({ page }) => {
		const ids = await toolbarButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')),
		)
		const open = ids.indexOf('open-button')
		expect(open).toBeGreaterThan(0)
		expect(ids[open - 1]).toBe('new-button')
		await expect(page.getByTestId('new-button')).toHaveAttribute('aria-label', 'New')
		await chooseLanguage(page, 'Français')
		await expect(page.getByTestId('new-button')).toHaveAttribute('aria-label', 'Nouveau')
		await expect(page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Ouvrir')
	})

	test('The Save As button comes just after Save', async ({ page }) => {
		const ids = await toolbarButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')),
		)
		const save = ids.indexOf('save-button')
		expect(save).toBeGreaterThan(0)
		expect(ids[save + 1]).toBe('save-as-button')
		expect(ids[save + 2]).toBe('properties-button')
		await expect(page.getByTestId('save-as-button')).toHaveAttribute('aria-label', 'Save As')
		expect(((await page.getByTestId('save-as-button').textContent()) ?? '').trim()).toBe('')
		await chooseLanguage(page, 'Français')
		await expect(page.getByTestId('save-as-button')).toHaveAttribute(
			'aria-label',
			'Enregistrer sous',
		)
	})

	test('The Import image button comes just after Properties', async ({ page }) => {
		// The name of the scenario is historic: the button left the File group for the palette
		// (change `palette-order`), so nothing in the File group is Import image any more.
		const ids = await toolbarButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')),
		)
		const properties = ids.indexOf('properties-button')
		expect(properties).toBeGreaterThan(0)
		expect(ids[properties + 1]).toBe('export-button')
		expect(ids).not.toContain('import-image-button')
		expect(ids).not.toContain('palette-import-image')
		await expect(page.getByLabel('Import image')).toHaveCount(1)
		const inPalette = page.getByTestId('palette').getByLabel('Import image')
		await expect(inPalette).toHaveCount(1)
		expect(((await inPalette.textContent()) ?? '').trim()).toBe('')
		await chooseLanguage(page, 'Français')
		await expect(page.getByTestId('palette-import-image')).toHaveAttribute(
			'aria-label',
			'Importer une image',
		)
	})

	test('The Export button comes just after Import image', async ({ page }) => {
		// The name of the scenario is historic: Export now follows Properties (change `palette-order`)
		// and is immediately left of Help (change `top-bar-tidy`).
		const ids = await toolbarButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')),
		)
		const properties = ids.indexOf('properties-button')
		expect(properties).toBeGreaterThan(0)
		expect(ids[properties + 1]).toBe('export-button')
		// Help follows it, the last button of the File group (change `top-bar-tidy`).
		expect(ids[properties + 2]).toBe('help-button')
		expect(((await page.getByTestId('export-button').textContent()) ?? '').trim()).toBe('')
		await expect(page.getByTestId('export-button')).toHaveAttribute('aria-label', 'Export')
		await expect(page.getByTestId('export-button').locator('svg')).toHaveCount(1)
		await chooseLanguage(page, 'Français')
		await expect(page.getByTestId('export-button')).toHaveAttribute('aria-label', 'Exporter')
	})

	test('The Help button comes just after Export', async ({ page }) => {
		const ids = await fileGroup(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		const exportAt = ids.indexOf('export-button')
		expect(exportAt).toBeGreaterThan(0)
		expect(ids[exportAt + 1]).toBe('help-button')
		expect(ids).toHaveLength(exportAt + 2)
		const help = fileGroup(page).getByTestId('help-button')
		expect(((await help.textContent()) ?? '').trim()).toBe('')
		await expect(help).toHaveAttribute('aria-label', 'Help')
		await chooseLanguage(page, 'Français')
		await expect(help).toHaveAttribute('aria-label', 'Aide')
	})

	test('The Agent skill button comes just before Presentation', async ({ page }) => {
		const buttons = await buttonsOf(displayGroup(page))
		const ids = buttons.map((b) => b.id)
		expect(ids[0]).toBe('agent-skill-button')
		expect(ids.indexOf('agent-skill-button')).toBe(ids.indexOf('presentation-button') - 1)
		await expect(agentSkillButton(page)).toHaveText('')
		await expect(agentSkillButton(page)).toHaveAttribute('aria-label', 'Agent skill')
		await chooseLanguage(page, 'French')
		await expect(agentSkillButton(page)).toHaveAttribute('aria-label', 'Skill pour agent')
		await expect(agentSkillButton(page)).toHaveText('')
	})

	test('A tooltip shows on the Save As button', async ({ page }) => {
		await expect(tooltip(page)).toHaveCount(0)
		await page.getByTestId('save-as-button').hover()
		await expect(tooltip(page)).toBeVisible()
		await expect(tooltip(page)).toHaveText('Save As')
		await page.mouse.move(700, 500)
		await expect(tooltip(page)).toHaveCount(0)
		// The keyboard focus shows it too.
		await page.getByTestId('save-button').focus()
		await page.keyboard.press('Tab')
		await expect(page.getByTestId('save-as-button')).toBeFocused()
		await expect(tooltip(page)).toBeVisible()
		await expect(tooltip(page)).toHaveText('Save As')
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
		await tile(page, 'turfTeamOfTeams').focus()
		await page.keyboard.press('Enter')
		expect(await pressedTools(page)).toEqual(['turfTeamOfTeams'])
	})

	test('A refused file still shows its message', async ({ page }) => {
		await openFileRefused(page, buildTtufx({ omit: ['document.json'] }))
		await expect(page.getByRole('alert')).toHaveText(/not a valid document/)
	})
})

test.describe('The top bar is split into a File group and a Display group', () => {
	test('The File group holds its seven commands in order', async ({ page }) => {
		// Change `export`: Export joins the File group after Import image. Change `top-bar-tidy`: Help
		// closes the group, so it holds seven buttons.
		const buttons = await buttonsOf(fileGroup(page))
		// Change `document-properties`: Properties joins the File group after Save; change
		// `save-as-button`: Save As sits between them. The named buttons keep their order and
		// nothing else sits between them.
		const ids = [
			'new-button',
			'open-button',
			'save-button',
			'save-as-button',
			'properties-button',
			'export-button',
			'help-button',
		]
		expect(buttons.map((b) => b.id)).toEqual(ids)
		await expect(fileGroup(page).locator('button')).toHaveCount(7)
		// Drawn from left to right, with no other command between them.
		for (let i = 1; i < buttons.length; i++) {
			expect(buttons[i]?.x ?? 0).toBeGreaterThan(buttons[i - 1]?.x ?? 0)
		}
		for (const id of ids) {
			await expect(page.getByTestId(id), id).toBeVisible()
		}
		await expect(page.getByTestId('import-image-button')).toHaveCount(0)
		await expect(fileGroup(page)).toHaveAccessibleName('File')
	})

	test('Help is the last button of the File group', async ({ page }) => {
		const buttons = await buttonsOf(fileGroup(page))
		expect(buttons[buttons.length - 1]?.id).toBe('help-button')
		const exportBox = await page.getByTestId('export-button').boundingBox()
		const help = await fileGroup(page).getByTestId('help-button').boundingBox()
		if (!exportBox || !help) throw new Error('the File group is not drawn')
		// Immediately right of Export, and nothing of the group after it.
		expect(help.x).toBeGreaterThan(exportBox.x + exportBox.width)
		await expect(displayGroup(page).getByTestId('help-button')).toHaveCount(0)
		// It still opens the dialog and gets the focus back on Escape.
		await fileGroup(page).getByTestId('help-button').click()
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('help-dialog')).toBeHidden()
		await expect(fileGroup(page).getByTestId('help-button')).toBeFocused()
	})

	test('The Display group holds the Presentation button and the settings button', async ({
		page,
	}) => {
		// Only the controls that are shown count: the folded panel is hidden. Change
		// `presentation-sequence`: the group holds the Presentation button and then the settings
		// button at the far right (the scenario keeps its name). Change `agent-skill`: the Agent skill
		// button comes first.
		const buttons = displayGroup(page).getByRole('button')
		await expect(buttons).toHaveCount(3)
		const shown = await buttons.evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')),
		)
		expect(shown).toEqual(['agent-skill-button', 'presentation-button', 'behavior-button'])
		await expect(page.getByRole('switch')).toHaveCount(0)
		for (const id of [
			'non-overlap-switch',
			'member-resize-switch',
			'scale-members-switch',
			'shadows-switch',
			'grid-toggle',
			'snap-toggle',
			'guides-toggle',
		]) {
			await expect(page.getByTestId(id), id).toBeHidden()
		}
		await expect(displayGroup(page).getByTestId('help-button')).toHaveCount(0)
		await expect(displayGroup(page)).toHaveAccessibleName('Display')
	})

	test('The top bar has no language control', async ({ page }) => {
		await expect(page.getByTestId('language-button')).toHaveCount(0)
		await expect(page.getByTestId('language-menu')).toHaveCount(0)
		for (const group of [fileGroup(page), displayGroup(page)]) {
			await expect(group.getByRole('menuitemradio')).toHaveCount(0)
			await expect(group.locator('[data-testid^="language"]')).toHaveCount(0)
			await expect(group.getByRole('button', { name: /^(Language|Langue)$/ })).toHaveCount(0)
		}
	})

	test('The two groups sit in the top corners', async ({ page }) => {
		const view = await page.getByTestId('board-page').boundingBox()
		const file = await fileGroup(page).boundingBox()
		const display = await displayGroup(page).boundingBox()
		const palette = await page.getByTestId('palette').boundingBox()
		if (!view || !file || !display || !palette) throw new Error('the bar is not drawn')
		expect(file.x).toBeCloseTo(view.x + 12, 0)
		expect(file.y).toBeCloseTo(view.y + 12, 0)
		expect(display.x + display.width).toBeCloseTo(view.x + view.width - 12, 0)
		expect(display.y).toBeCloseTo(view.y + 12, 0)
		// The two groups do not overlap, and neither covers the palette.
		expect(file.x + file.width).toBeLessThanOrEqual(display.x)
		expect(palette.y).toBeGreaterThanOrEqual(
			Math.max(file.y + file.height, display.y + display.height),
		)
	})

	test('Both groups stay visible in a narrow window', async ({ page }) => {
		// Change `document-properties`: one 32-pixel button wider, the one-row width moved from 500
		// to 560 (design D8). Change `save-as-button`: one more button, it moves from 560 to 580
		// (design D9). Change `image-import`: one more button, it moves from 580 to 620 (design D11).
		// Change `palette-order`: the File group has six buttons, so the bar fits on one row from 605
		// pixels (12 + 226 + 8 + 347 + 12, measured) and the window is 620 pixels wide (it was 660).
		// Change `top-bar-tidy`: Help joins the File group (262 pixels) and the Display group is one
		// 46-pixel button, so the bar fits on one row from 340 pixels (12 + 262 + 8 + 46 + 12,
		// measured) and the window is 360 pixels wide (design D7). Change `presentation-sequence`: the
		// Presentation button joins the Display group, the one row needs about 380 pixels and the
		// window is 400 pixels wide (design D10). Change `agent-skill`: the Agent skill button joins
		// the Display group, the one row needs about 414 pixels and the window is 440 pixels wide
		// (design D9).
		await page.setViewportSize({ width: 440, height: 360 })
		const file = await fileGroup(page).boundingBox()
		const display = await displayGroup(page).boundingBox()
		if (!file || !display) throw new Error('the bar is not drawn')
		// Side by side on one row, both whole inside the page.
		expect(display.y).toBeCloseTo(file.y, 0)
		expect(display.x).toBeGreaterThanOrEqual(file.x + file.width)
		for (const box of [file, display]) {
			expect(box.x).toBeGreaterThanOrEqual(0)
			expect(box.x + box.width).toBeLessThanOrEqual(440)
			expect(box.y).toBeGreaterThanOrEqual(0)
		}
		await expect(displayGroup(page).getByRole('button')).toHaveCount(3)
		for (const group of [fileGroup(page), displayGroup(page)]) {
			// The shown buttons; the folded panel is hidden (change `top-bar-tidy`).
			for (const button of await group.getByRole('button').all()) {
				await expect(button).toBeVisible()
				const box = await button.boundingBox()
				if (!box) throw new Error('a button of the bar is not drawn')
				expect(box.x).toBeGreaterThanOrEqual(0)
				expect(box.x + box.width).toBeLessThanOrEqual(440)
			}
		}
	})

	test('The Display group wraps under the File group', async ({ page }) => {
		// Change `document-properties`: 500 by 360, the width where the one row no longer fits
		// (design D8); the wrap itself is what the scenario pins. Change `top-bar-tidy`: the one row
		// needs 340 pixels, so the wrap is pinned at 320 by 360 (design D7). Change
		// `presentation-sequence`: the one row needs about 380 pixels, so the wrap is pinned at 360 by
		// 360 (design D10). Change `agent-skill`: the one row needs about 414 pixels, so the wrap is
		// pinned at 400 by 360 (design D9).
		await page.setViewportSize({ width: 400, height: 360 })
		const file = await fileGroup(page).boundingBox()
		const display = await displayGroup(page).boundingBox()
		const palette = await page.getByTestId('palette').boundingBox()
		if (!file || !display || !palette) throw new Error('the bar is not drawn')
		// Under the File group, both whole inside the page.
		expect(display.y).toBeGreaterThanOrEqual(file.y + file.height)
		expect(display.x).toBeCloseTo(file.x, 0)
		for (const box of [file, display]) {
			expect(box.x).toBeGreaterThanOrEqual(0)
			expect(box.x + box.width).toBeLessThanOrEqual(400)
		}
		await expect(displayGroup(page).getByRole('button')).toHaveCount(3)
		for (const group of [fileGroup(page), displayGroup(page)]) {
			// The shown buttons; the folded panel is hidden (change `top-bar-tidy`).
			for (const button of await group.getByRole('button').all()) {
				await expect(button).toBeVisible()
				const box = await button.boundingBox()
				if (!box) throw new Error('a button of the bar is not drawn')
				expect(box.x).toBeGreaterThanOrEqual(0)
				expect(box.x + box.width).toBeLessThanOrEqual(400)
			}
		}
		// The palette starts below both groups: no tile is covered.
		expect(palette.y).toBeGreaterThanOrEqual(
			Math.max(file.y + file.height, display.y + display.height),
		)
	})

	test('The unfolded panel stays whole in a narrow window', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 360 })
		const boxes = async () => ({
			file: await fileGroup(page).boundingBox(),
			display: await displayGroup(page).boundingBox(),
			palette: await page.getByTestId('palette').boundingBox(),
		})
		const before = await boxes()
		await openBehaviorPanel(page)
		await expect(behaviorPanel(page)).toBeVisible()
		const panel = await behaviorPanel(page).boundingBox()
		if (!panel) throw new Error('the panel is not drawn')
		expect(panel.x).toBeGreaterThanOrEqual(0)
		expect(panel.x + panel.width).toBeLessThanOrEqual(320)
		expect(panel.y + panel.height).toBeLessThanOrEqual(360)
		// None of the seven switches is cut or hidden.
		const switches = await behaviorPanel(page).getByRole('switch').all()
		expect(switches).toHaveLength(7)
		for (const s of switches) {
			await expect(s).toBeVisible()
			const box = await s.boundingBox()
			if (!box) throw new Error('a switch is not drawn')
			expect(box.x).toBeGreaterThanOrEqual(0)
			expect(box.x + box.width).toBeLessThanOrEqual(320)
		}
		// The bar and the palette are where they were with the panel folded.
		expect(await boxes()).toEqual(before)
	})

	test('The panel moves nothing', async ({ page }) => {
		const boxes = async () => ({
			file: await fileGroup(page).boundingBox(),
			display: await displayGroup(page).boundingBox(),
			palette: await page.getByTestId('palette').boundingBox(),
		})
		const folded = await boxes()
		await openBehaviorPanel(page)
		await expect(behaviorPanel(page)).toBeVisible()
		// During: the panel is one row of seven switches, drawn inside the page.
		expect(await boxes()).toEqual(folded)
		const panel = await behaviorPanel(page).boundingBox()
		const view = page.viewportSize()
		if (!panel || !view) throw new Error('the panel is not drawn')
		expect(panel.x).toBeGreaterThanOrEqual(0)
		expect(panel.x + panel.width).toBeLessThanOrEqual(view.width)
		expect(panel.y + panel.height).toBeLessThanOrEqual(view.height)
		const ys = await behaviorPanel(page)
			.getByRole('switch')
			.evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().y)))
		expect(new Set(ys).size).toBe(1)
		await page.keyboard.press('Escape')
		await expect(behaviorPanel(page)).toBeHidden()
		expect(await boxes()).toEqual(folded)
	})

	test('The panel is drawn under the button and aligned with its right edge', async ({ page }) => {
		await openBehaviorPanel(page)
		const button = await behaviorButton(page).boundingBox()
		const row = await behaviorPanel(page).getByRole('switch').first().boundingBox()
		const last = await behaviorPanel(page).getByRole('switch').last().boundingBox()
		if (!button || !row || !last) throw new Error('the button or the panel is not drawn')
		// Under the button, and the row of switches ends where the button ends (the 6 px padding and
		// the 1 px frame of the row, like the bar of the button, stay outside the switches).
		expect(row.y).toBeGreaterThan(button.y + button.height)
		expect(last.x + last.width).toBeCloseTo(button.x + button.width, 0)
		// The panel takes the width of its row and no more: 7 switches, 6 gaps, padding and frame.
		const panel = await behaviorPanel(page).boundingBox()
		if (!panel) throw new Error('the panel is not drawn')
		expect(panel.width).toBeCloseTo(7 * 32 + 6 * 4 + 2 * 6 + 2, 0)
	})

	test('The keyboard path crosses both groups', async ({ page }) => {
		await page.getByTestId('save-button').focus()
		const reached: string[] = []
		// Change `presentation-sequence`: one Tab more reaches the Presentation button, then the
		// settings button.
		// Change `agent-skill`: one Tab more reaches the Agent skill button before Presentation.
		for (let i = 0; i < 7; i++) {
			await page.keyboard.press('Tab')
			reached.push(
				await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? 'nothing'),
			)
		}
		// Change `save-as-button`: Save As comes first, then Properties (change
		// `document-properties`), Export, Help, the last of the File group, and the settings button
		// of the Display group (change `top-bar-tidy`), with no other control between them.
		expect(reached).toEqual([
			'save-as-button',
			'properties-button',
			'export-button',
			'help-button',
			'agent-skill-button',
			'presentation-button',
			'behavior-button',
		])
	})

	test('The Presentation button sits before the settings button', async ({ page }) => {
		const ids = (await buttonsOf(displayGroup(page))).map((b) => b.id)
		expect(ids.indexOf('presentation-button')).toBe(ids.indexOf('behavior-button') - 1)
		await expect(presentationButton(page)).toHaveText('')
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'false')
		await expect(presentationButton(page)).toHaveAttribute('aria-label', 'Presentation')
		await presentationButton(page).hover()
		await expect(tooltip(page)).toHaveText('Presentation')
		await chooseLanguage(page, 'French')
		await expect(presentationButton(page)).toHaveAttribute('aria-label', 'Présentation')
		await presentationButton(page).hover()
		await expect(tooltip(page)).toHaveText('Présentation')
		await expect(presentationButton(page)).toHaveAttribute('aria-expanded', 'false')
	})

	test('The two groups are named in the language', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const page = await context.newPage()
		await openEditorInFrench(page)
		await expect(fileGroup(page)).toHaveAccessibleName('Fichier')
		await expect(displayGroup(page)).toHaveAccessibleName('Affichage')
		await chooseLanguage(page, 'English')
		await expect(fileGroup(page)).toHaveAccessibleName('File')
		await expect(displayGroup(page)).toHaveAccessibleName('Display')
		await context.close()
	})
})

test.describe('The Display group is one button that unfolds a panel of the behavior settings', () => {
	test('The settings button shows a magnet and a wrench', async ({ page }) => {
		await expect(behaviorButton(page)).toHaveCount(1)
		// One pictogram made of a magnet and a wrench, no visible text.
		await expect(behaviorButton(page).locator('svg')).toHaveCount(1)
		await expect(behaviorButton(page).locator('svg')).toHaveAttribute(
			'data-icon',
			'ui-behavior-settings',
		)
		expect(((await behaviorButton(page).textContent()) ?? '').trim()).toBe('')
		await expect(behaviorButton(page)).toHaveAccessibleName('Behavior settings')
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'false')
		// `aria-controls` names the settings panel, which exists in the page.
		const controls = await behaviorButton(page).getAttribute('aria-controls')
		expect(controls).toBeTruthy()
		await expect(page.locator(`[id="${controls}"]`)).toHaveAttribute(
			'data-testid',
			'behavior-panel',
		)
		// The panel is named like the button (a hidden element has no accessible name to read).
		await expect(behaviorPanel(page)).toHaveAttribute('aria-label', 'Behavior settings')
		// The tooltip names the button when the pointer rests on it.
		await behaviorButton(page).hover()
		await expect(tooltip(page).first()).toHaveText('Behavior settings')
	})

	test('Hover unfolds the panel', async ({ page }) => {
		await expect(behaviorPanel(page)).toBeHidden()
		await behaviorButton(page).hover()
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		await expect(behaviorPanel(page)).toBeVisible()
		await expect(page.getByRole('switch')).toHaveCount(7)
		for (const s of await page.getByRole('switch').all()) await expect(s).toBeVisible()
	})

	test('Click unfolds the panel', async ({ browser }) => {
		// A touch screen: no hover and no focus-by-Tab comes first, the tap alone unfolds the panel.
		const touch = await browser.newContext({ locale: 'en-US', hasTouch: true })
		const tapped = await touch.newPage()
		await openEditor(tapped)
		await expect(behaviorButton(tapped)).toHaveAttribute('aria-expanded', 'false')
		await behaviorButton(tapped).tap()
		await expect(behaviorButton(tapped)).toHaveAttribute('aria-expanded', 'true')
		await expect(behaviorPanel(tapped)).toBeVisible()
		await touch.close()
		// A press with the mouse unfolds it as well.
		const mouse = await browser.newContext({ locale: 'en-US' })
		const pressed = await mouse.newPage()
		await openEditor(pressed)
		await behaviorButton(pressed).click()
		await expect(behaviorButton(pressed)).toHaveAttribute('aria-expanded', 'true')
		await expect(behaviorPanel(pressed)).toBeVisible()
		await mouse.close()
	})

	test('A click on an unfolded panel does not fold it', async ({ page }) => {
		await behaviorButton(page).hover()
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		await behaviorButton(page).click()
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		await expect(behaviorPanel(page)).toBeVisible()
	})

	test('Keyboard focus unfolds the panel', async ({ page }) => {
		// Change `presentation-sequence`: the Presentation button now sits between Help and the
		// settings button, so the Tab starts from it (design D10).
		await presentationButton(page).focus()
		await expect(behaviorPanel(page)).toBeHidden()
		await page.keyboard.press('Tab')
		await expect(behaviorButton(page)).toBeFocused()
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		await expect(behaviorPanel(page)).toBeVisible()
		// The next Tab reaches the first switch of the panel.
		await page.keyboard.press('Tab')
		await expect(baseSwitch(page)).toBeFocused()
	})

	test('The panel folds when the pointer leaves', async ({ page }) => {
		await behaviorButton(page).hover()
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		const left = Date.now()
		await page.mouse.move(700, 500)
		// Still shown at once: the delay is about 300 ms, so that the pointer can travel.
		if (Date.now() - left < 200) {
			await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		}
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'false')
		expect(Date.now() - left).toBeGreaterThanOrEqual(250)
		await expect(behaviorPanel(page)).toBeHidden()
	})

	test('The pointer can travel from the button to the panel', async ({ page }) => {
		await behaviorButton(page).hover()
		await expect(behaviorPanel(page)).toBeVisible()
		const from = await behaviorButton(page).boundingBox()
		const to = await gridToggle(page).boundingBox()
		if (!from || !to) throw new Error('the button or the panel is not drawn')
		// In small steps, across the gap between the button and the switch.
		await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
		await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 25 })
		await expect(gridToggle(page)).toBeVisible()
		// Rest on the switch for longer than the delay: the panel is still unfolded.
		await page.waitForTimeout(500)
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		await expect(behaviorPanel(page)).toBeVisible()
	})

	test('Escape folds the panel', async ({ page }) => {
		await openBehaviorPanel(page)
		await gridToggle(page).focus()
		const document = await readDocument(page)
		const history = await readHistory(page)
		await page.keyboard.press('Escape')
		await expect(behaviorPanel(page)).toBeHidden()
		await expect(behaviorButton(page)).toBeFocused()
		// The focus on the button does not unfold it again.
		await page.waitForTimeout(300)
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'false')
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Moving the focus away folds the panel', async ({ page }) => {
		await openBehaviorPanel(page)
		await guidesSwitch(page).focus()
		await page.keyboard.press('Tab')
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'false')
		await expect(behaviorPanel(page)).toBeHidden()
		// The focus left the settings button and the panel: it is on the control that follows.
		const inside = await page.evaluate(
			() => document.activeElement?.closest('.behavior-menu') !== null,
		)
		expect(inside).toBe(false)
	})

	test('A press outside folds the panel', async ({ page }) => {
		await openBehaviorPanel(page)
		await expect(behaviorPanel(page)).toBeVisible()
		await page.mouse.click(700, 500)
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'false')
		await expect(behaviorPanel(page)).toBeHidden()
	})

	test('Every former switch is in the panel with its state', async ({ page }) => {
		await openBehaviorPanel(page)
		const switches = behaviorPanel(page).getByRole('switch')
		await expect(switches).toHaveCount(7)
		const read = await switches.evaluateAll((nodes) =>
			nodes.map((n) => ({
				id: n.getAttribute('data-testid'),
				name: n.getAttribute('aria-label'),
				checked: n.getAttribute('aria-checked'),
			})),
		)
		expect(read).toEqual([
			{ id: 'non-overlap-switch', name: 'Bases do not overlap', checked: 'true' },
			{ id: 'member-resize-switch', name: 'Resizing stops at other Bases', checked: 'true' },
			{ id: 'scale-members-switch', name: 'Scale members with the Base', checked: 'true' },
			{ id: 'shadows-switch', name: 'Shapes cast a shadow', checked: 'true' },
			{ id: 'grid-toggle', name: 'Show the grid', checked: 'false' },
			{ id: 'snap-toggle', name: 'Snap to the grid', checked: 'false' },
			{ id: 'guides-toggle', name: 'Alignment guides', checked: 'true' },
		])
		await expect(behaviorPanel(page).locator('button')).toHaveCount(7)
		await expect(behaviorPanel(page).getByTestId('help-button')).toHaveCount(0)
	})

	test('A switch keeps its state when the panel folds and unfolds', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await pressBehaviorSwitch(page, 'shadows-switch')
		await page.keyboard.press('Escape')
		await expect(behaviorPanel(page)).toBeHidden()
		await page.keyboard.press('Enter')
		await expect(behaviorPanel(page)).toBeVisible()
		const states = await behaviorPanel(page)
			.getByRole('switch')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-checked')))
		expect(states).toEqual(['true', 'true', 'true', 'false', 'true', 'false', 'true'])
		expect((await readDocument(page)).settings).toMatchObject({
			nonOverlap: true,
			grid: true,
			snap: false,
			guides: true,
			shadows: false,
		})
	})

	test('A switch is operable with the keyboard', async ({ page }) => {
		await openBehaviorPanel(page)
		await gridToggle(page).focus()
		const off = await drawing(gridToggle(page))
		await page.keyboard.press('Space')
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'true')
		expect(await drawing(gridToggle(page))).not.toBe(off)
		await expect(behaviorPanel(page)).toBeVisible()
		await page.keyboard.press('Space')
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(gridToggle(page))).toBe(off)
	})

	test('Enter on the settings button unfolds the panel', async ({ page }) => {
		await openBehaviorPanel(page)
		await baseSwitch(page).focus()
		await page.keyboard.press('Escape')
		await expect(behaviorPanel(page)).toBeHidden()
		await expect(behaviorButton(page)).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(behaviorButton(page)).toHaveAttribute('aria-expanded', 'true')
		await expect(behaviorPanel(page)).toBeVisible()
	})

	test('Reduced motion shows the panel with no animation', async ({ page }) => {
		const motion = () =>
			behaviorPanel(page).evaluate((n) => {
				const style = getComputedStyle(n)
				return { duration: style.transitionDuration, animation: style.animationName }
			})
		// Without the preference the panel has a short transition (so the next check is not vacuous).
		await openBehaviorPanel(page)
		await expect(behaviorPanel(page)).toBeVisible()
		const normal = await motion()
		expect(normal.duration).not.toBe('0s')
		await page.keyboard.press('Escape')
		await expect(behaviorPanel(page)).toBeHidden()
		// With the preference it appears and disappears with no transition or animation.
		await page.emulateMedia({ reducedMotion: 'reduce' })
		await openBehaviorPanel(page)
		await expect(behaviorPanel(page)).toBeVisible()
		expect(await motion()).toEqual({ duration: '0s', animation: 'none' })
		expect(await behaviorPanel(page).evaluate((n) => getComputedStyle(n).opacity)).toBe('1')
	})

	test('Unfolding and a switch are no undo step', async ({ page }) => {
		await tile(page, 'baseStronglyAligned').click()
		await click(page, { x: 640, y: 360 })
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['baseStronglyAligned'])
		const before = await readHistory(page)
		await pressBehaviorSwitch(page, 'guides-toggle')
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'false')
		await page.keyboard.press('Escape')
		await expect(behaviorPanel(page)).toBeHidden()
		expect(await readHistory(page)).toEqual(before)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'false')
		await redo(page)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['baseStronglyAligned'])
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'false')
	})
})

test.describe('The palette is a side panel of tiles in family groups', () => {
	test('The palette lists every kind in groups', async ({ page }) => {
		const keys = await tiles(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '')),
		)
		expect(keys).toEqual(KINDS)
		for (const [group, count] of GROUPS) {
			await expect(page.getByTestId(group).locator('button')).toHaveCount(count)
		}
		const groups = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The seven groups of shapes, and no group after them (change `shapes-core`).
		expect(groups).toEqual(GROUPS.map(([id]) => id))
	})

	test('The palette names its groups in order', async ({ page }) => {
		// The name of the scenario is historic: the palette shows seven groups since `shapes-core`.
		const groups = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((nodes) =>
				nodes.map((n) => ({
					id: n.getAttribute('data-testid'),
					name: n.getAttribute('aria-label'),
					top: Math.round(n.getBoundingClientRect().top),
				})),
			)
		expect(groups.map((g) => g.id)).toEqual(GROUPS.map(([id]) => id))
		expect(groups.map((g) => g.name)).toEqual([
			'Base and Turf',
			'Crews',
			'Forums',
			'Avatars',
			'Annotations',
			'Facilitation tools',
			'Shapes',
		])
		// Each group is drawn under the one before it: a visible separation.
		for (let i = 1; i < groups.length; i++) {
			expect(groups[i]?.top ?? 0).toBeGreaterThanOrEqual(groups[i - 1]?.top ?? 0)
		}
	})

	test('The palette holds no laser pointer tile', async ({ page }) => {
		// The 35 shape tiles, the Legend, Cards and Import image
		// buttons, nothing else: the laser pointer is a page mode, not a kind.
		await expect(tiles(page)).toHaveCount(35)
		await expect(paletteButtons(page)).toHaveCount(35 + 3)
		await expect(page.getByTestId('palette').locator('[data-laser-tile]')).toHaveCount(0)
		await expect(page.getByTestId('palette-group-laser')).toHaveCount(0)
		const names = await paletteButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('aria-label') ?? ''),
		)
		expect(names).not.toContain('Laser pointer')
		// Nothing in the palette turns the mode on: arming a tile leaves it off.
		await tile(page, 'crewGovernance').click()
		const laser = await page.evaluate(() => window.__e2e?.laser())
		expect(laser?.on).toBe(false)
	})

	test('The Facilitation tools group holds its tiles and buttons in order', async ({ page }) => {
		const group = page.getByTestId('palette-group-facilitation')
		await expect(group).toHaveAttribute('aria-label', 'Facilitation tools')
		// It is the group right before the Shapes group (change `shapes-core`).
		const order = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(order.at(-2)).toBe('palette-group-facilitation')
		expect(order.at(-1)).toBe('palette-group-shapes')
		const ids = await group
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			'palette-postIt',
			'palette-text',
			'palette-frame',
			'palette-legend',
			'palette-cards',
			'palette-import-image',
		])
		// The three tiles show a pressed state, the three buttons never do (change `frames`).
		for (const id of ids.slice(0, 3))
			await expect(page.getByTestId(id ?? ''), id ?? '').toHaveAttribute('aria-pressed', 'false')
		for (const id of ids.slice(3))
			await expect(page.getByTestId(id ?? ''), id ?? '').not.toHaveAttribute('aria-pressed', /.*/)
	})

	test('The Import image button is in the Facilitation tools group and not in the File group', async ({
		page,
	}) => {
		const button = page
			.getByTestId('palette-group-facilitation')
			.getByTestId('palette-import-image')
		await expect(button).toBeVisible()
		const last = await page
			.getByTestId('palette-group-facilitation')
			.locator('button')
			.last()
			.getAttribute('data-testid')
		expect(last).toBe('palette-import-image')
		// The File group of the top bar holds no Import image button.
		const fileIds = (await buttonsOf(fileGroup(page))).map((b) => b.id)
		expect(fileIds).not.toContain('palette-import-image')
		expect(fileIds).not.toContain('import-image-button')
		await expect(fileGroup(page).getByRole('button', { name: 'Import image' })).toHaveCount(0)
		// Same name and pictogram as the button had in the File group.
		await expect(button).toHaveAttribute('aria-label', 'Import image')
		expect(await button.locator('svg').count()).toBeGreaterThan(0)
		await button.hover()
		await expect(tooltip(page)).toHaveText('Import image')
	})

	test('The Annotations group holds exactly the stars, the badges and the Teaming Options', async ({
		page,
	}) => {
		const ids = await page
			.getByTestId('palette-group-annotation')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual(['palette-starMaintenance', 'palette-lifecycleBadge', 'palette-teamSteady'])
		for (const id of ids)
			await expect(
				page.locator(`[data-testid="palette"] [data-testid="${id}"]`),
				`${id} is in one group only`,
			).toHaveCount(1)
	})

	test('The groups are in the order of the spec', async ({ page }) => {
		const groups = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((nodes) =>
				nodes.map((n) => ({
					id: n.getAttribute('data-testid'),
					top: Math.round(n.getBoundingClientRect().top),
					buttons: [...n.querySelectorAll('button')].map((b) =>
						(b.getAttribute('data-testid') ?? '').replace('palette-', ''),
					),
				})),
			)
		expect(groups.map((g) => g.id)).toEqual([
			'palette-group-base-turf',
			'palette-group-crew',
			'palette-group-forum',
			'palette-group-person',
			'palette-group-annotation',
			'palette-group-facilitation',
			'palette-group-shapes',
		])
		// Each group lies under the one before it.
		for (let i = 1; i < groups.length; i++)
			expect(groups[i]?.top ?? 0).toBeGreaterThan(groups[i - 1]?.top ?? 0)
		expect(groups.flatMap((g) => g.buttons)).toEqual([
			...KINDS.slice(0, 26),
			'postIt',
			'text',
			// The Frame tile after the Text tile (change `frames`).
			'frame',
			'legend',
			'cards',
			'import-image',
			...SHAPES,
		])
	})

	test('The Import image button is operable with the keyboard', async ({ page }) => {
		const button = page.getByTestId('palette-import-image')
		await button.focus()
		await expect(button).toBeFocused()
		for (const key of ['Enter', 'Space']) {
			const chooser = page.waitForEvent('filechooser')
			await page.keyboard.press(key)
			await (await chooser).setFiles([])
			await expect(button).toBeFocused()
			expect(await pressedTools(page)).toEqual([])
		}
		// Tab reaches it from the Cards button.
		await page.getByTestId('palette-cards').focus()
		await page.keyboard.press('Tab')
		await expect(button).toBeFocused()
	})

	test('The Base tile creates a Strongly Aligned Base', async ({ page }) => {
		await tile(page, 'baseStronglyAligned').click()
		await click(page, { x: 640, y: 360 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['baseStronglyAligned'])
		expect(await pressedTools(page)).toEqual([])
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

	test('The Shapes group closes the palette', async ({ page }) => {
		const groups = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((nodes) =>
				nodes.map((n) => ({
					id: n.getAttribute('data-testid'),
					name: n.getAttribute('aria-label'),
				})),
			)
		expect(groups.at(-1)).toEqual({ id: 'palette-group-shapes', name: 'Shapes' })
		expect(groups.at(-2)?.id).toBe('palette-group-facilitation')
		const ids = await page
			.getByTestId('palette-group-shapes')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual(SHAPES.map((k) => `palette-${k}`))
		// Six tiles and no command: every item shows a pressed state.
		for (const id of ids)
			await expect(page.getByTestId(id ?? ''), id ?? '').toHaveAttribute('aria-pressed', 'false')
	})

	test('The Frame tile arms the frame tool', async ({ page }) => {
		await tile(page, 'frame').click()
		expect(await pressedTools(page)).toEqual(['frame'])
		await click(page, { x: 640, y: 360 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['frame'])
		expect(await pressedTools(page)).toEqual([])
	})

	test('A Shapes tile arms its tool', async ({ page }) => {
		await tile(page, 'shapeDiamond').click()
		expect(await pressedTools(page)).toEqual(['shapeDiamond'])
		await click(page, { x: 640, y: 360 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['shapeDiamond'])
		expect(await pressedTools(page)).toEqual([])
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

	test('The Annotations group closes the palette', async ({ page }) => {
		// The name is historic: the group follows the Avatars and precedes the Facilitation tools,
		// which the Shapes group follows since `shapes-core`.
		const groups = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(groups.at(-1)).toBe('palette-group-shapes')
		expect(groups.at(-2)).toBe('palette-group-facilitation')
		expect(groups.at(-3)).toBe('palette-group-annotation')
		expect(groups.at(-4)).toBe('palette-group-person')
		const buttons = page.getByTestId('palette-group-annotation').locator('button')
		await expect(buttons).toHaveCount(3)
		await expect(buttons.first()).toHaveAttribute('data-testid', 'palette-starMaintenance')
		await expect(buttons.first()).toHaveAttribute('aria-label', 'Maintenance star')
		await expect(buttons.nth(1)).toHaveAttribute('data-testid', 'palette-lifecycleBadge')
		await expect(buttons.nth(1)).toHaveAttribute('aria-label', 'Lifecycle badge')
		await expect(buttons.nth(2)).toHaveAttribute('data-testid', 'palette-teamSteady')
		await expect(buttons.nth(2)).toHaveAttribute('aria-label', 'Steady Team')
	})

	test('The Annotations tile arms the star tool', async ({ page }) => {
		await tile(page, 'starMaintenance').click()
		expect(await pressedTools(page)).toEqual(['starMaintenance'])
	})

	test('The lifecycle badge tile arms the badge tool', async ({ page }) => {
		await page.getByTestId('palette-group-annotation').locator('button').nth(1).click()
		expect(await pressedTools(page)).toEqual(['lifecycleBadge'])
	})

	test('The Steady Team tile arms the team tool', async ({ page }) => {
		await page.getByTestId('palette-group-annotation').locator('button').nth(2).click()
		expect(await pressedTools(page)).toEqual(['teamSteady'])
	})

	test('The avatar tile arms the avatar tool', async ({ page }) => {
		await tile(page, 'avatarLead').click()
		expect(await pressedTools(page)).toEqual(['avatarLead'])
	})

	test('Pressing another tile replaces the tool', async ({ page }) => {
		await tile(page, 'crewPlatform').click()
		await tile(page, 'forumMarket').click()
		expect(await pressedTools(page)).toEqual(['forumMarket'])
	})

	test('Escape disarms the tile', async ({ page }) => {
		await tile(page, 'turfTeamOfTeams').click()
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
		await tile(page, 'turfTeamOfTeams').click()
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plan')
		expect(await pressedTools(page)).toEqual(['turfTeamOfTeams'])
	})
})

test.describe('A tile looks like the shape it creates', () => {
	const body = (page: Page, kind: string) => tile(page, kind).locator('[data-part="body"]')

	test('A Crew tile has the fill of its type', async ({ page }) => {
		await expect(body(page, 'crewCapability')).toHaveAttribute('fill', '#fa5a5a')
		await expect(body(page, 'crewFacilitation')).toHaveAttribute('fill', '#715afa')
		await expect(body(page, 'crewCapability')).toHaveAttribute('stroke', '#000')
		await expect(tile(page, 'crewCapability').locator('[data-part="icon"]')).toHaveCount(1)
	})

	test('The Base tile shows the outline of its type', async ({ page }) => {
		await expect(body(page, 'baseStronglyAligned')).toHaveAttribute('stroke-dasharray', /./)
		await expect(body(page, 'baseStronglyAligned')).toHaveAttribute('fill', 'none')
		expect(await body(page, 'baseStronglyAligned').evaluate((n) => n.tagName.toLowerCase())).toBe(
			'ellipse',
		)
		// The house sits astride the bottom of the circle.
		const icon = tile(page, 'baseStronglyAligned').locator('[data-part="icon"]')
		const [iconY, iconH] = await Promise.all([icon.getAttribute('y'), icon.getAttribute('height')])
		expect(Number(iconY) + Number(iconH) / 2).toBeCloseTo(32 - 1, 3)
		await expect(icon).toHaveCount(1)
	})

	test('The Turf tile shows the Team of Teams pictogram', async ({ page }) => {
		const turf = tile(page, 'turfTeamOfTeams')
		await expect(body(page, 'turfTeamOfTeams')).toHaveAttribute('fill', '#d9d9d9')
		await expect(turf.locator('[data-part="icon"]')).toHaveAttribute(
			'data-icon',
			'turf-team-of-teams',
		)
		// No other Turf type has a tile.
		await expect(tiles(page)).toHaveCount(35)
		for (const kind of ['turf', 'turfHouse', 'turfProductArea', 'turfBusinessUnit']) {
			await expect(tile(page, kind), kind).toHaveCount(0)
		}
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
			FORUMS.map((k) => tile(page, k).evaluate((n) => n.innerHTML)),
		)
		expect(new Set(drawings).size).toBe(10)
	})

	test('The Annotations tile shows a red star', async ({ page }) => {
		const icon = tile(page, 'starMaintenance').locator('[data-part="icon"]')
		await expect(icon).toHaveCount(1)
		await expect(icon).toHaveAttribute('data-icon', 'star')
		await expect(icon).toHaveAttribute('style', /color:\s*#c20606/)
		expect(((await tile(page, 'starMaintenance').innerText()) ?? '').trim()).toBe('')
		await expect(tile(page, 'starMaintenance').locator('[data-part="icon-disc"]')).toHaveCount(0)
		await expect(tile(page, 'starMaintenance').locator('[data-part="body"]')).toHaveCount(0)
	})

	test('The Steady Team tile shows its circle and arrows', async ({ page }) => {
		const team = tile(page, 'teamSteady')
		const circle = team.locator('[data-part="team-circle"]')
		await expect(circle).toHaveAttribute('data-dashed', 'false')
		await expect(team.locator('[data-part="team-dot"]')).toHaveCount(4)
		const arrows = team.locator('[data-part="team-arrow"]')
		await expect(arrows).toHaveCount(2)
		const lengths = await arrows.evaluateAll((nodes) =>
			nodes.map((n) => Number(n.getAttribute('data-length'))),
		)
		// Long arrows: from the circle to the edge of the drawing, the same on both sides.
		expect(lengths[0]).toBeCloseTo(lengths[1] ?? Number.NaN, 9)
		expect(lengths[0]).toBeGreaterThan(0.5 * Number(await circle.getAttribute('r')))
		// No text, no pictogram and no disc.
		expect(((await team.innerText()) ?? '').trim()).toBe('')
		await expect(team.locator('[data-part="icon"], [data-part="icon-disc"]')).toHaveCount(0)
	})

	test('The lifecycle badge tile shows the first stage', async ({ page }) => {
		const badge = tile(page, 'lifecycleBadge')
		await expect(badge.locator('[data-part="badge-disc"]')).toHaveAttribute('fill', '#610348')
		// The numeral is a vector stroke: a tile holds no text at all.
		const numeral = badge.locator('[data-part="badge-number"]')
		await expect(numeral).toHaveAttribute('data-numeral', '1')
		await expect(numeral).toHaveAttribute('stroke', '#ffffff')
		await expect(badge.locator('[data-part="badge-icon"]')).toHaveAttribute(
			'data-icon',
			'badge-initiation',
		)
		// No other visible text.
		expect(((await badge.innerText()) ?? '').trim()).toBe('')
	})

	test('The four avatar tiles differ', async ({ page }) => {
		const drawings = await Promise.all(
			AVATARS.map((k) => tile(page, k).evaluate((n) => n.innerHTML)),
		)
		expect(new Set(drawings).size).toBe(4)
	})
})

test.describe('The remaining toolbar commands keep their behavior', () => {
	test('Save still downloads the document', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const saved = await saveFile(page)
		expect(saved.name).toMatch(/\.ttufx$/)
		expect(readTtufx(saved.bytes).document.shapes).toEqual([
			expect.objectContaining({ id: 'A', kind: 'base' }),
		])
	})

	test('The Save As button downloads the document in the web build', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const saved = await saveFile(page)
		const savedAs = await saveFile(page, 'saveAsButton')
		expect(savedAs.name).toMatch(/\.ttufx$/)
		expect(savedAs.name).toBe(saved.name)
		expect(readTtufx(savedAs.bytes).document.shapes).toEqual([
			expect.objectContaining({ id: 'A', kind: 'base' }),
		])
		expect(readTtufx(savedAs.bytes).document).toEqual(readTtufx(saved.bytes).document)
	})

	test('Open still loads a file', async ({ page }) => {
		const document = { shapes: [base('Z', 300, 300)] }
		const opened = await openFile(page, buildTtufx({ document }))
		expect((await readDocument(opened)).shapes.map((s) => s.id)).toEqual(['Z'])
	})

	test('The switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(baseSwitch(page))
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await pressBehaviorSwitch(page, 'non-overlap-switch')
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(baseSwitch(page))).not.toBe(before)
		expect(((await baseSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The switch still turns the rule off', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), base('B', 500, 100)] })
		await pressBehaviorSwitch(page, 'non-overlap-switch')
		await drag(page, { x: 100, y: 200 }, { x: 600, y: 200 })
		expect((await readShape(page, 'A')).x).toBe(600)
		expect((await readDocument(page)).settings?.nonOverlap).toBe(false)
	})

	test('The member resize switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(memberSwitch(page))
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await pressBehaviorSwitch(page, 'member-resize-switch')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(memberSwitch(page))).not.toBe(before)
		expect(((await memberSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The member scaling switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(scaleSwitch(page))
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(scaleSwitch(page))).not.toBe(before)
		expect(((await scaleSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The shadows switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(shadowsSwitch(page))
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await pressBehaviorSwitch(page, 'shadows-switch')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(shadowsSwitch(page))).not.toBe(before)
		expect(((await shadowsSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The guides switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(guidesSwitch(page))
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await pressBehaviorSwitch(page, 'guides-toggle')
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await drawing(guidesSwitch(page))).not.toBe(before)
		expect(((await guidesSwitch(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The guides switch turns the guides off', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 60, 40)],
		})
		await pressBehaviorSwitch(page, 'guides-toggle')
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'false')
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(504)
		expect((await readGuides(page)).lines).toEqual([])
		await release(page)
		expect((await readDocument(page)).settings?.guides).toBe(false)
	})

	test('The member scaling switch turns the rule off', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{ id: 'L', kind: 'crewPlatform', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
			],
		})
		await pressBehaviorSwitch(page, 'scale-members-switch')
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
		await openBehaviorPanel(page)
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		const names = await Promise.all(
			[baseSwitch(page), memberSwitch(page)].map((s) => s.getAttribute('aria-label')),
		)
		expect(names[0]).not.toBe(names[1])
		expect(await drawing(baseSwitch(page))).not.toBe(await drawing(memberSwitch(page)))
		await pressBehaviorSwitch(page, 'member-resize-switch')
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'false')
	})

	test('The three switches are three controls', async ({ page }) => {
		await openBehaviorPanel(page)
		const switches = [baseSwitch(page), memberSwitch(page), scaleSwitch(page)]
		for (const s of switches) await expect(s).toHaveAttribute('aria-checked', 'true')
		const names = await Promise.all(switches.map((s) => s.getAttribute('aria-label')))
		const drawings = await Promise.all(switches.map((s) => drawing(s)))
		expect(new Set(names).size).toBe(3)
		expect(new Set(drawings).size).toBe(3)
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
	})

	test('The four switches are four controls', async ({ page }) => {
		await openBehaviorPanel(page)
		const switches = [baseSwitch(page), memberSwitch(page), scaleSwitch(page), shadowsSwitch(page)]
		for (const s of switches) await expect(s).toHaveAttribute('aria-checked', 'true')
		const names = await Promise.all(switches.map((s) => s.getAttribute('aria-label')))
		const drawings = await Promise.all(switches.map((s) => drawing(s)))
		expect(new Set(names).size).toBe(4)
		expect(new Set(drawings).size).toBe(4)
		await pressBehaviorSwitch(page, 'shadows-switch')
		await expect(baseSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'false')
	})
})

test.describe('The grid and the magnet each have a switch in the settings panel', () => {
	// The switches are in the settings panel, which the user unfolds first (change `top-bar-tidy`).
	test.beforeEach(async ({ page }) => {
		await openBehaviorPanel(page)
	})

	test('The two toggles are off at start', async ({ page }) => {
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'false')
		const off = [await drawing(gridToggle(page)), await drawing(snapToggle(page))]
		await pressBehaviorSwitch(page, 'grid-toggle')
		expect(await drawing(gridToggle(page))).not.toBe(off[0])
		await pressBehaviorSwitch(page, 'grid-toggle')
		expect(await drawing(gridToggle(page))).toBe(off[0])
	})

	test('The grid switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(gridToggle(page))
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		await pressBehaviorSwitch(page, 'grid-toggle')
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'true')
		expect(await drawing(gridToggle(page))).not.toBe(before)
		expect(((await gridToggle(page).textContent()) ?? '').trim()).toBe('')
	})

	test('The snap switch shows its state with the icon', async ({ page }) => {
		const before = await drawing(snapToggle(page))
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'false')
		await pressBehaviorSwitch(page, 'snap-toggle')
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'true')
		expect(await drawing(snapToggle(page))).not.toBe(before)
		expect(((await snapToggle(page).textContent()) ?? '').trim()).toBe('')
	})

	test('Every switch of the panel is a different control', async ({ page }) => {
		const switches = [
			baseSwitch(page),
			memberSwitch(page),
			scaleSwitch(page),
			shadowsSwitch(page),
			guidesSwitch(page),
			gridToggle(page),
			snapToggle(page),
		]
		await expect(page.getByRole('switch')).toHaveCount(7)
		for (const [i, s] of switches.entries()) {
			await expect(s).toHaveAttribute('aria-checked', i < 5 ? 'true' : 'false')
		}
		const names = await Promise.all(switches.map((s) => s.getAttribute('aria-label')))
		const drawings = await Promise.all(switches.map((s) => drawing(s)))
		expect(new Set(names).size).toBe(7)
		expect(new Set(drawings).size).toBe(7)
	})

	test('Pressing a toggle leaves the other switches as they were', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'true')
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'false')
		for (const s of [baseSwitch(page), memberSwitch(page), scaleSwitch(page), shadowsSwitch(page)])
			await expect(s).toHaveAttribute('aria-checked', 'true')
	})
})

test.describe('The four avatar tiles show their faces and roles', () => {
	test('The first avatar tile shows the default face', async ({ page }) => {
		await expect(tile(page, 'avatar').locator('[data-part="disc"]')).toHaveAttribute(
			'fill',
			'#ffffff',
		)
		await expect(tile(page, 'avatar').locator('[data-part="ring"]')).toHaveCount(0)
		await expect(tile(page, 'avatar').locator('[data-part="face"]')).toHaveAttribute(
			'data-glyph',
			'grinning-face',
		)
		expect(await tile(page, 'avatar').evaluate((n) => n.textContent?.trim())).toBe('')
	})

	test('The other Member avatar tiles show their faces', async ({ page }) => {
		for (const [kind, face] of [
			['avatarSlightlySmiling', 'slightly-smiling-face'],
			['avatarRobot', 'robot-01'],
		] as const) {
			await expect(tile(page, kind).locator('[data-part="disc"]'), kind).toHaveAttribute(
				'fill',
				'#ffffff',
			)
			await expect(tile(page, kind).locator('[data-part="ring"]'), kind).toHaveCount(0)
			await expect(tile(page, kind).locator('[data-part="face"]'), kind).toHaveAttribute(
				'data-glyph',
				face,
			)
		}
	})

	test('The Lead avatar tile shows the grey disc', async ({ page }) => {
		const lead = tile(page, 'avatarLead')
		await expect(lead.locator('[data-part="disc"]')).toHaveAttribute('fill', '#d8d8d8')
		await expect(lead.locator('[data-part="ring"]')).toHaveCount(2)
		for (const ring of await lead.locator('[data-part="ring"]').all()) {
			await expect(ring).toHaveAttribute('stroke', '#000')
		}
		await expect(lead.locator('[data-part="face"]')).toHaveAttribute(
			'data-glyph',
			'smiling-face-with-smiling-eyes',
		)
	})

	test('The avatar tiles are named in both languages', async ({ browser }) => {
		for (const [locale, names, family] of [
			['fr-FR', AVATAR_NAMES_FR, 'Avatars'],
			['en-US', AVATAR_NAMES_EN, 'Avatars'],
		] as const) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			for (const [i, kind] of AVATARS.entries()) {
				const label = String(names[i] ?? '')
				await expect(tile(page, kind), kind).toHaveAttribute('aria-label', label)
				await tile(page, kind).hover()
				await expect(tooltip(page)).toHaveText(label)
			}
			expect(new Set(names).size).toBe(4)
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
		// 35 shape tiles, including Start and Subprocess.
		expect(keys).toHaveLength(35)
		expect(keys.indexOf('text')).toBe(keys.indexOf('postIt') + 1)
		await expect(page.getByTestId('palette-group-facilitation').locator('button')).toHaveCount(6)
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

test.describe('A palette tile shows the default disc of its kind', () => {
	/** The disc of a tile and the pictogram it carries, as the tile draws them. */
	async function tileDisc(page: Page, kind: string) {
		const icon = tile(page, kind).locator('[data-part="icon"]')
		const disc = tile(page, kind).locator('[data-part="icon-disc"]')
		const attrs = async (node: Locator, names: string[]) =>
			Promise.all(names.map(async (n) => Number(await node.getAttribute(n))))
		const [x, y, width, height] = await attrs(icon, ['x', 'y', 'width', 'height'])
		const [cx, cy, r] = await attrs(disc, ['cx', 'cy', 'r'])
		const fill = await disc.getAttribute('fill')
		return {
			icon: { x: x ?? 0, y: y ?? 0, w: width ?? 0, h: height ?? 0 },
			disc: { cx: cx ?? 0, cy: cy ?? 0, r: r ?? 0 },
			fill,
		}
	}

	test('A Crew tile shows a white disc behind its pictogram', async ({ page }) => {
		const { icon, disc, fill } = await tileDisc(page, 'crewCapability')
		expect(fill).toBe('#ffffff')
		expect(disc.r).toBeGreaterThan(icon.w / 2)
		expect(disc.cx).toBeCloseTo(icon.x + icon.w / 2, 3)
		expect(disc.cy).toBeCloseTo(icon.y + icon.h / 2, 3)
		// Above the figure of the tile and under its pictogram.
		const order = await tile(page, 'crewCapability')
			.locator('[data-part="body"], [data-part="icon-disc"], [data-part="icon"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-part')))
		expect(order).toEqual(['body', 'icon-disc', 'icon'])
	})

	test('A Base tile shows a white disc behind its house', async ({ page }) => {
		const { icon, disc, fill } = await tileDisc(page, 'baseStronglyAligned')
		expect(fill).toBe('#ffffff')
		expect(disc.cx).toBeCloseTo(icon.x + icon.w / 2, 3)
		expect(disc.cy).toBeCloseTo(icon.y + icon.h / 2, 3)
	})

	test('A Forum and a Turf tile show a white disc', async ({ page }) => {
		for (const kind of ['forumRegional', 'turfTeamOfTeams']) {
			const { icon, disc, fill } = await tileDisc(page, kind)
			expect(fill, kind).toBe('#ffffff')
			expect(disc.r, kind).toBeGreaterThan(icon.w / 2)
			expect(disc.cx, kind).toBeCloseTo(icon.x + icon.w / 2, 3)
		}
	})

	test('A tile without a pictogram shows no disc', async ({ page }) => {
		for (const kind of [
			'avatar',
			'avatarSlightlySmiling',
			'avatarRobot',
			'avatarLead',
			'postIt',
			'text',
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		]) {
			await expect(tile(page, kind).locator('[data-part="icon-disc"]'), kind).toHaveCount(0)
		}
		await expect(laserTile(page).locator('[data-part="icon-disc"]')).toHaveCount(0)
	})
})

test.describe('The Shapes tiles show the outline of their shape', () => {
	test('The four Shapes tiles are four outlines', async ({ page }) => {
		const drawings: string[] = []
		for (const kind of SHAPES.slice(0, 4)) {
			const button = tile(page, kind)
			await expect(button, kind).toHaveText('')
			const facts = await button.evaluate((n) => {
				const drawn = [
					...n.querySelectorAll('svg ellipse, svg rect, svg polygon, svg path, svg circle'),
				]
				return {
					count: drawn.length,
					fills: drawn.map((e) => getComputedStyle(e).fill),
					strokes: drawn.map((e) => e.getAttribute('stroke') ?? getComputedStyle(e).stroke),
					discs: n.querySelectorAll('[data-part="icon-disc"], [data-part="icon-backing"]').length,
					icon: n.querySelector('[data-tile-icon]')?.getAttribute('data-tile-icon') ?? null,
					html: n.querySelector('svg')?.innerHTML ?? '',
				}
			})
			// An outline pictogram of its own: drawn, no fill, no disc.
			expect(facts.icon, kind).toBe(`shape-${kind.replace('shape', '').toLowerCase()}`)
			expect(facts.count, kind).toBeGreaterThan(0)
			for (const fill of facts.fills) expect(fill, kind).toBe('none')
			expect(facts.discs, kind).toBe(0)
			drawings.push(facts.html)
		}
		// Four different drawings.
		expect(new Set(drawings).size).toBe(4)
	})

	test('The Shapes tiles are named', async ({ page }) => {
		const names = ['Oval', 'Rectangle', 'Diamond', 'Triangle']
		for (const [i, kind] of SHAPES.slice(0, 4).entries()) {
			await expect(tile(page, kind)).toHaveAttribute('aria-label', names[i] ?? '')
			await tile(page, kind).hover()
			await expect(tooltip(page)).toHaveText(names[i] ?? '')
		}
	})

	test('The flowchart tiles show their defining marks', async ({ page }) => {
		const start = tile(page, 'shapeStart')
		const subprocess = tile(page, 'shapeSubprocess')
		await start.scrollIntoViewIfNeeded()
		for (const [button, name] of [
			[start, 'Start'],
			[subprocess, 'Subprocess'],
		] as const) {
			await expect(button).toHaveText('')
			await expect(button).toHaveAccessibleName(name)
			await button.hover()
			await expect(tooltip(page)).toHaveText(name)
		}
		const rings = start.locator('svg circle')
		await expect(rings).toHaveCount(2)
		const circles = await rings.evaluateAll((nodes) =>
			nodes.map((node) => [
				node.getAttribute('cx'),
				node.getAttribute('cy'),
				getComputedStyle(node).fill,
			]),
		)
		expect(circles[0]?.slice(0, 2)).toEqual(circles[1]?.slice(0, 2))
		expect(circles[0]?.[2]).toBe('none')
		expect(circles[1]?.[2]).not.toBe('none')
		await expect(subprocess.locator('svg rect')).toHaveCount(1)
		await expect(subprocess.locator('svg line')).toHaveCount(2)
	})

	test('The flowchart tiles work with the keyboard', async ({ page }) => {
		for (const [kind, key, x] of [
			['shapeStart', 'Enter', 400],
			['shapeSubprocess', 'Space', 650],
		] as const) {
			await tile(page, kind).focus()
			await page.keyboard.press(key)
			expect(await pressedTools(page)).toEqual([kind])
			await click(page, { x, y: 360 })
			expect(await pressedTools(page)).toEqual([])
		}
		expect((await readShapes(page)).map((shape) => shape.kind)).toEqual([
			'shapeStart',
			'shapeSubprocess',
		])
	})

	test('A Shapes tile works with the keyboard', async ({ page }) => {
		await tile(page, 'shapeTriangle').focus()
		await page.keyboard.press('Enter')
		expect(await pressedTools(page)).toEqual(['shapeTriangle'])
		await click(page, { x: 640, y: 360 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => [s.kind, s.w, s.h])).toEqual([['shapeTriangle', 120, 104]])
		expect(await pressedTools(page)).toEqual([])
	})
})

test.describe('The Frame tile shows a dashed rectangle', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The Frame tile shows a dashed blue rectangle', async ({ page }) => {
		const button = tile(page, 'frame')
		await expect(button).toHaveText('')
		const facts = await button.evaluate((n) => {
			const rect = n.querySelector('svg [data-part="tile-frame"]')
			const bar = n.querySelector('svg [data-part="tile-frame-name"]')
			return {
				fill: rect ? getComputedStyle(rect).fill : null,
				stroke: rect?.getAttribute('stroke') ?? null,
				dash: rect?.getAttribute('stroke-dasharray') ?? null,
				w: Number(rect?.getAttribute('width')),
				h: Number(rect?.getAttribute('height')),
				x: Number(rect?.getAttribute('x')),
				y: Number(rect?.getAttribute('y')),
				bar: bar
					? {
							stroke: bar.getAttribute('stroke'),
							x1: Number(bar.getAttribute('x1')),
							y1: Number(bar.getAttribute('y1')),
						}
					: null,
			}
		})
		expect(facts.fill).toBe('none')
		expect(facts.stroke).toBe('#2f80ed')
		expect(facts.dash).not.toBeNull()
		expect(facts.w / facts.h).toBeCloseTo(16 / 9, 6)
		// A bar of the same blue above the top left corner stands for the name.
		expect(facts.bar?.stroke).toBe('#2f80ed')
		expect(facts.bar?.x1).toBe(facts.x)
		expect(facts.bar?.y1 ?? 0).toBeLessThan(facts.y)
		await expect(button).toHaveAttribute('aria-label', 'Frame')
	})

	test('The Frame tile works with the keyboard', async ({ page }) => {
		await tile(page, 'frame').focus()
		await page.keyboard.press('Enter')
		expect(await pressedTools(page)).toEqual(['frame'])
		await click(page, { x: 640, y: 360 })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => [s.kind, s.w, s.h])).toEqual([['frame', 1280, 720]])
		expect(await pressedTools(page)).toEqual([])
	})
})

test.describe('The page has a base font', () => {
	test('A local board has the base font', async ({ page }) => {
		const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily)
		expect(family).toMatch(/^system-ui/)
	})
})
