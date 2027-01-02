import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import { dictionaries, type Key } from '../../apps/editor/src/i18n'
import {
	addCard,
	avatar,
	badge,
	badgeControls,
	bar,
	base,
	buildTtufx,
	cardsButton,
	cardsClose,
	cardsDialog,
	cardsMessage,
	cardsPanel,
	cardsTabs,
	chooseLanguage,
	click,
	closeCards,
	closeToolsAndList,
	connector,
	createShape,
	deckButton,
	editingId,
	editorSelection,
	editorText,
	escapePageListAfterDialog,
	exportAs,
	exportButton,
	exportCancel,
	exportConfirm,
	exportDialog,
	exportMessage,
	exportSize,
	fileOf,
	formatOption,
	frame,
	freeText,
	gridToggleOfExport,
	installHostCommands,
	isMac,
	NO_SHADOWS,
	openBackgroundDialog,
	openBehaviorPanel,
	openCards,
	openEditor,
	openEditorFor,
	openEditorInFrench,
	openExport,
	openFile,
	openFileRefused,
	openFileUnanswered,
	openPageList,
	openPanel,
	openProperties,
	openToolsDialog,
	outlineOf,
	pageAction,
	pageActions,
	pageActionsMenu,
	pageControl,
	pageCreateRow,
	pageListMenu,
	pageListNames,
	pageRow,
	pagesNamed,
	postIt,
	presentationEmpty,
	presentationLive,
	presentButton,
	pressEscape,
	pressedTools,
	propertiesAuthor,
	propertiesDescription,
	propertiesFrameRatio,
	propertiesLanguage,
	propertiesPresentation,
	propertiesTitle,
	readDocument,
	readShape,
	readTtufx,
	saveFile,
	scaleOption,
	scopeOption,
	seed,
	selectedIds,
	sendLanguageCommand,
	setCamera,
	setExportChoices,
	setProperties,
	slideButton,
	thumb,
	toolSwitch,
	toScreen,
	valignButton,
	valignGroup,
	withoutLanguage,
} from './helpers'

const name = (page: Page, testId: string) => page.getByTestId(testId).getAttribute('aria-label')

const FRENCH = {
	open: 'Ouvrir',
	save: 'Enregistrer',
	base: 'Base fortement alignée',
	crew: 'Crew gouvernance',
	forum: 'Forum régional',
	postIt: 'Post-it',
	nonOverlap: 'Les Bases ne se chevauchent pas',
	memberNonOverlap: "Le redimensionnement s'arrête aux autres Bases",
	shadows: 'Les formes projettent une ombre',
	grid: 'Afficher la grille',
	snap: 'Aligner sur la grille',
	guides: "Repères d'alignement",
	properties: 'Propriétés',
}
const ENGLISH = {
	open: 'Open',
	save: 'Save',
	base: 'Strongly Aligned Base',
	crew: 'Governance Crew',
	forum: 'Regional Forum',
	postIt: 'Post-it',
	nonOverlap: 'Bases do not overlap',
	memberNonOverlap: 'Resizing stops at other Bases',
	shadows: 'Shapes cast a shadow',
	grid: 'Show the grid',
	snap: 'Snap to the grid',
	guides: 'Alignment guides',
	properties: 'Properties',
}

/** The accessible names of the commands and of a tile of each family, in the current language. */
async function expectLabels(page: Page, labels: typeof FRENCH): Promise<void> {
	expect(await name(page, 'open-button')).toBe(labels.open)
	expect(await name(page, 'save-button')).toBe(labels.save)
	expect(await name(page, 'non-overlap-switch')).toBe(labels.nonOverlap)
	expect(await name(page, 'member-resize-switch')).toBe(labels.memberNonOverlap)
	expect(await name(page, 'shadows-switch')).toBe(labels.shadows)
	expect(await name(page, 'grid-toggle')).toBe(labels.grid)
	expect(await name(page, 'snap-toggle')).toBe(labels.snap)
	expect(await name(page, 'guides-toggle')).toBe(labels.guides)
	expect(await name(page, 'properties-button')).toBe(labels.properties)
	expect(await name(page, 'palette-baseStronglyAligned')).toBe(labels.base)
	expect(await name(page, 'palette-crewGovernance')).toBe(labels.crew)
	expect(await name(page, 'palette-forumRegional')).toBe(labels.forum)
	expect(await name(page, 'palette-postIt')).toBe(labels.postIt)
}

test.describe('The interface speaks English unless the document records French', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-CA' })

		test('A French locale starts in English', async ({ page }) => {
			await openEditor(page)
			await expectLabels(page, ENGLISH)
			await expect(page.locator('html')).toHaveAttribute('lang', 'en')
			expect((await readDocument(page)).language).toBeUndefined()
		})

		test('A French locale does not hide the choice of French', async ({ page }) => {
			await openEditor(page)
			await expectLabels(page, ENGLISH)
			await chooseLanguage(page, 'fr')
			await expectLabels(page, FRENCH)
			await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
			expect((await readDocument(page)).language).toBe('fr')
		})

		test('Messages follow the language', async ({ page }) => {
			await openEditorInFrench(page)
			await openFileRefused(page, buildTtufx({ omit: ['document.json'] }))
			await expect(page.getByRole('alert')).toContainText('pas un document valide')
			await chooseLanguage(page, 'en')
			await expect(page.getByRole('alert')).toContainText('not a valid document')
			await chooseLanguage(page, 'fr')
			await openFileRefused(page, buildTtufx({ manifest: { format: 'ttufx', formatVersion: 3 } }))
			await expect(page.getByRole('alert')).toContainText('plus récente')
		})

		test('Messages follow the language for a blocked window', async ({ page }) => {
			await openEditorInFrench(page)
			await page.evaluate(() => {
				window.open = () => null
			})
			await openFileUnanswered(page, buildTtufx())
			await expect(page.getByRole('alert')).toContainText('bloqué la nouvelle fenêtre')
			await expect(page.getByTestId('file-alert-link')).toHaveText('Ouvrir le document')
			await chooseLanguage(page, 'en')
			await expect(page.getByRole('alert')).toContainText('blocked the new window')
			await expect(page.getByTestId('file-alert-link')).toHaveText('Open the document')
		})
	})

	test.describe('with a German locale', () => {
		test.use({ locale: 'de-DE' })

		test('Any other locale starts in English', async ({ page }) => {
			await openEditor(page)
			await expectLabels(page, ENGLISH)
			await expect(page.locator('html')).toHaveAttribute('lang', 'en')
			expect((await readDocument(page)).language).toBeUndefined()
		})
	})

	test.describe('with an English locale', () => {
		test.use({ locale: 'en-US' })

		test('Switching changes every label at once', async ({ page }) => {
			await openEditor(page)
			await expectLabels(page, ENGLISH)
			// A marker that a reload would erase.
			await page.evaluate(() => {
				;(window as unknown as { __marker: number }).__marker = 1
			})
			await chooseLanguage(page, 'fr')
			await expectLabels(page, FRENCH)
			// The tooltip is in the new language as well.
			await page.getByTestId('save-button').hover()
			await expect(page.getByRole('tooltip')).toHaveText('Enregistrer')
			expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(
				1,
			)
		})

		test('Switching leaves the session as it is', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [base('A', 300, 100)] })
			await click(page, { x: 300, y: 200 })
			await page.getByTestId('palette-crewBar').click()
			const document = await readDocument(page)
			await chooseLanguage(page, 'fr')
			expect(await selectedIds(page)).toEqual(['A'])
			expect(await pressedTools(page)).toEqual(['crewBar'])
			const after = await readDocument(page)
			// The shapes and the settings are unchanged, and the document records the choice.
			expect(after.shapes).toEqual(document.shapes)
			expect(after.settings).toEqual(document.settings)
			expect(after.language).toBe('fr')
		})

		test('The language of a document is remembered by its file', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [base('A', 300, 100)] })
			await chooseLanguage(page, 'fr')
			const file = await saveFile(page)
			expect(readTtufx(file.bytes).document.language).toBe('fr')
			// A fresh window, on the same English host, opens the file and follows it.
			const opened = await openFile(page, file.bytes)
			await expect(opened.locator('html')).toHaveAttribute('lang', 'fr')
			expect(await name(opened, 'open-button')).toBe('Ouvrir')
			await openProperties(opened)
			await expect(propertiesLanguage(opened)).toHaveValue('fr')
			await pressEscape(opened)
			expect((await readDocument(opened)).language).toBe('fr')
		})
	})
})

// The scenarios of the same requirement that open a file: a second block, for its own locales.
test.describe('The interface speaks English unless the document records French', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('A French file keeps French', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [] })
			const opened = await openFile(page, buildTtufx({ document: { shapes: [], language: 'fr' } }))
			await expect(opened.locator('html')).toHaveAttribute('lang', 'fr')
			expect(await name(opened, 'open-button')).toBe('Ouvrir')
			expect((await readDocument(opened)).language).toBe('fr')
		})

		test('A file without a language opens in English', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [] })
			const opened = await openFile(page, buildTtufx({ document: { shapes: [] } }))
			await expect(opened.locator('html')).toHaveAttribute('lang', 'en')
			expect(await name(opened, 'open-button')).toBe('Open')
			// The document still records nothing: it reads as English wherever it opens.
			expect((await readDocument(opened)).language).toBeUndefined()
		})
	})

	test.describe('with an English locale', () => {
		test.use({ locale: 'en-US' })

		test('A file brings its language to its window', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [] })
			const opened = await openFile(page, buildTtufx({ document: { shapes: [], language: 'fr' } }))
			// The new window follows the language of its document.
			await expect(opened.locator('html')).toHaveAttribute('lang', 'fr')
			expect(await name(opened, 'open-button')).toBe('Ouvrir')
			await openProperties(opened)
			await expect(propertiesLanguage(opened)).toHaveValue('fr')
			await pressEscape(opened)
			expect((await readDocument(opened)).language).toBe('fr')
			// The window where the user asked is left as it is.
			await expect(page.locator('html')).toHaveAttribute('lang', 'en')
			expect(await name(page, 'open-button')).toBe('Open')
			expect((await readDocument(page)).language).toBeUndefined()
		})
	})
})

test.describe('unFIX terms are not translated', () => {
	test.use({ locale: 'fr-FR' })

	test('Base and Turf keep their names', async ({ page }) => {
		await openEditorInFrench(page)
		expect(await name(page, 'palette-baseStronglyAligned')).toContain('Base')
		expect(await name(page, 'palette-turfTeamOfTeams')).toContain('Turf')
		expect(await name(page, 'palette-turfTeamOfTeams')).toBe('Turf Team of Teams')
	})

	test('The Turf type names keep the term', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, {
			shapes: [{ id: 'T', kind: 'turfTeamOfTeams', x: 300, y: 200, w: 393, h: 112 }],
		})
		await click(page, { x: 400, y: 212 })
		const names = await page
			.getByTestId('shape-toolbar')
			.locator('button[data-testid^="turf-kind-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''))
		expect(names.map((n) => n.includes('Turf'))).toEqual([true, true, true, true])
		// The type words of `docs/business_needs/unfix/05-base-turf-gouvernance.md` stay in English.
		for (const word of ['Team of Teams', 'House', 'Product Area', 'Business Unit']) {
			expect(names.some((n) => n.includes(word))).toBe(true)
		}
	})

	test('Crew keeps its name inside a translated phrase', async ({ page }) => {
		await openEditorInFrench(page)
		const label = (await name(page, 'palette-crewGovernance')) ?? ''
		expect(label).toContain('Crew')
		expect(label).not.toBe('Governance Crew')
	})

	test('Forum keeps its name', async ({ page }) => {
		await openEditorInFrench(page)
		expect(await name(page, 'palette-forumRegional')).toContain('Forum')
	})

	for (const locale of ['en-US', 'fr-FR']) {
		test.describe(`in ${locale}`, () => {
			test.use({ locale })

			test('Every kind has a different name', async ({ page }) => {
				await openEditorFor(page, locale)
				const names = await page
					.getByTestId('palette')
					.locator(
						'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"]):not([data-testid="palette-import-image"])',
					)
					.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
				expect(names).toHaveLength(35)
				expect(new Set(names).size).toBe(35)
				// The 53 kinds: the 35 tiles and the eighteen kinds the toolbars, the files, the Legend button, the Import image button, the cards dialog and the clipboard reach.
				const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
				expect(kinds).toHaveLength(53)
				const language = (await page.locator('html').getAttribute('lang')) === 'fr' ? 'fr' : 'en'
				const all = kinds.map((d) => dictionaries[language][d.nameKey as Key])
				for (const name of all) expect((name ?? '').trim()).not.toBe('')
				expect(new Set(all).size).toBe(53)
			})
		})
	}
})

test.describe('The connector is named in both languages', () => {
	test('A connector on the board is named in the language', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })] })
		const group = page.locator('[data-shape-id="k"]')
		await expect(group).toHaveAttribute('aria-label', 'Connector')
		await expect(group.locator('title')).toHaveText('Connector')
		await chooseLanguage(page, 'fr')
		await expect(group).toHaveAttribute('aria-label', 'Connecteur')
		await expect(group.locator('title')).toHaveText('Connecteur')
	})

	test('The stored kind of a connector does not depend on the language', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })] })
		await chooseLanguage(page, 'fr')
		const saved = readTtufx((await saveFile(page)).bytes)
		const shapes = (
			saved.document as unknown as { pages: { shapes: { id: string; kind: string }[] }[] }
		).pages[0]?.shapes
		expect(shapes?.find((s) => s.id === 'k')?.kind).toBe('connector')
	})
})

test.describe('The document holds no interface text', () => {
	test('A document does not know its language', async ({ browser }) => {
		const documents: Document[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await seed(page, { shapes: [] })
			await createShape(page, 'baseStronglyAligned', { x: 400, y: 350 })
			await createShape(page, 'crewBar', { x: 400, y: 350 })
			await createShape(page, 'turfTeamOfTeams', { x: 900, y: 600 })
			documents.push(await readDocument(page))
			await context.close()
		}
		// The French user chose French, which the document records; nothing else differs. None of
		// the shapes is a frame, whose default name is written in the language of the document
		// (spec `i18n` changed by `frames`).
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
		expect(JSON.stringify(documents[0])).not.toMatch(/Crew bar|Barre/)
	})
})

test.describe('The document holds no interface text', () => {
	test('The default name of a frame is written in the language of the document', async ({
		page,
	}) => {
		const names: (string | undefined)[] = []
		for (const language of ['en', 'fr']) {
			await openEditor(page)
			await seed(page, { shapes: [], language })
			await createShape(page, 'frame', { x: 400, y: 350 })
			const { document } = readTtufx((await saveFile(page)).bytes)
			const frame = (document.shapes as { kind: string; name?: string }[]).find(
				(s) => s.kind === 'frame',
			)
			names.push(frame?.name)
		}
		expect(names).toEqual(['Frame 1', 'Cadre 1'])
	})
})

test.describe('The text controls are translated', () => {
	test.use({ locale: 'fr-CA' })

	/** Opens a post-it holding `text` and selects all of it. */
	async function openSelected(page: Page, text: string): Promise<void> {
		await installHostCommands(page)
		await openEditorInFrench(page)
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, text)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+a`)
		await expect.poll(async () => (await editorSelection(page))?.text).toBe(text)
	}

	/**
	 * Changes the language with something open: the command of the View menu, which a modal
	 * Properties dialog could not do without closing the text (`installHostCommands`).
	 */
	const switchLanguage = sendLanguageCommand

	test('The toolbar follows the language', async ({ page }) => {
		await openSelected(page, 'Plan')
		await expect(page.getByTestId('toolbar-bold')).toHaveAttribute('title', 'Gras')
		await expect(page.getByTestId('toolbar-bullet')).toHaveAttribute('title', 'Liste à puces')
		await switchLanguage(page, 'en')
		await expect(page.getByTestId('toolbar-bold')).toHaveAttribute('title', 'Bold')
		await expect(page.getByTestId('toolbar-bullet')).toHaveAttribute('title', 'Bullet list')
	})

	test('Switching while editing keeps the edit', async ({ page }) => {
		await installHostCommands(page)
		await openEditorInFrench(page)
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+a`)
		await expect.poll(async () => (await editorSelection(page))?.text).toBe('Plan')
		const before = await readDocument(page)
		await switchLanguage(page, 'en')
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
		expect((await editorSelection(page))?.text).toBe('Plan')
		await expect(page.getByTestId('text-toolbar')).toHaveAccessibleName('Text formatting')
		const after = await readDocument(page)
		// The edit and the document survive; only the language it records is new.
		expect(withoutLanguage(after)).toEqual(withoutLanguage(before))
		expect(after.language).toBe('en')
	})

	test('The post-it keeps its name', async ({ page }) => {
		await openEditorInFrench(page)
		expect(await name(page, 'palette-postIt')).toBe('Post-it')
		await chooseLanguage(page, 'en')
		expect(await name(page, 'palette-postIt')).toBe('Post-it')
	})

	test('The text is not translated', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Bonjour')] })
		await chooseLanguage(page, 'en')
		expect((await readShape(page, 'P')).text).toBe('Bonjour')
		await expect(page.getByTestId('text-P')).toHaveText('Bonjour')
	})

	test('The link field is translated', async ({ page }) => {
		await openSelected(page, 'Plan')
		await page.getByTestId('toolbar-link').click()
		await expect(page.getByTestId('toolbar-link-input')).toHaveAccessibleName('Adresse du lien')
		await expect(page.getByTestId('toolbar-link')).toHaveAttribute('title', 'Lien')
	})
})

const BASE_TYPE_NAMES_EN = [
	'Fully Integrated Base',
	'Strongly Aligned Base',
	'Loosely Aligned Base',
	'Fully Segregated Base',
]
const BASE_TYPE_NAMES_FR = [
	'Base intégrée',
	'Base fortement alignée',
	'Base faiblement alignée',
	'Base fractionnée',
]
const BASE_FILL_NAMES_EN = [
	'No fill',
	'White',
	'Lightest grey',
	'Light grey',
	'Medium grey',
	'Dark grey',
	'Darkest grey',
]
const BASE_FILL_NAMES_FR = [
	'Aucun remplissage',
	'Blanc',
	'Gris très clair',
	'Gris clair',
	'Gris moyen',
	'Gris foncé',
	'Gris très foncé',
]
const BASE_KIND_KEYS = [
	'base',
	'baseStronglyAligned',
	'baseLooselyAligned',
	'baseFullySegregated',
] as const

/** Seeds one strongly aligned Base and selects it on its outline. */
async function selectStrongBase(page: Page): Promise<void> {
	await seed(page, {
		shapes: [base('A', 100, 100, 200, 200, { kind: 'baseStronglyAligned' })],
	})
	await click(page, outlineOf(await readShape(page, 'A')))
	expect(await selectedIds(page)).toEqual(['A'])
}

const baseToolbar = (page: Page) => page.getByTestId('base-toolbar')

async function typeNames(page: Page): Promise<(string | null)[]> {
	return baseToolbar(page)
		.locator('button[data-testid^="base-kind-"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
}

/** Opens the fill palette of the Base toolbar when it is not already open. */
async function openFillPalette(page: Page): Promise<void> {
	if ((await page.getByTestId('base-fill-palette').count()) > 0) return
	await page.getByTestId('base-fill').click()
	await expect(page.getByTestId('base-fill-palette')).toBeVisible()
}

async function fillNames(page: Page): Promise<(string | null)[]> {
	await openFillPalette(page)
	return page
		.getByTestId('base-fill-palette')
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
}

test.describe('The Base toolbar names are translated', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The Base toolbar follows the language', async ({ page }) => {
			await openEditorInFrench(page)
			await selectStrongBase(page)
			expect(await typeNames(page)).toEqual(BASE_TYPE_NAMES_FR)
			expect(await fillNames(page)).toEqual(BASE_FILL_NAMES_FR)
			// A disc colour chosen before the switch stays on the Base.
			await page.getByTestId('shape-icon-color').click()
			await page.getByTestId('color-6c3faf').click()
			await chooseLanguage(page, 'en')
			expect(await typeNames(page)).toEqual(BASE_TYPE_NAMES_EN)
			expect(await fillNames(page)).toEqual(BASE_FILL_NAMES_EN)
			// The Base is still selected, with the same type, fill and disc colour.
			expect(await selectedIds(page)).toEqual(['A'])
			const a = await readShape(page, 'A')
			expect(a.kind).toBe('baseStronglyAligned')
			expect(a.fill).toBeUndefined()
			expect(a.iconFill).toBe('#6c3faf')
			await expect(page.getByTestId('shape-icon-color')).toHaveAttribute('aria-label', 'Icon color')
		})
	})

	test('The type buttons are named after their type', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [base('A', 100, 100, 200, 200, { kind: 'baseLooselyAligned' })],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		for (const names of [BASE_TYPE_NAMES_EN, BASE_TYPE_NAMES_FR]) {
			const labels = await typeNames(page)
			expect(labels).toEqual(names)
			expect(new Set(labels).size).toBe(4)
			// Only the Strongly Aligned Base has a tile: the three other types are reached from the
			// toolbar, and their names live in the dictionaries like the fourth (spec `icon-toolbar`).
			for (const kind of BASE_KIND_KEYS) {
				const tile = page.getByTestId(`palette-${kind}`)
				if (kind === 'baseStronglyAligned') {
					expect(await tile.getAttribute('aria-label')).toBe(labels[1])
				} else {
					await expect(tile, kind).toHaveCount(0)
				}
			}
			await chooseLanguage(page, names === BASE_TYPE_NAMES_EN ? 'fr' : 'en')
		}
	})

	test('Every fill button has a name in both languages', async ({ page }) => {
		await openEditor(page)
		await selectStrongBase(page)
		for (const names of [BASE_FILL_NAMES_EN, BASE_FILL_NAMES_FR]) {
			const labels = await fillNames(page)
			expect(labels).toEqual(names)
			for (const label of labels) expect((label ?? '').trim()).not.toBe('')
			expect(new Set(labels).size).toBe(7)
			await chooseLanguage(page, names === BASE_FILL_NAMES_EN ? 'fr' : 'en')
		}
	})

	test('White is named in both languages', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await selectStrongBase(page)
		await openFillPalette(page)
		await expect(page.getByTestId('base-fill-ffffff')).toHaveAttribute('aria-label', 'White')
		await sendLanguageCommand(page, 'fr')
		await expect(page.getByTestId('base-fill-ffffff')).toHaveAttribute('aria-label', 'Blanc')
	})

	test('The stored fill does not depend on the language', async ({ browser }) => {
		const documents: unknown[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await selectStrongBase(page)
			await openFillPalette(page)
			await page.getByTestId('base-fill-bfbfbf').click()
			documents.push(await readDocument(page))
			await context.close()
		}
		expect((documents[0] as { shapes: { fill?: string }[] }).shapes[0]?.fill).toBe('#bfbfbf')
		// The French user chose French, which the document records; nothing else differs.
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
	})
})

test.describe('The fill button and the secondary palettes are named in both languages', () => {
	const PALETTE_NAMES = {
		en: ['Icon colors', 'Fonts', 'Text colors', 'Fill', 'Faces'],
		fr: ["Couleurs de l'icône", 'Polices', 'Couleurs du texte', 'Remplissage', 'Visages'],
	} as const

	/** Opens a palette of the toolbar of the selected shape, reads its name and closes it. */
	async function paletteName(page: Page, trigger: string, palette: string): Promise<string> {
		await page.getByTestId(trigger).click()
		const panel = page.getByTestId(palette)
		await expect(panel).toBeVisible()
		const name = (await panel.getAttribute('aria-label')) ?? ''
		await page.keyboard.press('Escape')
		await expect(panel).toHaveCount(0)
		return name
	}

	test('The fill button is named in both languages', async ({ page }) => {
		await openEditor(page)
		await selectStrongBase(page)
		await expect(page.getByTestId('base-fill')).toHaveAttribute('aria-label', 'Fill')
		await page.getByTestId('base-fill').hover()
		await expect(page.getByRole('tooltip')).toHaveText('Fill')
		await chooseLanguage(page, 'fr')
		await expect(page.getByTestId('base-fill')).toHaveAttribute('aria-label', 'Remplissage')
		await page.getByTestId('base-fill').hover()
		await expect(page.getByRole('tooltip')).toHaveText('Remplissage')
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('The palettes are named in both languages', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200, { kind: 'baseStronglyAligned' }),
				avatar('V', 700, 300),
			],
		})
		for (const language of ['en', 'fr'] as const) {
			if (language === 'fr') await chooseLanguage(page, 'fr')
			await click(page, outlineOf(await readShape(page, 'A')))
			expect(await selectedIds(page)).toEqual(['A'])
			const names = [
				await paletteName(page, 'shape-icon-color', 'color-palette'),
				await paletteName(page, 'text-font', 'font-palette'),
				await paletteName(page, 'text-color', 'color-palette'),
				await paletteName(page, 'base-fill', 'base-fill-palette'),
			]
			await click(page, { x: 720, y: 320 })
			expect(await selectedIds(page)).toEqual(['V'])
			names.push(await paletteName(page, 'avatar-face', 'avatar-face-palette'))
			expect(names).toEqual([...PALETTE_NAMES[language]])
		}
	})

	test('Switching the language keeps a palette open', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await selectStrongBase(page)
		await openFillPalette(page)
		await page.getByTestId('base-fill-bfbfbf').click()
		await openFillPalette(page)
		const before = await readDocument(page)
		await sendLanguageCommand(page, 'fr')
		const panel = page.getByTestId('base-fill-palette')
		await expect(panel).toBeVisible()
		expect(await panel.getAttribute('aria-label')).toBe('Remplissage')
		expect(await selectedIds(page)).toEqual(['A'])
		expect((await readShape(page, 'A')).fill).toBe('#bfbfbf')
		await sendLanguageCommand(page, 'en')
		await expect(panel).toBeVisible()
		expect(await panel.getAttribute('aria-label')).toBe('Fill')
		const after = await readDocument(page)
		expect(withoutLanguage(after)).toEqual(withoutLanguage(before))
		expect(after.language).toBe('en')
	})
})

test.describe('The free text is named in both languages', () => {
	test.use({ locale: 'fr-CA' })

	const tile = (page: Page) => page.getByTestId('palette-text')

	test('The Text tile follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		expect(await name(page, 'palette-text')).toBe('Texte')
		await tile(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Texte')
		await chooseLanguage(page, 'en')
		expect(await name(page, 'palette-text')).toBe('Text')
		await tile(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Text')
	})

	test('The family of the free text is named Notes', async ({ page }) => {
		await openEditorInFrench(page)
		// The group is called Facilitation tools since the order of the palette changed (issue #127).
		expect(await name(page, 'palette-group-facilitation')).toBe('Outils de facilitation')
		await chooseLanguage(page, 'en')
		expect(await name(page, 'palette-group-facilitation')).toBe('Facilitation tools')
	})

	test('Switching the language keeps a free text open', async ({ page }) => {
		await installHostCommands(page)
		await openEditorInFrench(page)
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await click(page, { x: 200, y: 110 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('T')
		await sendLanguageCommand(page, 'en')
		expect(await editingId(page)).toBe('T')
		expect(await editorText(page)).toBe('Plan')
		expect(await name(page, 'palette-text')).toBe('Text')
	})

	test('The text of a free text is not translated', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Bonjour' })] })
		await chooseLanguage(page, 'en')
		expect((await readShape(page, 'T')).text).toBe('Bonjour')
		await expect(page.getByTestId('text-T')).toHaveText('Bonjour')
	})
})

const SWATCH_NAMES_EN = [
	'Black',
	'Grey',
	'White',
	'Red',
	'Orange',
	'Ochre',
	'Olive',
	'Green',
	'Emerald',
	'Turquoise',
	'Blue',
	'Indigo',
	'Violet',
	'Magenta',
	'Pink',
]
const SWATCH_NAMES_FR = [
	'Noir',
	'Gris',
	'Blanc',
	'Rouge',
	'Orange',
	'Ocre',
	'Olive',
	'Vert',
	'Émeraude',
	'Turquoise',
	'Bleu',
	'Indigo',
	'Violet',
	'Magenta',
	'Rose',
]

/** The names of the fifteen swatches of the open grid of disc colours. */
async function swatchNames(page: Page): Promise<(string | null)[]> {
	return page
		.getByTestId('color-palette')
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
}

/** Seeds a Turf and opens the grid of disc colours of its shape toolbar. */
async function openTurfPalette(page: Page): Promise<void> {
	await seed(page, { shapes: [{ id: 'T', kind: 'turf', x: 300, y: 200, w: 393, h: 112 }] })
	await click(page, { x: 450, y: 250 })
	expect(await selectedIds(page)).toEqual(['T'])
	await page.getByTestId('shape-icon-color').click()
	await expect(page.getByTestId('color-palette')).toBeVisible()
}

test.describe('The shape toolbar and the palette colors are named in both languages', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The icon color button follows the language', async ({ page }) => {
			await openEditorInFrench(page)
			await seed(page, {
				shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
			})
			await click(page, { x: 400, y: 220 })
			await expect(page.getByTestId('shape-icon-color')).toHaveAttribute(
				'aria-label',
				"Couleur de l'icône",
			)
			await chooseLanguage(page, 'en')
			await expect(page.getByTestId('shape-icon-color')).toHaveAttribute('aria-label', 'Icon color')
			expect(await selectedIds(page)).toEqual(['C'])
		})
	})

	test('The swatches are named in both languages', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await openTurfPalette(page)
		expect(await swatchNames(page)).toEqual(SWATCH_NAMES_EN)
		await sendLanguageCommand(page, 'fr')
		await expect(page.getByTestId('color-palette')).toBeVisible()
		expect(await swatchNames(page)).toEqual(SWATCH_NAMES_FR)
	})

	test('The fifteen swatch names are different', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await openTurfPalette(page)
		for (const names of [SWATCH_NAMES_FR, SWATCH_NAMES_EN]) {
			await sendLanguageCommand(page, names === SWATCH_NAMES_FR ? 'fr' : 'en')
			const labels = await swatchNames(page)
			expect(labels).toHaveLength(15)
			for (const label of labels) expect((label ?? '').trim()).not.toBe('')
			expect(new Set(labels).size).toBe(15)
		}
	})

	test('Switching the language keeps the palette open', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await openTurfPalette(page)
		await page.getByTestId('color-6c3faf').click()
		const before = await readDocument(page)
		await page.getByTestId('shape-icon-color').click()
		await expect(page.getByTestId('color-palette')).toBeVisible()
		await sendLanguageCommand(page, 'fr')
		expect(await selectedIds(page)).toEqual(['T'])
		await expect(page.getByTestId('color-palette')).toBeVisible()
		expect(await swatchNames(page)).toEqual(SWATCH_NAMES_FR)
		const after = await readDocument(page)
		expect(withoutLanguage(after)).toEqual(before)
		expect(after.language).toBe('fr')
		expect((await readShape(page, 'T')).iconFill).toBe('#6c3faf')
	})

	test('The stored disc color does not depend on the language', async ({ browser }) => {
		const documents: unknown[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await openTurfPalette(page)
			await page.getByTestId('color-6c3faf').click()
			documents.push(await readDocument(page))
			await context.close()
		}
		expect((documents[0] as { shapes: { iconFill?: string }[] }).shapes[0]?.iconFill).toBe(
			'#6c3faf',
		)
		// The French user chose French, which the document records; nothing else differs.
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
	})
})

test.describe('The Base toolbar icon color button is named in both languages', () => {
	test('The icon color button is named in both languages', async ({ page }) => {
		await openEditor(page)
		await selectStrongBase(page)
		await expect(page.getByTestId('shape-icon-color')).toHaveAttribute('aria-label', 'Icon color')
		await page.getByTestId('shape-icon-color').hover()
		await expect(page.getByRole('tooltip')).toHaveText('Icon color')
		await chooseLanguage(page, 'fr')
		await expect(page.getByTestId('shape-icon-color')).toHaveAttribute(
			'aria-label',
			"Couleur de l'icône",
		)
		await page.getByTestId('shape-icon-color').hover()
		await expect(page.getByRole('tooltip')).toHaveText("Couleur de l'icône")
	})
})

// ------------------------------------ the font and the text colour menus (text-style)

/** The accessible names of the entries of the font menu, in order. */
async function fontNames(page: Page): Promise<(string | null)[]> {
	return page
		.getByTestId('font-palette')
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
}

test.describe('The font and the text colour menus are named in both languages', () => {
	test('The Base toolbar names the font, the text color and the font entries', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await seed(page, { shapes: [{ ...base('A', 100, 100, 416, 400), text: 'Payments' }] })
		await click(page, outlineOf(await readShape(page, 'A')))
		await expect(page.getByTestId('text-font')).toHaveAttribute('aria-label', 'Font')
		await expect(page.getByTestId('text-color')).toHaveAttribute('aria-label', 'Text color')
		await page.getByTestId('text-font').click()
		expect(await fontNames(page)).toEqual(['System', 'Inter', 'Lora', 'Caveat', 'JetBrains Mono'])
		await sendLanguageCommand(page, 'fr')
		await expect(page.getByTestId('font-palette')).toBeVisible()
		expect(await fontNames(page)).toEqual(['Système', 'Inter', 'Lora', 'Caveat', 'JetBrains Mono'])
		await expect(page.getByTestId('text-font')).toHaveAttribute('aria-label', 'Police')
		await expect(page.getByTestId('text-color')).toHaveAttribute('aria-label', 'Couleur du texte')
		await page.keyboard.press('Escape')
		await page.getByTestId('text-color').click()
		await expect(page.getByTestId('color-automatic')).toHaveAttribute('aria-label', 'Automatique')
		await sendLanguageCommand(page, 'en')
		await expect(page.getByTestId('color-palette')).toBeVisible()
		await expect(page.getByTestId('color-automatic')).toHaveAttribute('aria-label', 'Automatic')
		// The stored values do not depend on the language.
		expect((await readShape(page, 'A')).font).toBeUndefined()
		expect((await readShape(page, 'A')).textColor).toBeUndefined()
	})

	test('The text toolbar names them, and switching keeps the menu open and the values', async ({
		page,
	}) => {
		await installHostCommands(page)
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		const at = await page.evaluate((p) => window.__e2e?.toScreen(p) ?? { x: 0, y: 0 }, {
			x: 400,
			y: 400,
		})
		await page.mouse.dblclick(at.x, at.y)
		await expect(page.getByTestId('text-editor-input')).toBeVisible()
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-lora').click()
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		await expect(page.getByTestId('text-font')).toHaveAttribute('aria-label', 'Font')
		await expect(page.getByTestId('text-color')).toHaveAttribute('aria-label', 'Text color')
		await page.getByTestId('text-font').click()
		expect(await fontNames(page)).toEqual(['System', 'Inter', 'Lora', 'Caveat', 'JetBrains Mono'])
		await sendLanguageCommand(page, 'fr')
		await expect(page.getByTestId('font-palette')).toBeVisible()
		expect(await fontNames(page)).toEqual(['Système', 'Inter', 'Lora', 'Caveat', 'JetBrains Mono'])
		await expect(page.getByTestId('font-lora')).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('Escape')
		await page.getByTestId('text-color').click()
		await expect(page.getByTestId('color-automatic')).toHaveAttribute('aria-label', 'Automatique')
		await expect(page.getByTestId('color-6c3faf')).toHaveAttribute('aria-pressed', 'true')
		const shape = await readShape(page, 'P')
		expect(shape.font).toBe('lora')
		expect(shape.textColor).toBe('#6c3faf')
	})
})

// ------------------------------------ the four Turf types (palette-reorg)

const TURF_TYPE_NAMES_EN = [
	'Team of Teams Turf',
	'House Turf',
	'Product Area Turf',
	'Business Unit Turf',
]
const TURF_TYPE_NAMES_FR = [
	'Turf Team of Teams',
	'Turf House',
	'Turf Product Area',
	'Turf Business Unit',
]

/** Seeds one Turf of a kind and selects it on its band, so that its toolbar is shown. */
async function selectTurf(page: Page, kind = 'turfTeamOfTeams'): Promise<void> {
	await seed(page, { shapes: [{ id: 'T', kind, x: 300, y: 200, w: 393, h: 112 }] })
	await click(page, { x: 400, y: 212 })
	expect(await selectedIds(page)).toEqual(['T'])
}

/** The accessible names of the four type buttons of the Turf toolbar. */
async function turfTypeNames(page: Page): Promise<(string | null)[]> {
	return page
		.getByTestId('shape-toolbar')
		.locator('button[data-testid^="turf-kind-"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
}

/** The pressed state of the four type buttons of the Turf toolbar. */
async function turfTypePressed(page: Page): Promise<(string | null)[]> {
	return page
		.getByTestId('shape-toolbar')
		.locator('button[data-testid^="turf-kind-"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-pressed')))
}

test.describe('The Turf types, the palette groups and the Turf toolbar are named in both languages', () => {
	test('The Turf types are named in both languages', async ({ page }) => {
		await openEditor(page)
		await selectTurf(page)
		expect(await turfTypeNames(page)).toEqual(TURF_TYPE_NAMES_EN)
		await chooseLanguage(page, 'fr')
		expect(await turfTypeNames(page)).toEqual(TURF_TYPE_NAMES_FR)
	})

	test('The Turf tile is named after its type', async ({ page }) => {
		await openEditor(page)
		const tile = page.getByTestId('palette-turfTeamOfTeams')
		expect(await tile.getAttribute('aria-label')).toBe('Team of Teams Turf')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Team of Teams Turf')
		await chooseLanguage(page, 'fr')
		expect(await tile.getAttribute('aria-label')).toBe('Turf Team of Teams')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Turf Team of Teams')
	})

	test('The palette groups are named in both languages', async ({ page }) => {
		await openEditor(page)
		const groups = async () =>
			page
				.getByTestId('palette')
				.locator('fieldset')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
		expect(await groups()).toEqual([
			'Base and Turf',
			'Crews',
			'Forums',
			'Avatars',
			'Annotations',
			'Facilitation tools',
			'Shapes',
		])
		await chooseLanguage(page, 'fr')
		// Seven groups since `shapes-core` (spec `i18n` changed).
		expect(await groups()).toEqual([
			'Base et Turf',
			'Crews',
			'Forums',
			'Avatars',
			'Annotations',
			'Outils de facilitation',
			'Formes',
		])
	})

	test('The Turf toolbar follows the language', async ({ page }) => {
		await openEditor(page)
		await selectTurf(page, 'turfHouse')
		await expect(page.getByTestId('turf-kind-turfHouse')).toHaveAttribute('aria-pressed', 'true')
		await chooseLanguage(page, 'fr')
		expect(await turfTypeNames(page)).toEqual(TURF_TYPE_NAMES_FR)
		expect(await selectedIds(page)).toEqual(['T'])
		expect((await readShape(page, 'T')).kind).toBe('turfHouse')
		expect(await turfTypePressed(page)).toEqual(['false', 'true', 'false', 'false'])
	})

	test('The Turf names never repeat', async ({ page }) => {
		await openEditor(page)
		await selectTurf(page)
		for (const expected of [TURF_TYPE_NAMES_EN, TURF_TYPE_NAMES_FR]) {
			const names = await turfTypeNames(page)
			expect(names).toEqual(expected)
			for (const name of names) expect((name ?? '').trim()).not.toBe('')
			expect(new Set(names).size).toBe(4)
			await chooseLanguage(page, expected === TURF_TYPE_NAMES_EN ? 'fr' : 'en')
		}
	})

	test('The stored Turf kind does not depend on the language', async ({ browser }) => {
		const documents: unknown[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await selectTurf(page)
			await page.getByTestId('turf-kind-turfHouse').click()
			documents.push(await readDocument(page))
			await context.close()
		}
		expect((documents[0] as { shapes: { kind: string }[] }).shapes[0]?.kind).toBe('turfHouse')
		// The French user chose French, which the document records; nothing else differs.
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
	})
})

// ------------------------------------ the Investment Horizon stars (investment-stars)

const STAR_NAMES_EN = ['Maintenance star', 'Improvement star', 'Extension star', 'Disruption star']
const STAR_NAMES_FR = [
	'Étoile Maintenance',
	'Étoile Amélioration',
	'Étoile Extension',
	'Étoile Disruption',
]

/** Seeds one star of a kind and selects it, so that its toolbar is shown. */
async function selectStar(page: Page, kind = 'starMaintenance'): Promise<void> {
	await seed(page, { shapes: [{ id: 'S', kind, x: 600, y: 400, w: 28, h: 28 }] })
	await click(page, { x: 614, y: 414 })
	expect(await selectedIds(page)).toEqual(['S'])
}

/** The accessible names of the four type buttons of the star toolbar. */
async function starTypeNames(page: Page): Promise<(string | null)[]> {
	return page
		.getByTestId('star-toolbar')
		.locator('button[data-testid^="star-type-"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
}

test.describe('The Investment Horizon stars and the Annotations group are named in both languages', () => {
	test('The Annotations group and tile are named in both languages', async ({ page }) => {
		await openEditor(page)
		const group = page.getByTestId('palette-group-annotation')
		const tile = page.getByTestId('palette-starMaintenance')
		expect(await group.getAttribute('aria-label')).toBe('Annotations')
		expect(await tile.getAttribute('aria-label')).toBe('Maintenance star')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Maintenance star')
		await chooseLanguage(page, 'fr')
		expect(await group.getAttribute('aria-label')).toBe('Annotations')
		expect(await tile.getAttribute('aria-label')).toBe('Étoile Maintenance')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Étoile Maintenance')
	})

	test('The four star kinds are named in both languages', async ({ page }) => {
		await openEditor(page)
		await selectStar(page)
		expect(await starTypeNames(page)).toEqual(STAR_NAMES_EN)
		await chooseLanguage(page, 'fr')
		expect(await starTypeNames(page)).toEqual(STAR_NAMES_FR)
	})

	test('The star toolbar follows the language', async ({ page }) => {
		await openEditor(page)
		await selectStar(page, 'starDisruption')
		await chooseLanguage(page, 'fr')
		const toolbar = page.getByTestId('star-toolbar')
		expect(await toolbar.getAttribute('aria-label')).toBe("Type d'étoile")
		expect(await starTypeNames(page)).toEqual(STAR_NAMES_FR)
		const before = await readDocument(page)
		await chooseLanguage(page, 'en')
		expect(await toolbar.getAttribute('aria-label')).toBe('Star type')
		expect(await starTypeNames(page)).toEqual(STAR_NAMES_EN)
		expect(await selectedIds(page)).toEqual(['S'])
		expect((await readShape(page, 'S')).kind).toBe('starDisruption')
		await expect(page.getByTestId('star-type-starDisruption')).toHaveAttribute(
			'aria-pressed',
			'true',
		)
		const after = await readDocument(page)
		expect(after.shapes).toEqual(before.shapes)
	})

	test('The star names never repeat', async ({ page }) => {
		await openEditor(page)
		await selectStar(page)
		for (const expected of [STAR_NAMES_EN, STAR_NAMES_FR]) {
			const names = await starTypeNames(page)
			expect(names).toEqual(expected)
			for (const name of names) expect((name ?? '').trim()).not.toBe('')
			expect(new Set(names).size).toBe(4)
			await chooseLanguage(page, expected === STAR_NAMES_EN ? 'fr' : 'en')
		}
	})

	test('The stored star kind does not depend on the language', async ({ browser }) => {
		const documents: unknown[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await selectStar(page)
			await page.getByTestId('star-type-starExtension').click()
			documents.push(await readDocument(page))
			await context.close()
		}
		expect((documents[0] as { shapes: { kind: string }[] }).shapes[0]?.kind).toBe('starExtension')
		// The French user chose French, which the document records; nothing else differs.
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
	})
})

// ------------------------------------ the Teaming Options (teaming-options)

const TEAM_NAMES_EN = ['Steady Team', 'Dynamic Team', 'Mission Team', 'Liquid Team']
const TEAM_NAMES_FR = ['Équipe stable', 'Équipe dynamique', 'Équipe à mission', 'Équipe fluide']

/** Seeds one team stamp of a kind and selects it, so that its toolbar is shown. */
async function selectTeam(page: Page, kind = 'teamSteady'): Promise<void> {
	await seed(page, { shapes: [{ id: 'S', kind, x: 600, y: 400, w: 56, h: 28 }] })
	await click(page, { x: 628, y: 414 })
	expect(await selectedIds(page)).toEqual(['S'])
}

/** The accessible names of the four type buttons of the team toolbar. */
async function teamTypeNames(page: Page): Promise<(string | null)[]> {
	return page
		.getByTestId('team-toolbar')
		.locator('button[data-testid^="team-type-"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
}

test.describe('The teaming options are named in both languages', () => {
	test('The Steady Team tile is named in both languages', async ({ page }) => {
		await openEditor(page)
		const tile = page.getByTestId('palette-teamSteady')
		expect(await tile.getAttribute('aria-label')).toBe('Steady Team')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Steady Team')
		await chooseLanguage(page, 'fr')
		expect(await tile.getAttribute('aria-label')).toBe('Équipe stable')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Équipe stable')
	})

	test('The four team kinds are named in both languages', async ({ page }) => {
		await openEditor(page)
		await selectTeam(page)
		expect(await teamTypeNames(page)).toEqual(TEAM_NAMES_EN)
		await chooseLanguage(page, 'fr')
		expect(await teamTypeNames(page)).toEqual(TEAM_NAMES_FR)
	})

	test('The team toolbar follows the language', async ({ page }) => {
		await openEditor(page)
		await selectTeam(page, 'teamLiquid')
		await chooseLanguage(page, 'fr')
		const toolbar = page.getByTestId('team-toolbar')
		expect(await toolbar.getAttribute('aria-label')).toBe("Composition d'équipe")
		expect(await teamTypeNames(page)).toEqual(TEAM_NAMES_FR)
		const before = await readDocument(page)
		await chooseLanguage(page, 'en')
		expect(await toolbar.getAttribute('aria-label')).toBe('Teaming option')
		expect(await teamTypeNames(page)).toEqual(TEAM_NAMES_EN)
		expect(await selectedIds(page)).toEqual(['S'])
		expect((await readShape(page, 'S')).kind).toBe('teamLiquid')
		await expect(page.getByTestId('team-type-teamLiquid')).toHaveAttribute('aria-pressed', 'true')
		const after = await readDocument(page)
		expect(after.shapes).toEqual(before.shapes)
	})

	test('The team names never repeat', async ({ page }) => {
		await openEditor(page)
		await selectTeam(page)
		for (const expected of [TEAM_NAMES_EN, TEAM_NAMES_FR]) {
			const names = await teamTypeNames(page)
			expect(names).toEqual(expected)
			for (const name of names) expect((name ?? '').trim()).not.toBe('')
			expect(new Set(names).size).toBe(4)
			await chooseLanguage(page, expected === TEAM_NAMES_EN ? 'fr' : 'en')
		}
	})

	test('A team stamp is named on the board', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [{ id: 'S', kind: 'teamMission', x: 600, y: 400, w: 56, h: 28 }] })
		const stamp = page.getByTestId('shape-S')
		expect(await stamp.getAttribute('aria-label')).toBe('Mission Team')
		await expect(stamp.locator('title')).toHaveText('Mission Team')
		await chooseLanguage(page, 'fr')
		expect(await stamp.getAttribute('aria-label')).toBe('Équipe à mission')
		await expect(stamp.locator('title')).toHaveText('Équipe à mission')
	})

	test('The stored team kind does not depend on the language', async ({ browser }) => {
		const documents: unknown[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await selectTeam(page)
			await page.getByTestId('team-type-teamDynamic').click()
			documents.push(await readDocument(page))
			await context.close()
		}
		expect((documents[0] as { shapes: { kind: string }[] }).shapes[0]?.kind).toBe('teamDynamic')
		// The French user chose French, which the document records; nothing else differs.
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
	})
})

// ------------------------------------ the lifecycle badge and its stages (lifecycle-badges)

const STAGES_EN = [
	'Initiation',
	'Expedition',
	'Formation',
	'Validation',
	'Stabilization',
	'Acceleration',
	'Crystallization',
	'Expansion',
	'Conservation',
	'Termination',
]
const STAGES_FR = [
	'Initiation',
	'Exploration',
	'Constitution',
	'Validation',
	'Stabilisation',
	'Accélération',
	'Cristallisation',
	'Expansion',
	'Conservation',
	'Fin de vie',
]

/** Seeds one badge `S` of a number and selects it, so that its toolbar is shown. */
async function selectBadge(page: Page, number: number): Promise<void> {
	await seed(page, { shapes: [badge('S', 600, 400, { number })] })
	await click(page, { x: 614, y: 414 })
	expect(await selectedIds(page)).toEqual(['S'])
}

/** Seeds one badge of each of the ten stages (a seed gives the window back its own language). */
async function seedStages(page: Page): Promise<void> {
	await seed(page, {
		shapes: Array.from({ length: 10 }, (_, i) =>
			badge(`B${i + 1}`, 60 + i * 50, 300, { number: i + 1 }),
		),
	})
}

/** The accessible names of the ten badges seeded by `seedStages`, in their language. */
async function stageNames(page: Page): Promise<(string | null)[]> {
	const names: (string | null)[] = []
	for (let i = 1; i <= 10; i++) {
		names.push(await page.getByTestId(`shape-B${i}`).getAttribute('aria-label'))
	}
	return names
}

test.describe('The lifecycle badge and its stages are named in both languages', () => {
	test('The badge tile is named in both languages', async ({ page }) => {
		await openEditor(page)
		const tile = page.getByTestId('palette-group-annotation').locator('button').nth(1)
		await chooseLanguage(page, 'en')
		expect(await tile.getAttribute('aria-label')).toBe('Lifecycle badge')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Lifecycle badge')
		await page.mouse.move(0, 0)
		await chooseLanguage(page, 'fr')
		expect(await tile.getAttribute('aria-label')).toBe('Badge de cycle de vie')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Badge de cycle de vie')
	})

	test('The ten stages are named in both languages', async ({ page }) => {
		await openEditor(page)
		await seedStages(page)
		await chooseLanguage(page, 'en')
		expect(await stageNames(page)).toEqual(
			STAGES_EN.map((n, i) => `Lifecycle stage ${i + 1}: ${n}`),
		)
		await chooseLanguage(page, 'fr')
		expect(await stageNames(page)).toEqual(
			STAGES_FR.map((n, i) => `Étape du cycle de vie ${i + 1} : ${n}`),
		)
	})

	test('A number above 10 is named by its number', async ({ page }) => {
		await openEditor(page)
		await selectBadge(page, 12)
		await chooseLanguage(page, 'en')
		await expect(page.getByTestId('shape-S')).toHaveAttribute('aria-label', 'Stage 12')
		await expect(page.getByTestId('shape-S').locator('title')).toHaveText('Stage 12')
		await chooseLanguage(page, 'fr')
		await expect(page.getByTestId('shape-S')).toHaveAttribute('aria-label', 'Étape 12')
		await expect(page.getByTestId('shape-S').locator('title')).toHaveText('Étape 12')
	})

	test('The badge toolbar is named in both languages', async ({ page }) => {
		await openEditor(page)
		await selectBadge(page, 3)
		const names = async () => {
			const { minus, input, plus } = badgeControls(page)
			return [
				await page.getByTestId('badge-toolbar').getAttribute('aria-label'),
				await minus.getAttribute('aria-label'),
				await plus.getAttribute('aria-label'),
				await input.getAttribute('aria-label'),
			]
		}
		await chooseLanguage(page, 'en')
		expect(await names()).toEqual([
			'Lifecycle stage',
			'Previous stage',
			'Next stage',
			'Stage number',
		])
		await chooseLanguage(page, 'fr')
		expect(await names()).toEqual([
			'Étape du cycle de vie',
			'Étape précédente',
			'Étape suivante',
			"Numéro d'étape",
		])
	})

	test('The stage names never repeat', async ({ page }) => {
		await openEditor(page)
		await seedStages(page)
		for (const language of ['en', 'fr'] as const) {
			await chooseLanguage(page, language)
			const names = await stageNames(page)
			for (const name of names) expect((name ?? '').trim()).not.toBe('')
			expect(new Set(names).size).toBe(10)
			const stages = Array.from(
				{ length: 10 },
				(_, i) => dictionaries[language][`stage.${i + 1}` as Key],
			)
			expect(new Set(stages).size).toBe(10)
		}
	})

	test('The badge follows the language', async ({ page }) => {
		await openEditor(page)
		await selectBadge(page, 3)
		await chooseLanguage(page, 'fr')
		await expect(page.getByTestId('shape-S')).toHaveAttribute(
			'aria-label',
			'Étape du cycle de vie 3 : Constitution',
		)
		await chooseLanguage(page, 'en')
		await expect(page.getByTestId('shape-S')).toHaveAttribute(
			'aria-label',
			'Lifecycle stage 3: Formation',
		)
		expect(await selectedIds(page)).toEqual(['S'])
		expect((await readShape(page, 'S')).number).toBe(3)
		await expect(badgeControls(page).input).toHaveValue('3')
	})

	test('The stored number does not depend on the language', async ({ browser }) => {
		const documents: unknown[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await selectBadge(page, 1)
			await badgeControls(page).input.click()
			await badgeControls(page).input.fill('5')
			await page.keyboard.press('Enter')
			documents.push(await readDocument(page))
			await context.close()
		}
		expect((documents[0] as { shapes: { number: number }[] }).shapes[0]?.number).toBe(5)
		// The French user chose French, which the document records; nothing else differs.
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
	})
})

test.describe('The four avatar tiles are named in both languages', () => {
	test('The four avatar tiles are named again after a language switch', async ({ page }) => {
		await openEditor(page)
		const names = async () =>
			page
				.getByTestId('palette-group-person')
				.locator('button')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
		expect(await names()).toEqual([
			'Avatar',
			'Slightly smiling avatar',
			'Robot avatar',
			'Lead avatar',
		])
		await chooseLanguage(page, 'fr')
		expect(await names()).toEqual([
			'Avatar',
			'Avatar légèrement souriant',
			'Avatar robot',
			'Avatar Lead',
		])
		expect(new Set(await names()).size).toBe(4)
	})
})

test.describe('The Help dialog is translated', () => {
	// Change `top-bar-tidy`: the Help button is the last button of the File group.
	const helpButton = (page: Page) => page.getByTestId('file-group').getByTestId('help-button')
	const dialog = (page: Page) => page.getByTestId('help-dialog')
	const shortcutsTab = (page: Page) => page.getByTestId('help-tab-shortcuts')
	const licensesTab = (page: Page) => page.getByTestId('help-tab-licenses')

	async function openHelp(page: Page): Promise<void> {
		await helpButton(page).click()
		await expect(dialog(page)).toBeVisible()
	}

	async function closeHelp(page: Page): Promise<void> {
		await page.keyboard.press('Escape')
		await expect(dialog(page)).toBeHidden()
	}

	test.use({ locale: 'fr-FR' })

	test('The dialog follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		await openHelp(page)
		await expect(dialog(page)).toHaveAccessibleName('Aide')
		await expect(shortcutsTab(page)).toHaveText('Raccourcis')
		await expect(licensesTab(page)).toHaveText('Licences et crédits')
		await expect(page.getByTestId('help-close')).toHaveAttribute('aria-label', 'Fermer')
		await closeHelp(page)
		await chooseLanguage(page, 'en')
		await openHelp(page)
		await expect(dialog(page)).toHaveAccessibleName('Help')
		await expect(shortcutsTab(page)).toHaveText('Shortcuts')
		await expect(licensesTab(page)).toHaveText('Licenses and credits')
		await expect(page.getByTestId('help-close')).toHaveAttribute('aria-label', 'Close')
	})

	test('The group headings follow the language', async ({ page }) => {
		await openEditorInFrench(page)
		await openHelp(page)
		const headings = page.getByTestId('help-panel-shortcuts').locator('section h3')
		await expect(headings).toHaveText([
			'Sélection',
			'Caméra',
			'Pages',
			'Présentation',
			'Historique',
			'Presse-papiers',
			'Déplacement',
			'Organiser',
			'Texte',
			'Fichiers',
		])
		await closeHelp(page)
		await chooseLanguage(page, 'en')
		await openHelp(page)
		await expect(headings).toHaveText([
			'Selection',
			'Camera',
			'Pages',
			'Presentation',
			'History',
			'Clipboard',
			'Move',
			'Arrange',
			'Text',
			'Files',
		])
	})

	test('The page rows of the Help dialog follow the language', async ({ page }) => {
		await openEditorInFrench(page)
		await openHelp(page)
		const rows = page.getByTestId('help-group-pages').locator('[data-testid^="help-shortcut-"]')
		await expect(rows.locator('dt')).toHaveText(['Page précédente', 'Page suivante'])
		await expect(rows.locator('dd')).toHaveText(['Page Up', 'Page Down'])
		await closeHelp(page)
		await chooseLanguage(page, 'en')
		await openHelp(page)
		await expect(rows.locator('dt')).toHaveText(['Previous page', 'Next page'])
		await expect(rows.locator('dd')).toHaveText(['Page Up', 'Page Down'])
	})

	test('The Help button is named in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		await expect(helpButton(page)).toHaveAttribute('aria-label', 'Aide')
		await helpButton(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Aide')
		await chooseLanguage(page, 'en')
		await expect(helpButton(page)).toHaveAttribute('aria-label', 'Help')
		await helpButton(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Help')
	})

	test('Every shortcut has a label in both languages', async ({ page }) => {
		const read = async () => {
			const rows = await page
				.getByTestId('help-panel-shortcuts')
				.locator('[data-testid^="help-shortcut-"]')
				.evaluateAll((nodes) =>
					nodes.map((node) => node.querySelector('dt')?.textContent?.trim() ?? ''),
				)
			expect(rows.every((label) => label !== '')).toBe(true)
			expect(new Set(rows).size).toBe(rows.length)
			return rows
		}
		await openEditorInFrench(page)
		await openHelp(page)
		const french = await read()
		await closeHelp(page)
		await chooseLanguage(page, 'en')
		await openHelp(page)
		const english = await read()
		expect(english).not.toEqual(french)
	})

	test('The words around the credits follow the language', async ({ page }) => {
		const read = async () => {
			await licensesTab(page).click()
			const labels = await page
				.getByTestId('help-credit-application')
				.locator('.help-credit-label')
				.evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim() ?? ''))
			const credits = await page
				.getByTestId('help-credits')
				.locator('li')
				.evaluateAll((nodes) =>
					nodes.map((node) => ({
						name: node.querySelector('strong')?.textContent ?? '',
						source: node.querySelector('[data-testid^="help-credit-source-"]')?.textContent ?? '',
						license: node.querySelector('[data-testid^="help-credit-license-"]')?.textContent ?? '',
						link: node.querySelector('a')?.getAttribute('href') ?? '',
					})),
				)
			const version = (await page.getByTestId('help-version').textContent()) ?? ''
			return { labels, credits, version }
		}
		await openEditorInFrench(page)
		await openHelp(page)
		const french = await read()
		expect(french.labels).toEqual(['Source', 'Licence'])
		expect(french.version).toContain('Version')
		await closeHelp(page)
		await chooseLanguage(page, 'en')
		await openHelp(page)
		const english = await read()
		expect(english.labels).toEqual(['Source', 'License'])
		expect(english.version).toContain('Version')
		expect(english.credits).toEqual(french.credits)
	})
})

test.describe('The Properties command and its dialog are translated', () => {
	const propertiesButton = (page: Page) => page.getByTestId('properties-button')
	const dialog = (page: Page) => page.getByTestId('properties-dialog')
	const control = (page: Page, testId: string) => page.getByTestId(testId)

	test.use({ locale: 'fr-FR' })

	test('The Properties dialog follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		await openProperties(page)
		await expect(dialog(page)).toHaveAccessibleName('Propriétés')
		await expect(page.getByLabel('Titre', { exact: true })).toHaveCount(1)
		await expect(page.getByLabel('Auteur', { exact: true })).toHaveCount(1)
		await expect(propertiesDescription(page)).toHaveAttribute('aria-label', 'Description')
		await expect(control(page, 'properties-apply')).toHaveText('Appliquer')
		await expect(control(page, 'properties-cancel')).toHaveText('Annuler')
		await pressEscape(page)
		await chooseLanguage(page, 'en')
		await openProperties(page)
		await expect(dialog(page)).toHaveAccessibleName('Properties')
		await expect(page.getByLabel('Title', { exact: true })).toHaveCount(1)
		await expect(page.getByLabel('Author', { exact: true })).toHaveCount(1)
		await expect(control(page, 'properties-apply')).toHaveText('Apply')
		await expect(control(page, 'properties-cancel')).toHaveText('Cancel')
	})

	test('The Properties button is named in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		await expect(propertiesButton(page)).toHaveAttribute('aria-label', 'Propriétés')
		await propertiesButton(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Propriétés')
		await chooseLanguage(page, 'en')
		await expect(propertiesButton(page)).toHaveAttribute('aria-label', 'Properties')
		await propertiesButton(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Properties')
	})

	test('The description toolbar follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		const toolbar = (p: Page) => p.getByTestId('properties-toolbar')
		const names = (p: Page) =>
			toolbar(p)
				.locator('button')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''))
		await openProperties(page)
		expect(await names(page)).toEqual([
			'Gras',
			'Italique',
			'Souligné',
			'Barré',
			'Titre 1',
			'Titre 2',
			'Titre 3',
			'Liste à puces',
			'Lien',
			'Aligner à gauche',
			'Centrer',
			'Aligner à droite',
		])
		await pressEscape(page)
		await chooseLanguage(page, 'en')
		await openProperties(page)
		expect(await names(page)).toEqual([
			'Bold',
			'Italic',
			'Underline',
			'Strikethrough',
			'Heading 1',
			'Heading 2',
			'Heading 3',
			'Bullet list',
			'Link',
			'Align left',
			'Center',
			'Align right',
		])
		expect((await names(page)).every((n) => n.trim() !== '')).toBe(true)
	})

	test('A property is not translated', async ({ page }) => {
		await openEditorInFrench(page)
		await setProperties(page, { title: 'Réunion', author: 'Alice', description: 'Bonjour' })
		await chooseLanguage(page, 'en')
		await openProperties(page)
		await expect(propertiesTitle(page)).toHaveValue('Réunion')
		await expect(propertiesAuthor(page)).toHaveValue('Alice')
		await expect(propertiesDescription(page)).toHaveText('Bonjour')
	})
})

test.describe('The Save As button is named in both languages', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The Save As button is named in French', async ({ page }) => {
			await openEditorInFrench(page)
			await expect(page.getByTestId('save-as-button')).toHaveAttribute(
				'aria-label',
				'Enregistrer sous',
			)
			await expect(
				page.getByRole('button', { name: 'Enregistrer sous', exact: true }),
			).toBeVisible()
		})

		test('The Save As button is named in English', async ({ page }) => {
			await openEditor(page)
			await expect(page.getByTestId('save-as-button')).toHaveAttribute('aria-label', 'Save As')
			await expect(page.getByRole('button', { name: 'Save As', exact: true })).toBeVisible()
		})
	})

	test.describe('with an English locale', () => {
		test.use({ locale: 'en-US' })

		test('Switching changes the name of the Save As button at once', async ({ page }) => {
			await openEditor(page)
			// A marker that a reload would erase.
			await page.evaluate(() => {
				;(window as unknown as { __marker: number }).__marker = 1
			})
			await chooseLanguage(page, 'fr')
			await expect(page.getByTestId('save-as-button')).toHaveAttribute(
				'aria-label',
				'Enregistrer sous',
			)
			await page.getByTestId('save-as-button').hover()
			await expect(page.getByRole('tooltip')).toHaveText('Enregistrer sous')
			expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(
				1,
			)
		})
	})
})

// ------------------------------------ the legend (legend)

test.describe('The legend is named in both languages', () => {
	const legendOf = async (page: Page) => {
		const found = (await readDocument(page)).shapes.find((s) => s.kind === 'legend')
		if (!found) throw new Error('no legend')
		return found
	}
	const read = (page: Page, id: string) =>
		page.getByTestId(`shape-${id}`).evaluate((node) => ({
			header: node.querySelector('[data-part="legend-header"]')?.textContent ?? null,
			empty: node.querySelector('[data-part="legend-empty"]')?.textContent ?? null,
			names: [...node.querySelectorAll('[data-part="legend-name"]')].map((n) => n.textContent),
		}))

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The Legend button is named in both languages', async ({ page }) => {
		const button = page.getByTestId('palette-legend')
		expect(await button.getAttribute('aria-label')).toBe('Legend')
		await button.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Legend')
		await chooseLanguage(page, 'fr')
		expect(await button.getAttribute('aria-label')).toBe('Légende')
		await button.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Légende')
		const others = await page
			.getByTestId('palette')
			.locator(
				'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"]):not([data-testid="palette-import-image"])',
			)
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
		expect(others).not.toContain('Légende')
	})

	test('The header and the empty line are named in both languages', async ({ page }) => {
		await page.getByTestId('palette-legend').click()
		const { id } = await legendOf(page)
		expect(await read(page, id)).toMatchObject({ header: 'Legend', empty: 'No symbol yet' })
		await chooseLanguage(page, 'fr')
		expect(await read(page, id)).toMatchObject({ header: 'Légende', empty: 'Aucun symbole' })
	})

	test('The rows are named like the tiles', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'G', kind: 'crewGovernance', x: 100, y: 560, w: 452, h: 44 },
				{ id: 'F', kind: 'forumMarket', x: 700, y: 300, w: 143, h: 226 },
			],
			settings: { nonOverlap: true, guides: false },
		})
		await page.getByTestId('palette-legend').click()
		const { id } = await legendOf(page)
		for (const language of ['en', 'fr'] as const) {
			if (language === 'fr') await chooseLanguage(page, 'fr')
			const tiles = await Promise.all(
				['palette-crewGovernance', 'palette-forumMarket'].map((t) => name(page, t)),
			)
			expect((await read(page, id)).names).toEqual(tiles)
		}
		expect((await read(page, id)).names).toEqual(['Crew gouvernance', 'Forum marché'])
	})

	test('The marker rows are named in both languages', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('M', 100, 100, 64, 64, { kind: 'baseStronglyAligned' }),
				avatar('A', 400, 300, { lead: true }),
			],
			settings: { nonOverlap: true, guides: false },
		})
		await page.getByTestId('palette-legend').click()
		const { id } = await legendOf(page)
		expect((await read(page, id)).names).toEqual(['Lead', 'Base marker'])
		await chooseLanguage(page, 'fr')
		expect((await read(page, id)).names).toEqual(['Lead', 'Marqueur de Base'])
	})

	test('A stage row carries its number and its name', async ({ page }) => {
		await seed(page, {
			shapes: [badge('A', 100, 100, { number: 3 }), badge('B', 200, 100, { number: 12 })],
			settings: { nonOverlap: true, guides: false },
		})
		await page.getByTestId('palette-legend').click()
		const { id } = await legendOf(page)
		expect((await read(page, id)).names).toEqual(['Stage 3: Formation', 'Stage 12'])
		await chooseLanguage(page, 'fr')
		expect((await read(page, id)).names).toEqual(['Étape 3 : Constitution', 'Étape 12'])
	})

	test('Switching the language relabels the legend', async ({ page }) => {
		await seed(page, {
			shapes: [base('B', 100, 100, 416, 400, { kind: 'baseStronglyAligned' })],
			settings: { nonOverlap: true, guides: false },
		})
		await page.getByTestId('palette-legend').click()
		const before = await legendOf(page)
		await chooseLanguage(page, 'fr')
		const after = await legendOf(page)
		expect(after).toEqual(before)
		expect((await read(page, before.id)).names).toEqual(['Base fortement alignée'])
		const document = JSON.stringify(withoutLanguage(await readDocument(page)))
		expect(document).not.toContain('Base fortement')
		expect(document).not.toContain('Légende')
	})

	test('The legend is named on the board', async ({ page }) => {
		await page.getByTestId('palette-legend').click()
		const { id } = await legendOf(page)
		const node = page.getByTestId(`shape-${id}`)
		await expect(node).toHaveAttribute('aria-label', 'Legend')
		await expect(node.locator('title')).toHaveText('Legend')
		await chooseLanguage(page, 'fr')
		await expect(node).toHaveAttribute('aria-label', 'Légende')
		await expect(node.locator('title')).toHaveText('Légende')
	})
})

// ------------------------------------ the export (export)

test.describe('The export is named in both languages', () => {
	const shape = bar('A', undefined, 100, 200, 300, 44)

	/**
	 * Changes the language of the page behind the open dialog, as a script would: no control of the
	 * page changes the language under a modal dialog any more (the Properties dialog is modal too,
	 * and a menu command is ignored while a dialog is open), so the test hook replaces the document
	 * by the same one that records the language. The page still follows the language of its document.
	 */
	const switchBehindDialog = async (page: Page, code: 'en' | 'fr') => {
		await page.evaluate(
			([shapes, language]) =>
				window.__e2e?.seed({ shapes, language } as unknown as Parameters<
					NonNullable<typeof window.__e2e>['seed']
				>[0]),
			[[shape], code] as const,
		)
	}

	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The Export button is named in French', async ({ page }) => {
			await openEditorInFrench(page)
			await expect(exportButton(page)).toHaveAttribute('aria-label', 'Exporter')
		})

		test('The Export button is named in English', async ({ page }) => {
			await openEditor(page)
			await expect(exportButton(page)).toHaveAttribute('aria-label', 'Export')
		})
	})

	test.describe('with an English locale', () => {
		test.use({ locale: 'en-US' })

		test('The empty tooltip is written in both languages', async ({ page }) => {
			await openEditor(page)
			await exportButton(page).hover()
			await expect(page.getByRole('tooltip')).toHaveText('Nothing to export')
			await chooseLanguage(page, 'fr')
			await page.getByTestId('save-button').hover()
			await exportButton(page).hover()
			await expect(page.getByRole('tooltip')).toHaveText('Rien à exporter')
		})

		test('The dialog is written in both languages', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [shape] })
			await openExport(page)
			await setExportChoices(page, { format: 'png', scale: 4, grid: true })
			await expect(exportDialog(page)).toHaveAccessibleName('Export')
			await expect(exportDialog(page).locator('h2')).toHaveText('Export')
			await expect(exportDialog(page)).toContainText('Background')
			await expect(exportDialog(page)).toContainText('Grid')
			await expect(exportDialog(page)).toContainText('Scale')
			await expect(exportCancel(page)).toHaveText('Cancel')
			await expect(exportConfirm(page)).toHaveText('Export')
			await expect(exportSize(page)).toContainText('Size:')
			await switchBehindDialog(page, 'fr')
			await expect(exportDialog(page)).toHaveAccessibleName('Exporter')
			await expect(exportDialog(page).locator('h2')).toHaveText('Exporter')
			await expect(exportDialog(page)).toContainText('Fond')
			await expect(exportDialog(page)).toContainText('Grille')
			await expect(exportDialog(page)).toContainText('Échelle')
			await expect(exportCancel(page)).toHaveText('Annuler')
			await expect(exportConfirm(page)).toHaveText('Exporter')
			await expect(exportSize(page)).toContainText('Taille :')
			// Still open, with the same choices.
			await expect(page.getByRole('dialog')).toHaveCount(1)
			await expect(formatOption(page, 'png')).toBeChecked()
			await expect(scaleOption(page, 4)).toBeChecked()
			await expect(gridToggleOfExport(page)).toHaveAttribute('aria-checked', 'true')
		})

		test('The too large message is written in both languages', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [bar('A', undefined, 0, 0, 4936, 2936)], settings: NO_SHADOWS })
			await openExport(page)
			await setExportChoices(page, { format: 'png', scale: 4 })
			await expect(exportMessage(page)).toHaveText(
				'This size is too large for a PNG (over 16,384 pixels on a side or 100 megapixels). Choose a smaller scale or SVG.',
			)
			await switchBehindDialog(page, 'fr')
			await expect(exportMessage(page)).toHaveText(
				'Cette taille est trop grande pour un PNG (plus de 16 384 pixels de côté ou 100 mégapixels). Choisissez une échelle plus petite ou le SVG.',
			)
		})

		test('The write failure message is written in both languages', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [shape] })
			await setProperties(page, { title: 'Plan 2027' })
			await page.evaluate(() => {
				const original = URL.createObjectURL.bind(URL)
				URL.createObjectURL = (object: Blob | MediaSource) => {
					if (object instanceof Blob && object.type === 'image/png') throw new Error('no space')
					return original(object)
				}
			})
			await openExport(page)
			await setExportChoices(page, { format: 'png', scale: 1 })
			await exportConfirm(page).click()
			await expect(page.getByRole('alert')).toHaveText(
				'Plan 2027.png: The export could not be written.',
			)
			await chooseLanguage(page, 'fr')
			await expect(page.getByRole('alert')).toHaveText(
				"Plan 2027.png: L'export n'a pas pu être écrit.",
			)
		})

		test('The document holds no export text', async ({ page }) => {
			await openEditor(page)
			const choices = { format: 'png', scale: 4, background: false, grid: true } as const
			const recorded: unknown[] = []
			for (const code of ['fr', 'en'] as const) {
				await seed(page, { shapes: [shape] })
				await chooseLanguage(page, code)
				await exportAs(page, choices)
				recorded.push((await readDocument(page)).export)
			}
			expect(recorded[0]).toEqual(recorded[1])
			expect(Object.keys(recorded[0] as object).sort()).toEqual([
				'background',
				'format',
				'grid',
				'scale',
			])
		})

		test('The export keys exist in both dictionaries', () => {
			const keys = Object.keys(dictionaries.en).filter(
				(key) => key.startsWith('export.') || key.startsWith('toolbar.export'),
			)
			expect(keys.length).toBeGreaterThan(10)
			for (const key of keys) {
				expect(dictionaries.fr, key).toHaveProperty([key])
				expect(dictionaries.en[key as Key], key).not.toBe('')
			}
		})
	})
})

test.describe('The cards are named in both languages', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The Cards button is named in both languages', async ({ page }) => {
		for (const [code, name] of [
			['en', 'Cards'],
			['fr', 'Cartes'],
		] as const) {
			if (code === 'fr') await chooseLanguage(page, 'fr')
			await expect(cardsButton(page)).toHaveAttribute('aria-label', name)
			await cardsButton(page).hover()
			await expect(page.getByRole('tooltip')).toHaveText(name)
			const others = await page
				.getByTestId('palette')
				.locator('button:not([data-testid="palette-cards"])')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
			expect(others).not.toContain(name)
		}
	})

	test('The dialog is named in both languages', async ({ page }) => {
		await openCards(page)
		await expect(cardsDialog(page)).toHaveAttribute('aria-label', 'unFIX cards')
		await expect(cardsClose(page)).toHaveAttribute('aria-label', 'Close')
		await expect(deckButton(page)).toHaveText('Add the whole deck')
		await closeCards(page)
		await chooseLanguage(page, 'fr')
		await openCards(page)
		await expect(cardsDialog(page)).toHaveAttribute('aria-label', 'Cartes unFIX')
		await expect(cardsClose(page)).toHaveAttribute('aria-label', 'Fermer')
		await expect(deckButton(page)).toHaveText('Ajouter tout le jeu')
	})

	test('The deck names follow the language', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		const names = await cardsTabs(page).evaluateAll((nodes) =>
			nodes.map((n) => n.textContent?.trim()),
		)
		expect(names).toEqual([
			"Types d'équipes",
			'Types de Forums',
			'Types de Base',
			'Brises-dépendances',
			'Attributs de rôle',
			'Niveaux de participation',
			"Compositions d'équipe",
			'Engagements temporels',
		])
	})

	test('A card title follows the language', async ({ page }) => {
		const second = () => cardsPanel(page).locator('[data-testid^="card-"]').nth(1)
		await openCards(page)
		await expect(second()).toHaveAttribute('aria-label', 'Value Stream Crew')
		await closeCards(page)
		await chooseLanguage(page, 'fr')
		await openCards(page)
		await expect(second()).toHaveAttribute('aria-label', 'Chaîne de valeur')
	})

	test('The unavailable message is written in both languages', async ({ page }) => {
		await page.route('**/assets/cards/en/crew-types/001-*.png', (route) => route.abort())
		await openCards(page)
		await thumb(page, 'crew-types', fileOf('crew-types', 1)).click()
		await expect(cardsMessage(page)).toHaveText('This card could not be loaded.')
		await closeCards(page)
		await chooseLanguage(page, 'fr')
		await page.route('**/assets/cards/fr/crew-types/001-*.png', (route) => route.abort())
		await openCards(page)
		await thumb(page, 'crew-types', fileOf('crew-types', 1)).click()
		await expect(cardsMessage(page)).toHaveText("Cette carte n'a pas pu être chargée.")
	})

	test('The card kind is named on the board', async ({ page }) => {
		const card = await addCard(page)
		const node = page.locator(`[data-shape-id="${card.id}"]`)
		await expect(node).toHaveAttribute('aria-label', 'Card')
		await expect(node.locator('title')).toHaveText('Card')
		await chooseLanguage(page, 'fr')
		await expect(node).toHaveAttribute('aria-label', 'Carte')
		await expect(node.locator('title')).toHaveText('Carte')
	})

	test('The document holds no card text', async ({ page }) => {
		await addCard(page)
		const text = JSON.stringify(readTtufx((await saveFile(page)).bytes).document)
		for (const word of ['Official', 'Carte', 'M3K', 'Crew Types', 'Value Stream', 'banner'])
			expect(text, word).not.toContain(word)
	})

	test('The two dictionaries hold the same keys', async () => {
		expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.fr).sort())
		for (const key of [
			'toolbar.cards',
			'cards.title',
			'cards.close',
			'cards.addDeck',
			'cards.tabs',
			'card.banner',
			'kind.card',
			'error.cardUnavailable',
		] as const) {
			expect(dictionaries.en[key].trim(), key).not.toBe('')
			expect(dictionaries.fr[key].trim(), key).not.toBe('')
		}
	})
})

test.describe('The product name is not translated', () => {
	const dialog = (page: Page) => page.getByTestId('help-dialog')

	async function helpLines(page: Page): Promise<{ credit: string; version: string }> {
		await page.getByTestId('help-button').click()
		await expect(dialog(page)).toBeVisible()
		await page.getByTestId('help-tab-licenses').click()
		const credit = (await page.getByTestId('help-credit-name-application').textContent()) ?? ''
		const version = (await page.getByTestId('help-version').textContent()) ?? ''
		await page.keyboard.press('Escape')
		await expect(dialog(page)).toBeHidden()
		return { credit, version }
	}

	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The name is the same in both languages', async ({ page }) => {
			await openEditorInFrench(page)
			await expect(page).toHaveTitle(/^(• )?TimeToUnfix$/)
			const french = await helpLines(page)
			expect(french.credit).toBe('TimeToUnfix')
			expect(french.version.startsWith('TimeToUnfix')).toBe(true)

			await chooseLanguage(page, 'en')
			await expect(page).toHaveTitle(/^(• )?TimeToUnfix$/)
			const english = await helpLines(page)
			expect(english.credit).toBe('TimeToUnfix')
			expect(english.version.startsWith('TimeToUnfix')).toBe(true)
		})
	})

	test.describe('with an English locale', () => {
		test.use({ locale: 'en-US' })

		test('The board is named without the old product name', async ({ page }) => {
			await openEditor(page)
			await expect(page.getByTestId('board')).toHaveAttribute('aria-label', 'unFIX diagram')
			await chooseLanguage(page, 'fr')
			await expect(page.getByTestId('board')).toHaveAttribute('aria-label', 'Tableau unFIX')
		})
	})
})

test.describe('The language entries are named in both languages', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The selector is named in both languages', async ({ page }) => {
			await openEditorInFrench(page)
			await openProperties(page)
			await expect(propertiesLanguage(page)).toHaveAccessibleName('Langue')
			await expect(page.getByTestId('properties-dialog')).toHaveAccessibleName('Propriétés')
			await pressEscape(page)
			await chooseLanguage(page, 'en')
			await openProperties(page)
			await expect(propertiesLanguage(page)).toHaveAccessibleName('Language')
			await expect(page.getByTestId('properties-dialog')).toHaveAccessibleName('Properties')
		})
	})

	test.describe('with an English locale', () => {
		test.use({ locale: 'en-US' })

		test("The selector's label is visible", async ({ page }) => {
			await openEditor(page)
			await openProperties(page)
			// A visible label tied to the selector, like the labels "Title" and "Author" of their fields.
			const label = page.locator('label.properties-field', { has: propertiesLanguage(page) })
			await expect(label.locator('.properties-label')).toBeVisible()
			await expect(label.locator('.properties-label')).toHaveText('Language')
			await expect(page.getByRole('combobox', { name: 'Language', exact: true })).toHaveCount(1)
		})

		test('The names do not enter the document', async ({ page }) => {
			await openEditor(page)
			await chooseLanguage(page, 'fr')
			const french = readTtufx((await saveFile(page)).bytes)
			expect(french.document.language).toBe('fr')
			await chooseLanguage(page, 'en')
			const english = readTtufx((await saveFile(page)).bytes)
			expect(english.document.language).toBe('en')
			for (const file of [french, english]) {
				// The language code is the only trace of the language in the two JSON files.
				const text = JSON.stringify({ document: file.document, manifest: file.manifest })
				expect(text).not.toContain('English')
				expect(text).not.toContain('Français')
				expect(text).not.toContain('Langue')
				expect(Object.keys(file.manifest)).not.toContain('language')
			}
		})
	})
})

test.describe('The behavior settings button and its panel are named in both languages', () => {
	test.use({ locale: 'fr-FR' })

	test('The settings button is named in both languages', async ({ page }) => {
		const button = page.getByTestId('behavior-button')
		await openEditorInFrench(page)
		await expect(button).toHaveAttribute('aria-label', 'Réglages du comportement')
		expect(((await button.textContent()) ?? '').trim()).toBe('')
		await button.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Réglages du comportement')
		await chooseLanguage(page, 'en')
		await expect(button).toHaveAttribute('aria-label', 'Behavior settings')
		await button.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Behavior settings')
	})

	test('The panel is named in both languages', async ({ page }) => {
		const panel = page.getByTestId('behavior-panel')
		await openEditorInFrench(page)
		await openBehaviorPanel(page)
		await expect(panel).toHaveAccessibleName('Réglages du comportement')
		// The dialog of the language takes the focus, which folds the panel: it is unfolded again.
		await chooseLanguage(page, 'en')
		await openBehaviorPanel(page)
		await expect(panel).toHaveAccessibleName('Behavior settings')
		const names = await panel
			.getByRole('switch')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''))
		expect(names).toHaveLength(7)
		for (const name of names) expect(name.trim()).not.toBe('')
		expect(new Set(names).size).toBe(7)
	})
})

// ------------------------------- the vertical alignment control (text-vertical-align)

test.describe('The vertical alignment control is named in both languages', () => {
	test.use({ locale: 'fr-CA' })

	const TURF = {
		id: 'T',
		kind: 'turfTeamOfTeams',
		x: 300,
		y: 300,
		w: 594,
		h: 112,
		text: 'Plan',
	}

	/** Opens the label of the Turf (or of a Crew), in French, with the menu commands available. */
	async function openLabel(
		page: Page,
		shape: Record<string, unknown> = TURF,
		at = { x: 400, y: 380 },
	): Promise<void> {
		await installHostCommands(page)
		await openEditorInFrench(page)
		await seed(page, { shapes: [shape as never] })
		await click(page, at)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe((shape as { id: string }).id)
		await expect(valignGroup(page)).toBeVisible()
	}

	test('The buttons follow the language', async ({ page }) => {
		await openLabel(page)
		const french = [
			'Aligner le texte en haut',
			'Aligner le texte au milieu',
			'Aligner le texte en bas',
		]
		const english = [
			'Align text to the top',
			'Align text to the middle',
			'Align text to the bottom',
		]
		for (const [i, value] of (['top', 'middle', 'bottom'] as const).entries()) {
			await expect(valignButton(page, value)).toHaveAttribute('title', french[i] ?? '')
			await expect(valignButton(page, value)).toHaveAccessibleName(french[i] ?? '')
		}
		await sendLanguageCommand(page, 'en')
		for (const [i, value] of (['top', 'middle', 'bottom'] as const).entries()) {
			await expect(valignButton(page, value)).toHaveAttribute('title', english[i] ?? '')
			await expect(valignButton(page, value)).toHaveAccessibleName(english[i] ?? '')
		}
	})

	test('The group is named in both languages', async ({ page }) => {
		await openLabel(
			page,
			{ id: 'T', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44, text: 'Ops' },
			{ x: 400, y: 322 },
		)
		await expect(valignGroup(page)).toHaveAccessibleName('Alignement vertical')
		await sendLanguageCommand(page, 'en')
		await expect(valignGroup(page)).toHaveAccessibleName('Vertical alignment')
	})

	test('Switching while editing keeps the edit', async ({ page }) => {
		await openLabel(page, { ...TURF, text: undefined })
		await page.keyboard.type('Plan')
		await valignButton(page, 'bottom').click()
		const before = await readDocument(page)
		await sendLanguageCommand(page, 'en')
		expect(await editingId(page)).toBe('T')
		expect(await editorText(page)).toBe('Plan')
		await expect(valignButton(page, 'bottom')).toHaveAttribute('aria-pressed', 'true')
		const after = await readDocument(page)
		expect(withoutLanguage(after)).toEqual(withoutLanguage(before))
		expect(after.language).toBe('en')
	})
})

test.describe('The page control and its menus are named in both languages', () => {
	test.use({ locale: 'fr-FR' })

	test('The control and the list follow the language', async ({ page }) => {
		await openEditorInFrench(page)
		await openPageList(page)
		await expect(page.getByRole('menu', { name: 'Pages' })).toBeVisible()
		await expect(pageCreateRow(page)).toHaveText('Créer une nouvelle page')
		await expect(pageControl(page)).toHaveAccessibleName('Page : Page 1')
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		await chooseLanguage(page, 'en')
		await openPageList(page)
		await expect(page.getByRole('menu', { name: 'Pages' })).toBeVisible()
		await expect(pageCreateRow(page)).toHaveText('Create a new page')
		await expect(pageControl(page)).toHaveAccessibleName('Page: Page 1')
	})

	test('The menu of actions follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		const words = () => pageActionsMenu(page).getByRole('menuitem').allTextContents()
		await openPageList(page)
		await pageActions(page, 'Page 1').click()
		expect(await words()).toEqual([
			'Renommer',
			'Dupliquer',
			'Couleur de fond…',
			'Outils…',
			'Supprimer',
			'Monter',
			'Descendre',
		])
		await page.keyboard.press('Escape')
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		await chooseLanguage(page, 'en')
		await openPageList(page)
		await pageActions(page, 'Page 1').click()
		expect(await words()).toEqual([
			'Rename',
			'Duplicate',
			'Background color…',
			'Tools…',
			'Delete',
			'Move up',
			'Move down',
		])
	})

	test('The confirmation is written in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, pagesNamed(['Page 1', 'Cible'], [[], [base('B', 300, 300)]]))
		await pageAction(page, 'Cible', 'delete')
		const french = page.getByRole('dialog', { name: 'Supprimer la page' })
		await expect(french).toBeVisible()
		await expect(french).toContainText('« Cible »')
		await expect(french.getByRole('button')).toHaveText(['Annuler', 'Supprimer'])
		await french.getByRole('button', { name: 'Annuler' }).click()
		await expect(french).toBeHidden()
		// The focus is back on the row of the current page, in the list.
		await expect(pageRow(page, 'Page 1')).toBeFocused()
		await page.keyboard.press('Escape')
		await expect(pageListMenu(page)).toBeHidden()
		await chooseLanguage(page, 'en')
		await pageAction(page, 'Cible', 'delete')
		const english = page.getByRole('dialog', { name: 'Delete page' })
		await expect(english).toBeVisible()
		await expect(english.getByRole('button')).toHaveText(['Cancel', 'Delete'])
	})

	test('A page name is not translated', async ({ page }) => {
		await openEditor(page)
		await seed(page, pagesNamed(['Page 1', 'Target']))
		await openPageList(page)
		expect(await pageListNames(page)).toEqual(['Page 1', 'Target'])
		await page.keyboard.press('Escape')
		await chooseLanguage(page, 'fr')
		const pages = (await readDocument(page)).pages?.map((p) => p.name)
		await openPageList(page)
		expect(await pageListNames(page)).toEqual(['Page 1', 'Target'])
		expect(pages).toEqual(['Page 1', 'Target'])
	})
})

// ------------------------------------ the free shapes (shapes-core)

const SHAPE_KINDS = [
	'shapeOval',
	'shapeRect',
	'shapeDiamond',
	'shapeTriangle',
	'shapeStart',
	'shapeSubprocess',
]
const SHAPE_NAMES_EN = ['Oval', 'Rectangle', 'Diamond', 'Triangle', 'Start', 'Subprocess']
const SHAPE_NAMES_FR = ['Ovale', 'Rectangle', 'Losange', 'Triangle', 'Début', 'Sous-processus']

test.describe('The free shapes and the Shapes group are named in both languages', () => {
	test('The Shapes tiles are named in both languages', async ({ page }) => {
		await openEditor(page)
		for (const [language, names] of [
			['en', SHAPE_NAMES_EN],
			['fr', SHAPE_NAMES_FR],
		] as const) {
			if (language === 'fr') await chooseLanguage(page, 'fr')
			for (const [i, kind] of SHAPE_KINDS.entries()) {
				const tile = page.getByTestId(`palette-${kind}`)
				await expect(tile, kind).toHaveAttribute('aria-label', names[i] ?? '')
				await tile.hover()
				await expect(page.getByRole('tooltip')).toHaveText(names[i] ?? '')
			}
		}
	})

	test('The Shapes group is named in both languages', async ({ page }) => {
		await openEditor(page)
		const last = async () =>
			page.getByTestId('palette').locator('fieldset').last().getAttribute('aria-label')
		expect(await last()).toBe('Shapes')
		await chooseLanguage(page, 'fr')
		expect(await last()).toBe('Formes')
	})

	test('A free shape on the board is named in the language', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [{ id: 'D', kind: 'shapeDiamond', x: 300, y: 300, w: 140, h: 100 }],
		})
		const node = page.locator('[data-shape-id="D"]')
		await expect(node).toHaveAttribute('aria-label', 'Diamond')
		await expect(node.locator('title')).toHaveText('Diamond')
		await chooseLanguage(page, 'fr')
		await expect(node).toHaveAttribute('aria-label', 'Losange')
		await expect(node.locator('title')).toHaveText('Losange')
	})

	test('The stored kind of a free shape does not depend on the language', async ({ browser }) => {
		const documents: Document[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await page.getByTestId('palette-shapeDiamond').click()
			await click(page, { x: 400, y: 400 })
			documents.push(await readDocument(page))
			await context.close()
		}
		for (const doc of documents) {
			expect(doc.shapes.map((s) => s.kind)).toEqual(['shapeDiamond'])
			const text = JSON.stringify(doc)
			// No value of the document is a name: the kind key `shapeDiamond` holds the word, a name
			// would be a whole string value.
			for (const name of ['Losange', 'Diamond']) expect(text).not.toContain(`"${name}"`)
		}
		expect(withoutLanguage(documents[0] as Document)).toEqual(
			withoutLanguage(documents[1] as Document),
		)
	})
})

test.describe('The shape style bar is named in both languages', () => {
	/** The accessible names of the controls of the shape style bar, in order. */
	async function styleNames(page: Page): Promise<(string | null)[]> {
		return page
			.getByTestId('shape-style-toolbar')
			.locator('button, input')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
	}

	test('The style bar follows the language', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await seed(page, { shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 }] })
		await click(page, { x: 380, y: 350 })
		expect(await styleNames(page)).toEqual([
			'Stroke color',
			'Fill color',
			'No fill',
			'Thickness',
			'Line style',
			'Corner radius',
			'Lock',
		])
		await sendLanguageCommand(page, 'fr')
		await expect(page.getByTestId('shape-stroke')).toHaveAttribute(
			'aria-label',
			'Couleur du contour',
		)
		expect(await styleNames(page)).toEqual([
			'Couleur du contour',
			'Couleur de remplissage',
			'Sans remplissage',
			'Épaisseur',
			'Style de trait',
			'Arrondi des angles',
			'Verrouiller',
		])
		expect(await selectedIds(page)).toEqual(['R'])
	})

	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The entries of the thickness and the stroke style are named in both languages', async ({
			page,
		}) => {
			await openEditorInFrench(page)
			await seed(page, {
				shapes: [{ id: 'O', kind: 'shapeOval', x: 300, y: 300, w: 160, h: 100 }],
			})
			await click(page, { x: 380, y: 350 })
			for (const [trigger, palette, names] of [
				['shape-thickness', 'thickness-palette', ['Fine', 'Moyenne', 'Épaisse']],
				['shape-dash', 'dash-palette', ['Continu', 'Tirets', 'Pointillés']],
			] as const) {
				await page.getByTestId(trigger).click()
				const entries = page.getByTestId(palette).locator('button')
				await expect(entries).toHaveCount(3)
				for (const [i, name] of names.entries()) {
					await expect(entries.nth(i)).toHaveAttribute('aria-label', name)
					await entries.nth(i).hover()
					await expect(page.getByRole('tooltip')).toHaveText(name)
				}
				await page.keyboard.press('Escape')
			}
		})
	})
})

test.describe('The connector style bar is named in both languages', () => {
	/** A connector with two free ends from (300, 300) to (500, 300). */
	const line = {
		id: 'k',
		kind: 'connector',
		x: 300,
		y: 300,
		w: 200,
		h: 0,
		connector: { from: { x: 300, y: 300 }, to: { x: 500, y: 300 }, route: 'elbow', points: [] },
	} as unknown as Shape

	/** The accessible names of the controls of the connector style bar, in order. */
	async function styleNames(page: Page): Promise<(string | null)[]> {
		return page
			.getByTestId('connector-style-toolbar')
			.locator('button, input')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
	}

	test('The connector style bar follows the language', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await seed(page, { shapes: [line] })
		await click(page, { x: 400, y: 300 })
		await expect(page.getByTestId('connector-style-toolbar')).toHaveAttribute(
			'aria-label',
			'Connector style',
		)
		expect(await styleNames(page)).toEqual([
			'Line color',
			'Line style',
			'Start arrowhead',
			'End arrowhead',
			'Path',
			'Lock',
		])
		await sendLanguageCommand(page, 'fr')
		await expect(page.getByTestId('connector-stroke')).toHaveAttribute(
			'aria-label',
			'Couleur du trait',
		)
		expect(await styleNames(page)).toEqual([
			'Couleur du trait',
			'Style de trait',
			'Pointe de départ',
			"Pointe d'arrivée",
			'Tracé',
			'Verrouiller',
		])
		await expect(page.getByTestId('connector-style-toolbar')).toHaveAttribute(
			'aria-label',
			'Style du connecteur',
		)
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('The heads and the paths are named in both languages', async ({ page }) => {
			await openEditorInFrench(page)
			await seed(page, { shapes: [line] })
			await click(page, { x: 400, y: 300 })
			for (const [trigger, palette, names] of [
				[
					'connector-end-head',
					'head-palette',
					['Aucune', 'Flèche ouverte', 'Triangle plein', 'Rond plein', 'Losange plein'],
				],
				['connector-route', 'route-palette', ['Angle droit', 'Ligne droite', 'Courbe']],
			] as const) {
				await page.getByTestId(trigger).click()
				const entries = page.getByTestId(palette).locator('button')
				await expect(entries).toHaveCount(names.length)
				for (const [i, name] of names.entries()) {
					await expect(entries.nth(i)).toHaveAttribute('aria-label', name)
					await entries.nth(i).hover()
					await expect(page.getByRole('tooltip')).toHaveText(name)
				}
				await page.keyboard.press('Escape')
			}
		})
	})
})

test.describe('The frames and the export scope are named in both languages', () => {
	test('The Frame tile is named in both languages', async ({ page }) => {
		await openEditor(page)
		const tile = page.getByTestId('palette-frame')
		await expect(tile).toHaveAttribute('aria-label', 'Frame')
		await chooseLanguage(page, 'fr')
		await expect(tile).toHaveAttribute('aria-label', 'Cadre')
		await tile.hover()
		await expect(page.getByRole('tooltip')).toHaveText('Cadre')
	})

	test('The Export frame button is named in both languages', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300)],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 2, y: 200 })
		await expect(page.getByTestId('frame-export')).toHaveAccessibleName('Export frame')
		await chooseLanguage(page, 'fr')
		await click(page, { x: 2, y: 200 })
		await expect(page.getByTestId('frame-export')).toHaveAccessibleName('Exporter le cadre')
	})

	test('The Presentation section is named in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		await openProperties(page)
		await expect(propertiesPresentation(page).getByRole('heading')).toHaveText('Présentation')
		await expect(propertiesFrameRatio(page)).toHaveAccessibleName('Format des cadres')
		const options = await propertiesFrameRatio(page)
			.locator('option')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent))
		expect(options).toEqual(['16:9', '4:3'])
	})

	test('The scope is named in both languages', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		const names = async () =>
			Promise.all(
				(['page', 'selection', 'frame'] as const).map(async (scope) =>
					(await scopeOption(page, scope).locator('xpath=..').innerText()).trim(),
				),
			)
		await openExport(page)
		await expect(page.getByTestId('export-scope').locator('legend')).toHaveText('Scope')
		expect(await names()).toEqual(['Whole drawing', 'Selection', 'Frame'])
		await exportCancel(page).click()
		// A modal dialog owns the window in the web build: the language is switched between two
		// openings of the dialog.
		await chooseLanguage(page, 'fr')
		await openExport(page)
		await expect(page.getByTestId('export-scope').locator('legend')).toHaveText('Étendue')
		expect(await names()).toEqual(['Tout le dessin', 'Sélection', 'Cadre'])
	})

	test('The frame keys exist in both dictionaries', async () => {
		const keys = (Object.keys(dictionaries.en) as Key[]).filter((k) =>
			/^(frame\.|kind\.frame$|properties\.(presentation|frameRatio)$|export\.(scope|frameChoice))/.test(
				k,
			),
		)
		expect(keys.length).toBeGreaterThanOrEqual(12)
		for (const key of keys) {
			expect(dictionaries.fr[key], key).toBeTruthy()
			expect(dictionaries.en[key], key).toBeTruthy()
		}
	})
})

test.describe('The Presentation panel is named in both languages', () => {
	test.use({ locale: 'en-US' })

	test('The panel follows the language', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			nextId: 100,
			shapes: [frame({ id: 'A', x: 100, y: 100, w: 320, h: 180, name: 'Intro' })],
			pages: [{ id: 'page-0', name: 'Today', shapes: [] }],
		})
		await openPanel(page)
		await expect(page.getByRole('region', { name: 'Presentation', exact: true })).toBeVisible()
		await chooseLanguage(page, 'fr')
		const region = page.getByRole('region', { name: 'Présentation', exact: true })
		await expect(region).toBeVisible()
		const list = region.getByRole('list', { name: 'Diapositives' })
		await expect(list).toBeVisible()
		await expect(
			list.getByRole('listitem', { name: 'Diapositive 1 : Intro, Today', exact: true }),
		).toBeVisible()
		await expect(presentButton(page)).toHaveText('Présenter')
		await expect(page.getByRole('radio', { name: 'Animée', exact: true })).toBeVisible()
		await expect(page.getByRole('radio', { name: 'Coupe franche', exact: true })).toBeVisible()
		await expect(page.getByTestId('presentation-button')).toHaveAttribute(
			'aria-label',
			'Présentation',
		)
	})

	test('The empty presentation is written in both languages', async ({ page }) => {
		await openEditor(page)
		await openPanel(page)
		await expect(presentationEmpty(page)).toHaveText(
			'No slide yet. Add a frame with the Frame tile of the palette.',
		)
		await presentButton(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Add a frame to present')
		await chooseLanguage(page, 'fr')
		await expect(presentationEmpty(page)).toHaveText(
			"Aucune diapositive pour l'instant. Ajoutez un cadre avec la tuile Cadre de la palette.",
		)
		await page.mouse.move(0, 0)
		await presentButton(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Ajoutez un cadre pour présenter')
	})

	test('A reorder is announced in French', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, {
			nextId: 100,
			language: 'fr',
			shapes: ['A', 'B', 'C'].map((id, i) =>
				frame({ id, x: 100 + 400 * i, y: 100, w: 320, h: 180, name: id }),
			),
		})
		await openPanel(page)
		await slideButton(page, 'C', 'up').click()
		await expect(presentationLive(page)).toHaveText(
			'\u00ab C \u00bb est maintenant en position 2 sur 3',
		)
	})
})

test.describe('The document colors are named in both languages', () => {
	test('The Document colors section follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		await openProperties(page)
		const section = page.getByTestId('properties-document-colors')
		await expect(section).toHaveAccessibleName('Couleurs du document')
		await expect(page.getByTestId('properties-color-1')).toHaveAccessibleName(
			'Choisir la couleur 1',
		)
		await expect(page.getByTestId('properties-color-hex-1')).toHaveAccessibleName(
			'Code hexadécimal de la couleur 1',
		)
		await expect(page.getByTestId('properties-color-name-1')).toHaveAccessibleName(
			'Nom de la couleur 1',
		)
		await expect(page.getByTestId('properties-color-clear-1')).toHaveAccessibleName(
			'Effacer la couleur 1',
		)
		await pressEscape(page)
		await chooseLanguage(page, 'en')
		await openProperties(page)
		await expect(section).toHaveAccessibleName('Document colors')
		await expect(page.getByTestId('properties-color-1')).toHaveAccessibleName('Choose color 1')
		await expect(page.getByTestId('properties-color-hex-1')).toHaveAccessibleName(
			'Hex code of color 1',
		)
		await expect(page.getByTestId('properties-color-name-1')).toHaveAccessibleName(
			'Name of color 1',
		)
		await expect(page.getByTestId('properties-color-clear-1')).toHaveAccessibleName('Clear color 1')
	})

	test('The swatch tooltips are the names in both languages', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		await sendLanguageCommand(page, 'fr')
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
			documentColors: [
				{ slot: 1, hex: '#0a7f5c', name: 'Marque' },
				{ slot: 4, hex: '#c0392b' },
			],
			language: 'fr',
		})
		await click(page, { x: 450, y: 222 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.getByTestId('shape-icon-color').click()
		const palette = page.getByTestId('color-palette')
		await expect(palette.getByRole('group', { name: 'Couleurs du document' })).toBeVisible()
		for (const language of ['fr', 'en'] as const) {
			if (language === 'en') await sendLanguageCommand(page, 'en')
			await expect(palette).toBeVisible()
			if (language === 'en') {
				await expect(palette.getByRole('group', { name: 'Document colors' })).toBeVisible()
			}
			await expect(page.getByTestId('doc-color-1')).toHaveAccessibleName('Marque')
			await expect(page.getByTestId('doc-color-4')).toHaveAccessibleName('#c0392b')
			await page.getByTestId('doc-color-1').hover()
			await expect(page.getByRole('tooltip', { name: 'Marque' })).toBeVisible()
			await page.getByTestId('doc-color-4').hover()
			await expect(page.getByRole('tooltip', { name: '#c0392b' })).toBeVisible()
		}
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('The invalid hex message follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		await openProperties(page)
		await page.getByTestId('properties-color-hex-1').fill('#zzz')
		await page.keyboard.press('Tab')
		await expect(page.getByTestId('properties-color-message-1')).toHaveText(
			'Saisissez une couleur au format #rrggbb.',
		)
	})
})

test.describe('The background dialog of a page is named in both languages', () => {
	test('The background dialog follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, pagesNamed(['Cible']))
		let dialog = await openBackgroundDialog(page, 'Cible')
		await expect(
			page.getByRole('dialog', { name: 'Couleur de fond de la page « Cible »' }),
		).toBeVisible()
		await expect(dialog.getByTestId('page-background-default')).toHaveAccessibleName('Par défaut')
		await expect(dialog.getByRole('button', { name: 'Rouge clair', exact: true })).toBeVisible()
		await expect(dialog.getByLabel('Couleur personnalisée')).toBeVisible()
		await expect(dialog.getByRole('textbox', { name: 'Code hexadécimal' })).toBeVisible()
		await dialog.getByRole('button', { name: 'Fermer' }).click()
		await expect(dialog).toBeHidden()
		await escapePageListAfterDialog(page)
		await chooseLanguage(page, 'en')
		dialog = await openBackgroundDialog(page, 'Cible')
		await expect(
			page.getByRole('dialog', { name: 'Background color of the page “Cible”' }),
		).toBeVisible()
		await expect(dialog.getByTestId('page-background-default')).toHaveAccessibleName('Default')
		await expect(dialog.getByRole('button', { name: 'Light red', exact: true })).toBeVisible()
		await expect(dialog.getByLabel('Custom color')).toBeVisible()
		await expect(dialog.getByRole('textbox', { name: 'Hex code' })).toBeVisible()
		await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
	})

	test('The invalid hex message of the background follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-hex').fill('#zzz')
		await dialog.getByTestId('page-background-hex').press('Enter')
		await expect(dialog.getByText('Saisissez une couleur au format #rrggbb.')).toBeVisible()
	})
})

test.describe('The text size control is named in both languages', () => {
	/** The accessible names of the field and of the three buttons, and the tooltip of each button. */
	async function namesOf(page: Page): Promise<{ names: string[]; tips: string[] }> {
		const control = page.getByTestId('text-size')
		const names: string[] = []
		for (const id of ['text-size-input', 'text-size-minus', 'text-size-plus', 'text-size-auto']) {
			names.push((await control.getByTestId(id).getAttribute('aria-label')) ?? '')
		}
		const tips: string[] = []
		for (const id of ['text-size-minus', 'text-size-plus', 'text-size-auto']) {
			await control.getByTestId(id).hover()
			tips.push((await page.getByRole('tooltip').textContent()) ?? '')
			await page.mouse.move(5, 5)
		}
		return { names, tips }
	}

	test('The size control is named in French', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, { shapes: [postIt('P', 300, 200, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
		const { names, tips } = await namesOf(page)
		expect(names).toEqual([
			'Taille du texte',
			'Réduire la taille du texte',
			'Augmenter la taille du texte',
			'Taille automatique',
		])
		expect(tips).toEqual(names.slice(1))
	})

	test('The size control follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, text: 'Ops' }],
		})
		await click(page, { x: 400, y: 322 })
		expect(await selectedIds(page)).toEqual(['C'])
		const before = (await readDocument(page)).shapes
		await chooseLanguage(page, 'en')
		await expect(page.getByTestId('text-size-input')).toHaveAccessibleName('Text size')
		const { names } = await namesOf(page)
		expect(names).toEqual([
			'Text size',
			'Decrease text size',
			'Increase text size',
			'Automatic size',
		])
		expect((await readDocument(page)).shapes).toEqual(before)
	})
})

test.describe('The Text sizes section is named in both languages', () => {
	/** The names of the rows of the section, in order. */
	const rowNames = (page: Page) =>
		page
			.getByTestId('properties-text-sizes')
			.locator('[data-testid^="properties-text-size-"] > .properties-label')
			.allTextContents()

	test('The Text sizes section is named in French', async ({ page }) => {
		await openEditorInFrench(page)
		await openProperties(page)
		await expect(page.getByTestId('properties-text-sizes')).toHaveAccessibleName('Tailles de texte')
		expect(await rowNames(page)).toEqual([
			'Noms des avatars',
			'Noms des marqueurs de Base',
			'Titres des Bases et des Turfs',
			'Titres des Crews',
			'Titres des Forums',
			'Post-its',
			'Textes libres',
			'Formes libres',
			'Étiquettes des connecteurs',
			"Noms des cadres (à l'écran)",
			'Légende',
		])
		await expect(
			page.getByTestId('properties-text-size-postIt').getByTestId('text-size-plus'),
		).toHaveAccessibleName('Augmenter la taille du texte')
	})

	test('The Text sizes section is named in English', async ({ page }) => {
		await openEditor(page)
		await chooseLanguage(page, 'en')
		await openProperties(page)
		await expect(page.getByTestId('properties-text-sizes')).toHaveAccessibleName('Text sizes')
		expect(await rowNames(page)).toEqual([
			'Avatar names',
			'Base marker names',
			'Base and Turf titles',
			'Crew titles',
			'Forum titles',
			'Post-its',
			'Free texts',
			'Free shapes',
			'Connector labels',
			'Frame names (on screen)',
			'Legend',
		])
	})
})

test.describe('The navigation choice is named in both languages', () => {
	test('The navigation buttons are named in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		const trackpad = page.getByTestId('navigation-trackpad')
		const mouse = page.getByTestId('navigation-mouse')
		const group = page.getByTestId('zoom-controls').locator('fieldset').first()
		await expect(trackpad).toHaveAttribute('aria-label', 'Navigation au pavé tactile')
		await expect(mouse).toHaveAttribute('aria-label', 'Navigation à la souris')
		await expect(group).toHaveAttribute('aria-label', 'Navigation')
		await chooseLanguage(page, 'en')
		await expect(trackpad).toHaveAttribute('aria-label', 'Trackpad navigation')
		await expect(mouse).toHaveAttribute('aria-label', 'Mouse navigation')
		await expect(group).toHaveAttribute('aria-label', 'Navigation')
	})

	test('The navigation tooltips are written in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		const trackpad = page.getByTestId('navigation-trackpad')
		const mouse = page.getByTestId('navigation-mouse')
		const tip = page.getByRole('tooltip')
		await mouse.hover()
		await expect(tip).toHaveText('Passer à la navigation à la souris')
		await trackpad.hover()
		await expect(tip).toHaveText('Navigation au pavé tactile')
		await chooseLanguage(page, 'en')
		await mouse.hover()
		await expect(tip).toHaveText('Switch to mouse navigation')
		await trackpad.hover()
		await expect(tip).toHaveText('Trackpad navigation')
	})

	test('The Camera rows of the Help dialog follow the language', async ({ page }) => {
		await openEditorInFrench(page)
		const dialog = page.getByTestId('help-dialog')
		const open = async () => {
			await page.getByTestId('file-group').getByTestId('help-button').click()
			await expect(dialog).toBeVisible()
		}
		const rows = page.getByTestId('help-group-camera').locator('[data-testid^="help-shortcut-"]')
		await open()
		await expect(rows.locator('dt')).toHaveText([
			'Déplacer la vue (pavé tactile)',
			'Zoom (pavé tactile)',
			'Zoom (souris)',
			'Choisir la navigation au pavé tactile ou à la souris (boutons en bas à droite)',
			'Déplacer la vue avec la main',
			'Déplacer la vue avec le bouton du milieu',
			'Zoom avant',
			'Zoom arrière',
			'Zoom à 100 %',
			'Ajuster au contenu',
			'Ajuster à la sélection',
			'Outil main',
			"Revenir à l'outil de sélection",
		])
		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await chooseLanguage(page, 'en')
		await open()
		await expect(rows.locator('dt')).toHaveText([
			'Pan (trackpad)',
			'Zoom (trackpad)',
			'Zoom (mouse)',
			'Choose trackpad or mouse navigation (buttons at the bottom right)',
			'Pan with the hand',
			'Pan with the middle button',
			'Zoom in',
			'Zoom out',
			'Zoom to 100 %',
			'Fit to content',
			'Fit to the selection',
			'Hand tool',
			'Back to the selection tool',
		])
	})
})

test.describe('The Hand tool is named in both languages', () => {
	test('The Hand toggle is named in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		const hand = page.getByTestId('hand-tool')
		const tip = page.getByRole('tooltip')
		await expect(hand).toHaveAttribute('aria-label', 'Main (H)')
		await hand.hover()
		await expect(tip).toHaveText('Main (H)')
		await chooseLanguage(page, 'en')
		await expect(hand).toHaveAttribute('aria-label', 'Hand (H)')
		await page.mouse.move(0, 0)
		await hand.hover()
		await expect(tip).toHaveText('Hand (H)')
	})
})

test.describe('The Hand tool is named in both languages', () => {
	test('The Hand rows of the Help dialog follow the language', async ({ page }) => {
		await openEditorInFrench(page)
		const dialog = page.getByTestId('help-dialog')
		const open = async () => {
			await page.getByTestId('file-group').getByTestId('help-button').click()
			await expect(dialog).toBeVisible()
		}
		const labels = page
			.getByTestId('help-group-camera')
			.locator('[data-testid^="help-shortcut-"] dt')
		const lastTwo = async () => (await labels.allTextContents()).slice(-2)
		await open()
		await expect.poll(lastTwo).toEqual(['Outil main', "Revenir à l'outil de sélection"])
		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await chooseLanguage(page, 'en')
		await open()
		await expect.poll(lastTwo).toEqual(['Hand tool', 'Back to the selection tool'])
	})
})

test.describe('The fit and the zoom shortcuts are named in both languages', () => {
	test('The zoom and fit rows of the Help dialog follow the language', async ({ page }) => {
		await openEditorInFrench(page)
		const dialog = page.getByTestId('help-dialog')
		const open = async () => {
			await page.getByTestId('file-group').getByTestId('help-button').click()
			await expect(dialog).toBeVisible()
		}
		const ids = ['zoom-in', 'zoom-out', 'zoom-reset', 'fit-content', 'fit-selection']
		const rows = ids.map((id) => page.getByTestId(`help-shortcut-${id}`))
		const labels = async () => Promise.all(rows.map((row) => row.locator('dt').textContent()))
		const keys = async () => Promise.all(rows.map((row) => row.locator('dd').textContent()))
		await open()
		await expect
			.poll(labels)
			.toEqual([
				'Zoom avant',
				'Zoom arrière',
				'Zoom à 100 %',
				'Ajuster au contenu',
				'Ajuster à la sélection',
			])
		const keysInFrench = await keys()
		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		await chooseLanguage(page, 'en')
		await open()
		await expect
			.poll(labels)
			.toEqual(['Zoom in', 'Zoom out', 'Zoom to 100 %', 'Fit to content', 'Fit to the selection'])
		expect(await keys()).toEqual(keysInFrench)
	})

	test('The fit entry is named in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		const level = page.getByTestId('zoom-level')
		const menu = page.getByTestId('zoom-menu')
		const entry = menu.locator('[role="menuitem"]')
		await level.click()
		await expect(menu).toBeVisible()
		await expect(page.getByTestId('zoom-fit')).toHaveText(/^Ajuster au contenu\s*Shift\+1$/)
		await expect(entry.last()).toHaveAccessibleName('Ajuster au contenu')
		await page.keyboard.press('Escape')
		await expect(menu).toHaveCount(0)
		await chooseLanguage(page, 'en')
		await level.click()
		await expect(page.getByTestId('zoom-fit')).toHaveText(/^Fit to content\s*Shift\+1$/)
		await expect(entry.last()).toHaveAccessibleName('Fit to content')
	})
})

test.describe('The items of the context menus are named in both languages', () => {
	/** The labels of the open context menu, in order. */
	const labels = (page: Page) =>
		page
			.getByTestId('context-menu')
			.locator('[role="menuitem"] [data-part="label"]')
			.allTextContents()

	/** A right click at a document point. */
	async function rightClick(page: Page, at: { x: number; y: number }): Promise<void> {
		const s = await toScreen(page, at)
		await page.mouse.click(s.x, s.y, { button: 'right' })
	}

	test('The board menu is labelled in French', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await rightClick(page, { x: 800, y: 450 })
		await expect(page.getByTestId('context-menu')).toBeVisible()
		expect(await labels(page)).toEqual([
			'Coller',
			'Tout sélectionner',
			'Ajuster au contenu',
			'Zoom à 100 %',
		])
	})

	test('The board menu is labelled in English', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await rightClick(page, { x: 800, y: 450 })
		await expect(page.getByTestId('context-menu')).toBeVisible()
		expect(await labels(page)).toEqual(['Paste', 'Select all', 'Fit to content', 'Zoom to 100 %'])
	})

	test('The menu of the selection is labelled in French', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await rightClick(page, { x: 200, y: 200 })
		await expect(page.getByTestId('context-menu')).toBeVisible()
		expect(await labels(page)).toEqual([
			'Couper',
			'Copier',
			'Coller',
			'Dupliquer',
			'Mettre au premier plan',
			'Avancer',
			'Reculer',
			"Mettre à l'arrière-plan",
			'Verrouiller',
			'Supprimer',
		])
	})
})

test.describe('The notice of a refused clipboard is translated', () => {
	test('The notice of a refused clipboard is in French', async ({ page }) => {
		// No grant of the clipboard: headless Chromium refuses the page the read.
		await openEditorInFrench(page)
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		const s = await toScreen(page, { x: 800, y: 450 })
		await page.mouse.click(s.x, s.y, { button: 'right' })
		await page.getByTestId('context-menu-paste').click()
		const keys = (await isMac(page)) ? 'Cmd+V' : 'Ctrl+V'
		await expect(page.getByTestId('file-alert')).toHaveText(
			`Le navigateur ne laisse pas la page lire le presse-papiers : collez avec ${keys}.`,
		)
	})
})

test.describe('A reminder of the path shortcuts is shown while a path is edited', () => {
	/** A French editor holding A and B joined by the curve `k`, the curve selected. */
	async function frenchSelectedCurve(page: Page): Promise<void> {
		await openEditorInFrench(page)
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'shapeRect', x: 100, y: 100, w: 160, h: 100 },
				{ id: 'B', kind: 'shapeRect', x: 380, y: 260, w: 160, h: 100 },
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'curve'),
			],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
	}

	test('The reminder is translated', async ({ page }) => {
		await openEditor(page)
		test.skip(
			await isMac(page),
			'macOS names Option: see "The reminder names Option and Maj in French on macOS"',
		)
		await frenchSelectedCurve(page)
		await expect(page.getByTestId('path-hint')).toHaveText(
			'Alt-clic sur la ligne : ajouter un point · Alt-Maj-clic sur un point : le retirer',
		)
	})

	test('The reminder names Option and Maj in French on macOS', async ({ page }) => {
		await openEditor(page)
		test.skip(!(await isMac(page)), 'another system names Alt: see "The reminder is translated"')
		await frenchSelectedCurve(page)
		await expect(page.getByTestId('path-hint')).toHaveText(
			'Option-clic sur la ligne : ajouter un point · Option-Maj-clic sur un point : le retirer',
		)
	})
})

test.describe('The Tools dialog of a page is named in both languages', () => {
	test('The Tools dialog follows the language', async ({ page }) => {
		await openEditorInFrench(page)
		await seed(page, pagesNamed(['Cible']))
		let dialog = await openToolsDialog(page, 'Cible')
		await expect(page.getByRole('dialog', { name: 'Outils de la page « Cible »' })).toBeVisible()
		expect(await dialog.getByRole('rowheader').allTextContents()).toEqual([
			'unFIX',
			'Commun',
			'Diagramme',
			'Présentation',
		])
		expect(await dialog.getByRole('columnheader').allTextContents()).toEqual([
			'Propriétaire',
			'Participants',
		])
		await expect(toolSwitch(page, 'diagram', 'participants')).toHaveAccessibleName(
			'Diagramme pour Participants',
		)
		await expect(dialog.getByRole('button', { name: 'Fermer' })).toBeVisible()
		await closeToolsAndList(page)
		await chooseLanguage(page, 'en')
		dialog = await openToolsDialog(page, 'Cible')
		await expect(page.getByRole('dialog', { name: 'Tools of the page “Cible”' })).toBeVisible()
		expect(await dialog.getByRole('rowheader').allTextContents()).toEqual([
			'unFIX',
			'Common',
			'Diagram',
			'Presentation',
		])
		expect(await dialog.getByRole('columnheader').allTextContents()).toEqual([
			'Owner',
			'Participants',
		])
		await expect(toolSwitch(page, 'diagram', 'participants')).toHaveAccessibleName(
			'Diagram for Participants',
		)
		await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
	})

	test('The Tools action is named in French', async ({ page }) => {
		await openEditorInFrench(page)
		await openPageList(page)
		await pageActions(page, 'Page 1').click()
		const actions = pageActionsMenu(page).getByRole('menuitem')
		await expect(actions.nth(3)).toHaveText('Outils…')
	})
})
