import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	ALL_GROUPS,
	AUTO_ROUTE,
	applyProperties,
	armTool,
	avatar,
	backgroundToggle,
	badge,
	bar,
	base,
	boardBackground,
	rect as box160,
	boxOf,
	buildTtufx,
	buildTtufxV2,
	chooseBackground,
	chooseFill,
	chooseFrameRatio,
	chooseLanguage,
	choosePostItColor,
	click,
	closeToolsDialog,
	createPage,
	createShape,
	currentPage,
	curveAB,
	drag,
	drag as dragOf,
	dragShapeBy,
	duplicateShortcut,
	ELBOW_AB,
	type ExportChoices,
	editingId,
	elbowAB,
	expectRows,
	exportAs,
	fontFamilyOf,
	fontSizeOf,
	formatOption,
	frame,
	framesOf,
	freeText,
	gridToggleOfExport,
	readHistory as historyOf,
	isMac,
	connector as joint,
	keyCanceled,
	labelGaps,
	lettersOf,
	make,
	makeBadge,
	makeStar,
	makeTeam,
	manifestOf,
	markerOf,
	modifier,
	moveTo,
	NOW,
	openBackgroundDialog,
	openEditor,
	openExport,
	openFile,
	openFileCanceled,
	openFileRefused,
	openFileUnanswered,
	openFillPalette,
	openFile as openOf,
	openPanel,
	openPostItColorPalette,
	openProperties,
	openToolsDialog,
	outlineOf,
	PALETTE_COMMANDS,
	pageBackgrounds,
	pageCreateRow,
	paged,
	pagedWithBackgrounds,
	pageGroups,
	pageIds,
	pageList,
	pageNames,
	pageShapes,
	pagesNamed,
	paletteGroupIds,
	part,
	postIt,
	press,
	pressBehaviorSwitch,
	pressEscape,
	propertiesAuthor,
	propertiesDescription,
	propertiesFormat,
	propertiesFrameRatio,
	propertiesTitle,
	readAssets,
	readCamera,
	readDocument,
	readFrames,
	readGrid,
	readGuides,
	readHistory,
	readSequence,
	readShape,
	readShapes,
	readTtufx,
	realArchive,
	release,
	renamePage,
	reorderPage,
	rotateTo,
	readRoute as routeOf,
	SPEC_PATH,
	SPEC_ROUTE,
	saveFile,
	saveFile as saveOf,
	scaleOption,
	screenBox,
	seed,
	seedAsset,
	selectAllShortcut,
	selectedIds,
	setBadgeNumber,
	setCamera,
	setProperties,
	setTextSizes,
	setTools,
	settingsWithSizes,
	sha256,
	readShape as shapeOf,
	readShapes as shapesOf,
	slideButton,
	slideNames,
	star,
	statesWithOff,
	switchPage,
	switchStates,
	team,
	teamFigure,
	textBox,
	textBoxOf,
	textColorOf,
	textPoint,
	toScreen as toScreenOf,
	buildTtufx as ttufxOf,
	readTtufx as ttufxRead,
	turf,
	turnedCenterOf,
	typeDescription,
	undo,
	watchClipboard,
	wheel,
	withHiddenTools,
	words,
} from './helpers'
import { expectSlots, setDocumentColors } from './helpers/document-colors'

const LATER = '2026-04-02T11:30:00Z'
/** How the page writes a time: ISO 8601, UTC, with milliseconds. */
const stamp = (time: string) => new Date(time).toISOString()
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

/** Fixes the time the page reads, so that a save is a function of the document and this time. */
async function at(page: Page, time: string): Promise<void> {
	await page.clock.setFixedTime(new Date(time))
}

/** A fresh page: nothing of the previous session is left. */
async function fresh(page: Page, time = NOW): Promise<void> {
	await at(page, time)
	await openEditor(page)
}

const alert = (page: Page) => page.getByRole('alert')

test.describe('Saving a document', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
	})

	test('Save gives a .ttufx file', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const file = await saveFile(page)
		expect(file.name).toBe('untitled.ttufx')
		expect(readTtufx(file.bytes).document.shapes).toHaveLength(1)
	})

	test('Save keeps the name of the opened file', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(), 'plan.ttufx')
		await expect(alert(page)).toHaveCount(0)
		expect((await saveFile(opened)).name).toBe('plan.ttufx')
	})

	test('Save from the keyboard', async ({ page }) => {
		await watchClipboard(page)
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const byButton = await saveFile(page)
		const byKeyboard = await saveFile(page, 'keyboard')
		expect(byKeyboard.name).toBe(byButton.name)
		expect(Buffer.from(byKeyboard.bytes).equals(Buffer.from(byButton.bytes))).toBe(true)
		expect(await keyCanceled(page, 's')).toBe(true)
	})

	test('Save while a text is open keeps the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 300, 300)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		const saved = await saveFile(page, 'keyboard')
		expect(readTtufx(saved.bytes).document.shapes[0]?.text).toContain('Plan')
	})

	test('Save changes nothing in the session', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const before = { selection: await selectedIds(page), history: await readHistory(page) }
		await saveFile(page)
		expect(await selectedIds(page)).toEqual(before.selection)
		expect(await readHistory(page)).toEqual(before.history)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})
})

test.describe('Saving under another name', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('Save As from the keyboard gives the same file in the browser', async ({ page }) => {
		await page.clock.setFixedTime(new Date(NOW))
		await watchClipboard(page)
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const bySave = await saveFile(page, 'keyboard')
		const bySaveAs = await saveFile(page, 'saveAs')
		expect(bySaveAs.name).toBe(bySave.name)
		expect(Buffer.from(bySaveAs.bytes).equals(Buffer.from(bySave.bytes))).toBe(true)
		expect(await keyCanceled(page, 's')).toBe(true)
	})

	test('Save As from the button gives the same file in the browser', async ({ page }) => {
		await page.clock.setFixedTime(new Date(NOW))
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const bySave = await saveFile(page)
		const bySaveAs = await saveFile(page, 'saveAsButton')
		expect(bySaveAs.name).toBe(bySave.name)
		expect(Buffer.from(bySaveAs.bytes).equals(Buffer.from(bySave.bytes))).toBe(true)
	})

	test('Pressing Save and Save As from the keyboard each do their command', async ({ page }) => {
		await page.clock.setFixedTime(new Date(NOW))
		await watchClipboard(page)
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const bySave = await saveFile(page, 'keyboard')
		expect(bySave.name).toBe('untitled.ttufx')
		expect(readTtufx(bySave.bytes).document.shapes).toHaveLength(1)
		expect(await keyCanceled(page, 's')).toBe(true)
		const bySaveAs = await saveFile(page, 'saveAs')
		expect(bySaveAs.name).toBe('untitled.ttufx')
		expect(readTtufx(bySaveAs.bytes).document.shapes).toHaveLength(1)
		expect(await keyCanceled(page, 's')).toBe(true)
	})

	test('Save As from the button ends an open edit session', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 300, 300)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		const saved = await saveFile(page, 'saveAsButton')
		expect(readTtufx(saved.bytes).document.shapes[0]?.text).toContain('Plan')
	})
})

// The old product name, in two pieces so that no file holds it (tooling/scripts/old-name.test.ts).
const OLD_NAME = ['unFIX', 'board'].join(' ').toLowerCase()

test.describe('Content of the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [base('A', 100, 100)] })
	})

	test('The file is a ZIP with the expected entries', async ({ page }) => {
		const { names } = readTtufx((await saveFile(page)).bytes)
		expect(names).toEqual(['manifest.json', 'document.json', 'README.md'])
	})

	test('The manifest records the format and the writer', async ({ page }) => {
		const { manifest } = readTtufx((await saveFile(page)).bytes)
		expect(manifest.format).toBe('ttufx')
		expect(manifest.formatVersion).toBe(2)
		expect(String(manifest.appVersion).length).toBeGreaterThan(0)
		expect(manifest.createdAt).toBe(stamp(NOW))
		expect(manifest.modifiedAt).toBe(manifest.createdAt)
	})

	test('The creation time is kept by later saves', async ({ page }) => {
		const first = await saveFile(page)
		await fresh(page, LATER)
		const opened = await openFile(page, first.bytes, first.name)
		await expect(alert(opened)).toHaveCount(0)
		const { manifest } = readTtufx((await saveFile(opened)).bytes)
		expect(manifest.createdAt).toBe(stamp(NOW))
		expect(manifest.modifiedAt).toBe(stamp(LATER))
	})

	test('Author and title are carried through', async ({ page }) => {
		const given = manifestOf({ author: 'Ada', title: 'Plan' })
		const opened = await openFile(page, buildTtufx({ manifest: given }))
		const { manifest } = readTtufx((await saveFile(opened)).bytes)
		expect(manifest.author).toBe('Ada')
		expect(manifest.title).toBe('Plan')
	})

	test('Author and title are not invented', async ({ page }) => {
		const { manifest } = readTtufx((await saveFile(page)).bytes)
		expect(manifest).not.toHaveProperty('author')
		expect(manifest).not.toHaveProperty('title')
	})

	test('The README names the application', async ({ page }) => {
		const { readme } = readTtufx((await saveFile(page)).bytes)
		expect(readme.split('\n')[0]).toBe('# TimeToUnfix document')
		expect(readme.toLowerCase()).not.toContain(OLD_NAME)
	})

	test('The README is for people only', async ({ page }) => {
		const before = await readDocument(page)
		const saved = await saveFile(page)
		const read = readTtufx(saved.bytes)
		const edited = buildTtufx({
			manifest: read.manifest,
			document: read.document,
			readme: 'Not what the application wrote.',
		})
		const opened = await openFile(page, edited)
		await expect(alert(opened)).toHaveCount(0)
		// An opened document carries the marker of the free stack (spec `stacking-order`).
		expect(await readDocument(opened)).toEqual({ ...before, stack: 1 })
	})
})

test.describe('Saving is repeatable', () => {
	test('Two saves at the same time are identical', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		const a = await saveFile(page)
		const b = await saveFile(page)
		expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true)
	})
})

test.describe('Saving is repeatable (language)', () => {
	test('The language does not change the file', async ({ browser }) => {
		// The file records the language of the document, not the language of the window that wrote
		// it: the same document, with no language, saves to the same bytes from two interfaces.
		const files: Uint8Array[] = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await fresh(page)
			// Whatever the host, the window of a document that chose nothing speaks English.
			await expect(page.locator('html')).toHaveAttribute('lang', 'en')
			await seed(page, { shapes: [] })
			await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
			expect((await readDocument(page)).language).toBeUndefined()
			files.push((await saveFile(page)).bytes)
			await context.close()
		}
		expect(Buffer.from(files[0] as Uint8Array).equals(Buffer.from(files[1] as Uint8Array))).toBe(
			true,
		)
	})
})

test.describe('The language of the document travels in the file', () => {
	test('The chosen language is written in the file', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await chooseLanguage(page, 'fr')
		const document = readTtufx((await saveFile(page)).bytes).document
		expect(document.language).toBe('fr')
		// No shape carries a word of the interface.
		for (const shape of document.shapes) expect(shape.text).toBeUndefined()
	})

	test('A document that never chose a language writes no field', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const page = await context.newPage()
		await fresh(page)
		// The interface was in English, on a French host.
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		const document = readTtufx((await saveFile(page)).bytes).document
		expect(document).not.toHaveProperty('language')
		await context.close()
	})

	test('An older file opens with no language', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const page = await context.newPage()
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: { shapes: [] } }))
		await expect(alert(opened)).toHaveCount(0)
		expect((await readDocument(opened)).language).toBeUndefined()
		// It reads as English, even on a French host.
		await expect(opened.locator('html')).toHaveAttribute('lang', 'en')
		const document = readTtufx((await saveFile(opened)).bytes).document
		expect(document).not.toHaveProperty('language')
		await context.close()
	})

	test('A language the application does not know reads as absent', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const page = await context.newPage()
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: { shapes: [], language: 'de' } }))
		await expect(alert(opened)).toHaveCount(0)
		expect((await readDocument(opened)).language).toBeUndefined()
		await expect(opened.locator('html')).toHaveAttribute('lang', 'en')
		// The next save writes no field.
		const document = readTtufx((await saveFile(opened)).bytes).document
		expect(document).not.toHaveProperty('language')
		await context.close()
	})

	test('The language survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await chooseLanguage(page, 'fr')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes)
		expect((await readDocument(opened)).language).toBe('fr')
	})

	test('Saving the language is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await chooseLanguage(page, 'fr')
		const a = await saveFile(page)
		const b = await saveFile(page)
		expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true)
		expect(readTtufx(a.bytes).document.language).toBe('fr')
	})
})

test.describe('The export choices travel in the file', () => {
	/** Opens the dialog, sets the choices, confirms, and gives the page back. */
	async function exported(page: Page, choices: Partial<ExportChoices>) {
		await exportAs(page, choices)
	}

	test('The export choices survive a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exported(page, { format: 'png', scale: 4, background: false, grid: true })
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes)
		await openExport(opened)
		await expect(formatOption(opened, 'png')).toBeChecked()
		await expect(scaleOption(opened, 4)).toBeChecked()
		await expect(backgroundToggle(opened)).toHaveAttribute('aria-checked', 'false')
		await expect(gridToggleOfExport(opened)).toHaveAttribute('aria-checked', 'true')
	})

	test('The choices are written with their four members', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exported(page, { format: 'svg', background: false })
		const document = readTtufx((await saveFile(page)).bytes).document
		expect(document.export).toEqual({ format: 'svg', scale: 2, background: false, grid: false })
		for (const shape of document.shapes) expect(shape).not.toHaveProperty('export')
	})

	test('A document without a choice writes no field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exported(page, {})
		const saved = await saveFile(page)
		const content = readTtufx(saved.bytes)
		expect(content.document).not.toHaveProperty('export')
		expect(content.manifest.formatVersion).toBe(2)
	})

	test('An older file opens with the defaults', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [bar('A', undefined, 100, 200, 300, 44)] } }),
		)
		await openExport(opened)
		await expect(formatOption(opened, 'svg')).toBeChecked()
		await expect(backgroundToggle(opened)).toHaveAttribute('aria-checked', 'true')
		await pressEscape(opened)
		expect(readTtufx((await saveFile(opened)).bytes).document).not.toHaveProperty('export')
	})

	test('A value the application does not know reads as no choice', async ({ page }) => {
		await fresh(page)
		const document = {
			shapes: [bar('A', undefined, 100, 200, 300, 44)],
			export: { format: 'pdf', scale: 3, background: true, grid: false },
		}
		const opened = await openFile(page, buildTtufx({ document: document as unknown as Document }))
		await expect(alert(opened)).toHaveCount(0)
		await openExport(opened)
		await expect(formatOption(opened, 'svg')).toBeChecked()
		await expect(backgroundToggle(opened)).toHaveAttribute('aria-checked', 'true')
		await pressEscape(opened)
		expect(readTtufx((await saveFile(opened)).bytes).document).not.toHaveProperty('export')
	})

	test('A field that is not an object reads as no choice', async ({ page }) => {
		await fresh(page)
		const document = { shapes: [bar('A', undefined, 100, 200, 300, 44)], export: 5 }
		const opened = await openFile(page, buildTtufx({ document: document as unknown as Document }))
		await expect(alert(opened)).toHaveCount(0)
		expect(readTtufx((await saveFile(opened)).bytes).document).not.toHaveProperty('export')
	})

	test('Saving the export choices is repeatable', async ({ page }) => {
		await fresh(page)
		await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'))
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		await exported(page, { format: 'png', scale: 1 })
		const a = await saveFile(page)
		const b = await saveFile(page)
		expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true)
		expect(readTtufx(a.bytes).document.export?.format).toBe('png')
	})
})

// ------------------------------------ the old Turf kind of the files written before (palette-reorg)

/** A file written before this change: one shape of the old `turf` kind, with the fence. */
function oldTurfDocument() {
	return { shapes: [{ id: 'T', kind: 'turf', x: 300, y: 200, w: 393, h: 112, text: 'Field' }] }
}

test.describe('The old Turf kind still opens', () => {
	test('A file with the old Turf kind opens', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: oldTurfDocument() }))
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShapes(opened)).map((s) => s.kind)).toEqual(['turf'])
		// Drawn as the grey band with the fence of its definition.
		await expect(part(opened, 'T', 'body')).toHaveAttribute('fill', '#d9d9d9')
		await expect(part(opened, 'T', 'icon')).toHaveAttribute('data-icon', 'turf')
	})

	test('The old Turf kind is not an unknown kind', async ({ page }) => {
		await fresh(page)
		// Opening it does not leave a window unopened: the file is accepted, the shape is there.
		const opened = await openFile(page, buildTtufx({ document: oldTurfDocument() }))
		expect((await readDocument(opened)).shapes.map((s) => s.kind)).toEqual(['turf'])
		await expect(opened.getByTestId('shape-T')).toHaveCount(1)
	})

	test('Opening the old Turf converts nothing', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: oldTurfDocument() }))
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		await undo(opened)
		expect((await readShapes(opened)).map((s) => s.kind)).toEqual(['turf'])
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
	})

	test('The old Turf kind is kept on save', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: oldTurfDocument() }))
		const saved = await saveFile(opened)
		const shapes = readTtufx(saved.bytes).document.shapes as { kind: string }[]
		expect(shapes.map((s) => s.kind)).toEqual(['turf'])
		await undo(opened)
		expect((await readShapes(opened)).map((s) => s.kind)).toEqual(['turf'])
	})

	test('A converted Turf is written with its type', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: oldTurfDocument() }))
		await click(opened, { x: 400, y: 212 })
		expect(await selectedIds(opened)).toEqual(['T'])
		await opened.getByTestId('turf-kind-turfHouse').click()
		expect((await readShape(opened, 'T')).kind).toBe('turfHouse')
		const saved = await saveFile(opened)
		const shapes = readTtufx(saved.bytes).document.shapes as { kind: string }[]
		expect(shapes.map((s) => s.kind)).toEqual(['turfHouse'])
		const again = await openFile(opened, saved.bytes, saved.name)
		expect((await readShape(again, 'T')).kind).toBe('turfHouse')
	})

	test('Saving the old Turf is repeatable', async ({ page }) => {
		await fresh(page, NOW)
		const opened = await openFile(page, buildTtufx({ document: oldTurfDocument() }))
		await at(opened, NOW)
		const first = await saveFile(opened)
		const second = await saveFile(opened)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
		for (const file of [first, second]) {
			const shapes = readTtufx(file.bytes).document.shapes as { kind: string }[]
			expect(shapes.map((s) => s.kind)).toEqual(['turf'])
		}
	})
})

test.describe('Opening a document in a new window', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
	})

	test('Open restores the saved document', async ({ page }) => {
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 350 })
		await createShape(page, 'crewBar', { x: 400, y: 350 })
		await createShape(page, 'turfTeamOfTeams', { x: 900, y: 600 })
		const saved = await readDocument(page)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		// An opened document carries the marker of the free stack (spec `stacking-order`).
		expect(await readDocument(opened)).toEqual({ ...saved, stack: 1 })
	})

	test('A copied nested tree survives a save and an open', async ({ page }) => {
		// The tree sits at the top left corner of the Turf: the duplicate is 24 down and right, so
		// the centres of the originals stay outside it and the parents of an opened document are
		// recomputed back to the same ones (nested-containment).
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 300, 100),
				{ id: 'C', kind: 'crewBar', parent: 'T', x: 100, y: 100, w: 40, h: 40 },
				{ id: 'V', kind: 'avatar', parent: 'C', x: 100, y: 100, w: 20, h: 20 },
			],
		})
		// A point of the Turf, away from the bar it holds.
		await click(page, { x: 350, y: 150 })
		expect(await selectedIds(page)).toEqual(['T'])
		await duplicateShortcut(page)
		const saved = await readDocument(page)
		expect(saved.shapes).toHaveLength(6)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const reopened = await readDocument(opened)
		// Both trees come back with their ids, sizes, positions and parents: each bar under its
		// own Turf, each avatar under its own bar.
		expect(reopened.shapes).toEqual(saved.shapes)
		const turfs = reopened.shapes.filter((s) => s.kind === 'turf')
		expect(turfs).toHaveLength(2)
		for (const t of turfs) {
			const bar = reopened.shapes.find((s) => s.parent === t.id && s.kind === 'crewBar')
			expect(bar).toBeDefined()
			const avatar = reopened.shapes.find((s) => s.parent === bar?.id && s.kind === 'avatar')
			expect(avatar).toBeDefined()
		}
	})

	test('Fractional positions are exact', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await setCamera(page, { x: 3.7, y: 1.3, zoom: 1.37 })
		await drag(page, { x: 100, y: 200 }, { x: 163.3, y: 187.9 })
		const saved = await readDocument(page)
		expect(saved.shapes[0]?.x).not.toBe(Math.round(saved.shapes[0]?.x ?? 0))
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const reopened = await readDocument(opened)
		for (const [a, b] of [
			[saved.shapes[0]?.x, reopened.shapes[0]?.x],
			[saved.shapes[0]?.y, reopened.shapes[0]?.y],
			[saved.shapes[0]?.w, reopened.shapes[0]?.w],
			[saved.shapes[0]?.h, reopened.shapes[0]?.h],
		]) {
			expect(Object.is(a, b)).toBe(true)
		}
	})

	test('The setting travels with the file', async ({ page }) => {
		await pressBehaviorSwitch(page, 'non-overlap-switch')
		await expect(page.getByTestId('non-overlap-switch')).toHaveAttribute('aria-checked', 'false')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(opened.getByTestId('non-overlap-switch')).toHaveAttribute('aria-checked', 'false')
	})

	test('The guides setting survives a save and an open', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 60, 40)],
		})
		await pressBehaviorSwitch(page, 'guides-toggle')
		await expect(page.getByTestId('guides-toggle')).toHaveAttribute('aria-checked', 'false')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(opened.getByTestId('guides-toggle')).toHaveAttribute('aria-checked', 'false')
		expect((await readDocument(opened)).settings?.guides).toBe(false)
		// A shape dragged to an alignment there neither snaps nor draws a guide.
		await press(opened, { x: 150, y: 120 })
		await moveTo(opened, { x: 554, y: 120 })
		expect((await readShape(opened, 'A')).x).toBe(504)
		expect((await readGuides(opened)).lines).toEqual([])
		await release(opened)
	})

	test('A file without the guides setting opens with the guides on', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 60, 40)],
					settings: { nonOverlap: true },
				},
			}),
		)
		await expect(opened.getByTestId('guides-toggle')).toHaveAttribute('aria-checked', 'true')
		await press(opened, { x: 150, y: 120 })
		await moveTo(opened, { x: 554, y: 120 })
		expect((await readShape(opened, 'A')).x).toBe(500)
		expect((await readGuides(opened)).lines).toHaveLength(1)
		await release(opened)
	})

	test('Open starts a fresh session in the new window', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await createShape(page, 'crewBar', { x: 800, y: 600 })
		await wheel(page, { x: 400, y: 300 }, { x: 50, y: 80 })
		await page.getByTestId('palette-turfTeamOfTeams').click()
		expect((await readHistory(page)).undo).toBeGreaterThan(0)
		await click(page, { x: 100, y: 200 })
		await page.getByTestId('palette-turfTeamOfTeams').click()
		const opened = await openFile(page, buildTtufx({ document: { shapes: [base('Z', 10, 10)] } }))
		await expect(alert(opened)).toHaveCount(0)
		expect(await selectedIds(opened)).toEqual([])
		expect(await opened.getByTestId('palette').locator('[aria-pressed="true"]').count()).toBe(0)
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		expect(await readCamera(opened)).toEqual({ x: 0, y: 0, zoom: 1 })
	})

	test('Open leaves the current window as it is', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await drag(page, { x: 100, y: 200 }, { x: 160, y: 200 })
		await wheel(page, { x: 400, y: 300 }, { x: 50, y: 80 })
		const before = {
			document: await readDocument(page),
			selection: await selectedIds(page),
			camera: await readCamera(page),
			history: await readHistory(page),
		}
		expect(before.selection).toEqual(['A'])
		await openFile(page, buildTtufx({ document: { shapes: [base('Z', 10, 10)] } }))
		expect(await readDocument(page)).toEqual(before.document)
		expect(await selectedIds(page)).toEqual(before.selection)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await readHistory(page)).toEqual(before.history)
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('Ids continue after opening', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const deleted = (await readShapes(page))[0]?.id
		await page.keyboard.press('Delete')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await createShape(opened, 'crewBar', { x: 500, y: 400 })
		const next = (await readShapes(opened))[0]?.id
		expect(next).toBeDefined()
		expect(next).not.toBe(deleted)
	})

	test('Open does not replace the current document', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const opened = await openFile(page, buildTtufx({ document: { shapes: [base('Z', 10, 10)] } }))
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShapes(opened)).map((s) => s.id)).toEqual(['Z'])
		await expect(opened.locator('[data-shape-id]')).toHaveCount(1)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['crewBar'])
		await expect(page.locator('[data-shape-id]')).toHaveCount(1)
	})

	test('Open asks for no confirmation', async ({ page }) => {
		const dialogs: string[] = []
		page.on('dialog', (d) => {
			dialogs.push(d.message())
			void d.dismiss()
		})
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const opened = await openFile(page, buildTtufx({ document: { shapes: [base('Z', 10, 10)] } }))
		expect((await readShapes(opened)).map((s) => s.id)).toEqual(['Z'])
		expect(dialogs).toEqual([])
	})

	test('Open from the keyboard', async ({ page }) => {
		await watchClipboard(page)
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [base('Z', 10, 10)] } }),
			'plan.ttufx',
			'keyboard',
		)
		expect((await readShapes(opened)).map((s) => s.id)).toEqual(['Z'])
		expect(await keyCanceled(page, 'o')).toBe(true)
	})

	test('Canceling the chooser opens nothing', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const before = await readDocument(page)
		await openFileCanceled(page, 'keyboard')
		expect(await readDocument(page)).toEqual(before)
		expect(page.context().pages()).toHaveLength(1)
	})

	test('The new window remembers the name of the file', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(), 'plan.ttufx')
		expect((await saveFile(opened)).name).toBe('plan.ttufx')
		// The window where the file was asked for has its own name.
		expect((await saveFile(page)).name).toBe('untitled.ttufx')
	})

	test('A blocked window offers a link', async ({ page }) => {
		await page.evaluate(() => {
			const w = window as unknown as { __open: typeof window.open }
			w.__open = window.open
			window.open = () => null
		})
		await openFileUnanswered(page, buildTtufx({ document: { shapes: [base('Z', 10, 10)] } }))
		await expect(alert(page)).toContainText('blocked')
		const link = page.getByTestId('file-alert-link')
		await expect(link).toBeVisible()
		await page.evaluate(() => {
			window.open = (window as unknown as { __open: typeof window.open }).__open
		})
		const popup = page.waitForEvent('popup')
		await link.click()
		const opened = await popup
		await opened.waitForFunction(() => window.__e2e?.ready === true)
		expect((await readShapes(opened)).map((s) => s.id)).toEqual(['Z'])
		await expect(alert(page)).toHaveCount(0)
	})
})

test.describe('Files that are refused', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [base('A', 100, 100)] })
	})

	const unchanged = async (page: Page) => {
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A'])
		expect(page.context().pages()).toHaveLength(1)
	}

	test('A file from a newer format is refused', async ({ page }) => {
		await openFileRefused(page, buildTtufx({ manifest: manifestOf({ formatVersion: 3 }) }))
		await expect(alert(page)).toContainText('newer version')
		await unchanged(page)
	})

	test('A file that is not an archive is refused', async ({ page }) => {
		await openFileRefused(page, new TextEncoder().encode('this is not a zip archive'))
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A file without a document is refused', async ({ page }) => {
		await openFileRefused(page, buildTtufx({ omit: ['document.json'] }))
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A file with an unknown kind is refused', async ({ page }) => {
		const hexagon = { id: 'h', kind: 'hexagon', x: 0, y: 0, w: 10, h: 10 }
		await openFileRefused(page, buildTtufx({ document: { shapes: [hexagon] } }))
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A file with a missing asset is refused', async ({ page }) => {
		const declared = { id: sha256(PNG), mime: 'image/png', size: PNG.length }
		await openFileRefused(page, buildTtufx({ document: { shapes: [], assets: [declared] } }))
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A refused file leaves the session untouched', async ({ page }) => {
		await click(page, { x: 100, y: 200 })
		await createShape(page, 'turfTeamOfTeams', { x: 900, y: 600 })
		await click(page, { x: 900, y: 600 })
		const selection = await selectedIds(page)
		expect(selection).toHaveLength(1)
		const history = await readHistory(page)
		await openFileRefused(page, buildTtufx({ omit: ['manifest.json'] }))
		await expect(alert(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual(selection)
		expect(await readHistory(page)).toEqual(history)
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A'])
	})

	test('The alert goes away', async ({ page }) => {
		await openFileRefused(page, buildTtufx({ omit: ['document.json'] }))
		await expect(alert(page)).toBeVisible()
		await openFile(page, buildTtufx({ document: { shapes: [base('Z', 10, 10)] } }))
		await expect(alert(page)).toHaveCount(0)
	})
})

test.describe('Assets travel inside the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
	})

	// An asset is written when a shape names it (change `image-import`, design D7): each scenario
	// gives the asset an image, with the same intention as before. The shape is seeded first, since
	// seeding replaces the assets of the session.
	const imageOf = (asset: string, id = 'I'): Document['shapes'][number] => ({
		id,
		kind: 'image',
		asset,
		x: 100,
		y: 100,
		w: 50,
		h: 50,
	})

	test('An asset survives a save and an open', async ({ page }) => {
		await seed(page, { shapes: [imageOf(sha256(PNG))] })
		const id = await seedAsset(page, 'image/png', PNG)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		expect(await readAssets(opened)).toEqual([{ id, mime: 'image/png', bytes: PNG }])
		expect((await readDocument(opened)).assets).toEqual([
			{ id, mime: 'image/png', size: PNG.length },
		])
	})

	test('Identical content is stored once', async ({ page }) => {
		await seed(page, { shapes: [imageOf(sha256(PNG)), imageOf(sha256(PNG), 'J')] })
		await seedAsset(page, 'image/png', PNG)
		await seedAsset(page, 'image/png', PNG)
		const read = readTtufx((await saveFile(page)).bytes)
		expect(Object.keys(read.assets)).toHaveLength(1)
		expect(read.document.assets).toHaveLength(1)
	})

	test('A saved file with assets lists them in the archive', async ({ page }) => {
		await seed(page, { shapes: [imageOf(sha256(PNG))] })
		const id = await seedAsset(page, 'image/png', PNG)
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.names).toContain(`assets/${id}.png`)
		expect(read.assets[`${id}.png`]).toEqual(PNG)
	})
})

test.describe('The text of a shape travels in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
	})

	/** Opens the post-it P for editing, with the caret at the end of its text. */
	async function openP(page: Page): Promise<void> {
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
	}

	test('A text survives a save and an open', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 300, 300)] })
		await openP(page)
		const accel = (await isMac(page)) ? 'Meta' : 'Control'
		await page.keyboard.type('# Titre')
		await page.keyboard.press('Enter')
		await page.keyboard.type('- Point')
		await page.keyboard.press('Enter')
		await page.keyboard.press('Enter')
		await page.keyboard.type('mot ')
		await page.keyboard.insertText('🙂')
		await page.keyboard.press(`${accel}+Shift+e`)
		await page.keyboard.press('Enter')
		await page.keyboard.type('site')
		for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
		await expect
			.poll(() => page.evaluate(() => window.__e2e?.readEditorSelection()?.text))
			.toBe('site')
		await page.getByTestId('toolbar-link').click()
		await page.getByTestId('toolbar-link-input').fill('https://exemple.org')
		await page.keyboard.press('Enter')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		const written = (await readShape(page, 'P')).text ?? ''
		expect(written).toContain('# Titre\n- Point\n')
		expect(written).toContain('::center:: mot 🙂\n::center:: [site](https://exemple.org)')

		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		expect((await readShape(opened, 'P')).text).toBe(written)
		const drawn = opened.getByTestId('text-P')
		await expect(drawn.locator('h1')).toHaveText('Titre')
		await expect(drawn.locator('li')).toHaveText('Point')
		await expect(drawn.locator('a')).toHaveAttribute('href', 'https://exemple.org')
		await expect(drawn).toContainText('🙂')
	})

	test('The size of a grown post-it survives', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await openP(page)
		await page.keyboard.insertText(words(200))
		await page.keyboard.press('Escape')
		const grown = await readShape(page, 'P')
		expect(grown.h).toBeGreaterThan(200)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const reopened = await readShape(opened, 'P')
		expect(reopened.h).toBe(grown.h)
		expect(reopened.text).toBe(grown.text)
		const box = await screenBox(opened, 'P')
		const text = await textBox(opened, 'P')
		expect(text).not.toBeNull()
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('A document without text still opens', async ({ page }) => {
		const shapes = [
			{ id: 'base-0', kind: 'base', x: 10, y: 20, w: 200, h: 200 },
			{ id: 'crewBar-1', kind: 'crewBar', parent: 'base-0', x: 20, y: 30, w: 100, h: 20 },
		]
		const bytes = buildTtufx({ document: { shapes, nextId: 2 } as never })
		const window = await openFile(page, bytes)
		await expect(alert(window)).toHaveCount(0)
		const opened = await readShapes(window)
		expect(opened).toHaveLength(2)
		for (const shape of opened) expect(shape).not.toHaveProperty('text')
		expect(opened.map((s) => [s.id, s.x, s.y])).toEqual([
			['base-0', 10, 20],
			['crewBar-1', 20, 30],
		])
	})

	test('A shape with no text has no text field', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		const saved = readTtufx((await saveFile(page)).bytes)
		const shape = saved.document.shapes[0]
		expect(shape).toMatchObject({ id: 'P', x: 100, y: 100, w: 200, h: 200 })
		expect(shape).not.toHaveProperty('text')
	})

	test('The font size is not in the file', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'un **mot**')] })
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.document.shapes[0]).toHaveProperty('text', 'un **mot**')
		expect(JSON.stringify(read.document)).not.toMatch(/font/i)
		// The field that carries the angle replaced the old radian one (`rotation`, design D10); a
		// shape with no angle writes no such field at all, so the list is the same whitelist.
		const allowed = ['id', 'kind', 'parent', 'x', 'y', 'w', 'h', 'angle', 'text']
		for (const key of Object.keys(read.document.shapes[0] ?? {})) expect(allowed).toContain(key)
		expect(read.readme).not.toContain('un **mot**')
	})

	test('Saving a text is repeatable', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 100, 100, 200, 200, '# Titre\n- **gras** 🙂'),
				postIt('Q', 400, 100, 200, 250, '::center:: [lien](https://unfix.com)'),
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

test.describe('The angle of a shape travels in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('An angle survives a save and an open', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 30)
		const centre = await turnedCenterOf(page, 'P')
		const file = await saveFile(page)
		const saved = readTtufx(file.bytes)
		expect(saved.document.shapes[0]?.angle ?? 0).toBeCloseTo(30, 2)
		const opened = await openFile(page, file.bytes, 'turned.ttufx')
		const shape = await readShape(opened, 'P')
		expect(shape.angle ?? 0).toBeCloseTo(30, 2)
		// Drawn turned by the same angle, with its centre where it was.
		const transform = (await opened.getByTestId('shape-P').getAttribute('transform')) ?? ''
		const drawn = Number(/rotate\((-?[\d.]+)\)/.exec(transform)?.[1] ?? 0)
		expect(drawn).toBeCloseTo(30, 1)
		const after = await turnedCenterOf(opened, 'P')
		expect(after.x).toBeCloseTo(centre.x, 2)
		expect(after.y).toBeCloseTo(centre.y, 2)
	})

	test('A shape with no angle writes no field', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100), freeText('T', 400, 100, { text: 'Plan' })],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		const document = readTtufx(first.bytes).document
		expect(document.shapes).toHaveLength(2)
		for (const shape of document.shapes) expect(shape).not.toHaveProperty('angle')
		expect(JSON.stringify(document)).not.toContain('angle')
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('A file of the previous version opens upright', async ({ page }) => {
		// A file written before this change: every shape holds the old `rotation` of 0 and no
		// `angle`. It opens upright, and its first save drops the old key.
		const legacy = {
			shapes: [
				{ id: 'P', kind: 'postIt', x: 300, y: 300, w: 200, h: 200, text: 'Plan', rotation: 0 },
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 100,
					y: 100,
					w: 452,
					h: 44,
					rotation: 0,
				},
			],
			settings: { nonOverlap: true },
		}
		const legacyDocument: Document = legacy as unknown as Document
		const bytes = buildTtufx({ document: legacyDocument })
		const opened = await openFile(page, bytes, 'legacy.ttufx')
		for (const shape of await readShapes(opened)) expect(shape).not.toHaveProperty('angle')
		const transform = (await opened.getByTestId('shape-P').getAttribute('transform')) ?? ''
		expect(transform).toContain('rotate(0)')
		await expect(opened.getByRole('alert')).toHaveCount(0)
		const first = readTtufx((await saveFile(opened)).bytes)
		expect(JSON.stringify(first.document)).not.toContain('rotation')
		expect(JSON.stringify(first.document)).not.toContain('angle')
		const again = await saveFile(opened)
		expect(Buffer.from(again.bytes).equals(Buffer.from((await saveFile(opened)).bytes))).toBe(true)
	})
})

/** Base A at (100, 100, 200, 200) with a Platform Crew as its member. */
const WITH_A_MEMBER = {
	shapes: [
		base('A', 100, 100),
		{ id: 'L', kind: 'crewPlatform', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
	],
}

const scaleSwitch = (page: Page) => page.getByTestId('scale-members-switch')
const shadowsSwitch = (page: Page) => page.getByTestId('shadows-switch')

test.describe('The document settings are written in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('The member scaling setting survives a save and an open', async ({ page }) => {
		await seed(page, WITH_A_MEMBER)
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect((await readShape(page, 'L')).x).toBe(150)
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.settings?.scaleMembers).toBe(false)
		const opened = await openFile(page, saved.bytes, saved.name)
		await expect(alert(opened)).toHaveCount(0)
		await expect(scaleSwitch(opened)).toHaveAttribute('aria-checked', 'false')
		// The rule is off there too: resizing the Base leaves its member still.
		await click(opened, { x: 100, y: 200 })
		expect(await selectedIds(opened)).toEqual(['A'])
		await drag(opened, { x: 400, y: 350 }, { x: 500, y: 400 })
		expect(await readShape(opened, 'A')).toMatchObject({ x: 100, y: 100, w: 400, h: 300 })
		expect(await readShape(opened, 'L')).toMatchObject({ x: 150, y: 150, w: 100, h: 40 })
	})

	test('A file without the setting opens with it on', async ({ page }) => {
		// A document written before the setting existed: its `settings` has no `scaleMembers`.
		const document = JSON.stringify({
			shapes: [
				{ id: 'A', kind: 'base', x: 100, y: 100, w: 200, h: 200 },
				{ id: 'L', kind: 'crewPlatform', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
			],
			settings: { nonOverlap: true, memberNonOverlap: true },
		})
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		await expect(scaleSwitch(opened)).toHaveAttribute('aria-checked', 'true')
		await click(opened, { x: 100, y: 200 })
		expect(await selectedIds(opened)).toEqual(['A'])
		await drag(opened, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect((await readShape(opened, 'L')).w).toBeGreaterThan(100)
	})

	test('The shadows setting survives a save and an open', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 200, h: 44 }],
		})
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(page.getByTestId('shape-C').locator('[data-part="surface"]')).toHaveAttribute(
			'filter',
			'url(#shape-shadow)',
		)
		await pressBehaviorSwitch(page, 'shadows-switch')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'false')
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.settings?.shadows).toBe(false)
		const opened = await openFile(page, saved.bytes, saved.name)
		await expect(alert(opened)).toHaveCount(0)
		await expect(shadowsSwitch(opened)).toHaveAttribute('aria-checked', 'false')
		await expect(
			opened.getByTestId('shape-C').locator('[data-part="surface"]'),
		).not.toHaveAttribute('filter', /./)
	})

	test('A file without the shadows setting opens with shadows on', async ({ page }) => {
		// A document written before the setting existed: its `settings` has no `shadows`.
		const document = JSON.stringify({
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 200, h: 44 }],
			settings: { nonOverlap: true, memberNonOverlap: true, scaleMembers: true },
		})
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		await expect(shadowsSwitch(opened)).toHaveAttribute('aria-checked', 'true')
		expect((await readDocument(opened)).settings?.shadows).toBe(true)
		await expect(opened.getByTestId('shape-C').locator('[data-part="surface"]')).toHaveAttribute(
			'filter',
			'url(#shape-shadow)',
		)
	})

	test('The three settings travel together', async ({ page }) => {
		await pressBehaviorSwitch(page, 'non-overlap-switch')
		await pressBehaviorSwitch(page, 'member-resize-switch')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'true')
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		await expect(alert(opened)).toHaveCount(0)
		await expect(opened.getByTestId('non-overlap-switch')).toHaveAttribute('aria-checked', 'false')
		await expect(opened.getByTestId('member-resize-switch')).toHaveAttribute(
			'aria-checked',
			'false',
		)
		await expect(scaleSwitch(opened)).toHaveAttribute('aria-checked', 'true')
	})

	test('The grid and snap settings survive a save and an open', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await pressBehaviorSwitch(page, 'grid-toggle')
		await pressBehaviorSwitch(page, 'snap-toggle')
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.settings).toMatchObject({ grid: true, snap: true })
		const opened = await openFile(page, saved.bytes, saved.name)
		await expect(alert(opened)).toHaveCount(0)
		await expect(opened.getByTestId('grid-toggle')).toHaveAttribute('aria-checked', 'true')
		await expect(opened.getByTestId('snap-toggle')).toHaveAttribute('aria-checked', 'true')
		expect((await readGrid(opened)).display).not.toBe('none')
		await drag(opened, { x: 150, y: 120 }, { x: 163, y: 127 })
		expect(await readShape(opened, 'f')).toMatchObject({ x: 120, y: 100 })
	})

	test('A file without the grid and snap settings opens with them off', async ({ page }) => {
		// A document written before the two settings existed.
		const document = JSON.stringify({
			shapes: [{ id: 'f', kind: 'crewBar', x: 100, y: 100, w: 100, h: 40 }],
			settings: { nonOverlap: true, memberNonOverlap: true, scaleMembers: true, shadows: true },
		})
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		await expect(opened.getByTestId('grid-toggle')).toHaveAttribute('aria-checked', 'false')
		await expect(opened.getByTestId('snap-toggle')).toHaveAttribute('aria-checked', 'false')
		expect((await readGrid(opened)).display).toBe('none')
		await drag(opened, { x: 150, y: 120 }, { x: 163, y: 127 })
		expect(await readShape(opened, 'f')).toMatchObject({ x: 113, y: 107 })
	})
})

test.describe('The fill of a Base travels in the file', () => {
	/** Selects Base A on its outline, away from its handles. */
	async function selectBase(page: Page): Promise<void> {
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
	}

	test('A fill survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [base('A', 100, 100)] })
		await selectBase(page)
		await chooseFill(page, 'd4d4d4')
		const file = await saveFile(page)
		expect(readTtufx(file.bytes).document.shapes[0]).toMatchObject({
			id: 'A',
			fill: '#d4d4d4',
		})
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'A')).fill).toBe('#d4d4d4')
		await expect(part(opened, 'A', 'fill')).toHaveAttribute('fill', '#d4d4d4')
	})

	test('A white fill survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [base('A', 100, 100)] })
		await selectBase(page)
		await chooseFill(page, 'ffffff')
		const file = await saveFile(page)
		expect(readTtufx(file.bytes).document.shapes[0]).toMatchObject({
			id: 'A',
			fill: '#ffffff',
		})
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'A')).fill).toBe('#ffffff')
		await expect(part(opened, 'A', 'fill')).toHaveAttribute('fill', '#ffffff')
		// Select the Base in the fresh window: its toolbar shows the fill it holds.
		await click(opened, { x: 200, y: 200 })
		await openFillPalette(opened)
		await expect(opened.getByTestId('base-fill-ffffff')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A Base with no fill writes no fill field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [base('A', 100, 100)] })
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.shapes[0]).toMatchObject({ id: 'A' })
		expect(saved.document.shapes[0]).not.toHaveProperty('fill')
	})

	test('No fill removes the fill field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#d4d4d4' })] })
		await selectBase(page)
		await chooseFill(page, 'none')
		expect(readTtufx((await saveFile(page)).bytes).document.shapes[0]).not.toHaveProperty('fill')
	})

	test('A document with no fill is written as before', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{ id: 'C', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
				postIt('P', 500, 100),
			],
		})
		const a = await saveFile(page)
		const b = await saveFile(page)
		const document = readTtufx(a.bytes).document
		expect(document.shapes).toHaveLength(3)
		for (const shape of document.shapes) expect(shape).not.toHaveProperty('fill')
		expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true)
	})

	test('A color read from a file is kept and drawn', async ({ page }) => {
		await fresh(page)
		const bytes = buildTtufx({
			document: {
				shapes: [{ id: 'A', kind: 'base', x: 100, y: 100, w: 200, h: 200, fill: '#123456' }],
			},
		})
		const opened = await openFile(page, bytes)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'A')).fill).toBe('#123456')
		await expect(part(opened, 'A', 'fill')).toHaveAttribute('fill', '#123456')
		const saved = await saveFile(opened)
		expect(readTtufx(saved.bytes).document.shapes[0]).toMatchObject({ fill: '#123456' })
	})
})

test.describe('The kind and the layout mode of a free text travel in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
	})

	/** Selects the free text T and enters its fit mode with the bottom handle, 100 down. */
	async function fitT(page: Page): Promise<void> {
		const s = await readShape(page, 'T')
		await click(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
		expect(await selectedIds(page)).toEqual(['T'])
		await drag(page, { x: s.x + s.w / 2, y: s.y + s.h }, { x: s.x + s.w / 2, y: s.y + s.h + 100 })
	}

	test('A fitted free text opens in the fit mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await fitT(page)
		const fitted = await readShape(page, 'T')
		const size = await fontSizeOf(page, 'T')
		expect(fitted.textFit).toBe(true)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const reopened = await readShape(opened, 'T')
		expect(reopened.textFit).toBe(true)
		expect(reopened.text).toBe('mot')
		expect(reopened.w).toBe(fitted.w)
		expect(reopened.h).toBe(fitted.h)
		expect(await fontSizeOf(opened, 'T')).toBe(size)
	})

	test('An auto free text writes no fit field', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await click(page, { x: 200, y: 110 })
		await page.keyboard.press('Enter')
		await page.keyboard.insertText(words(30))
		await page.keyboard.press('Escape')
		const typed = await readShape(page, 'T')
		expect(typed.textFit).toBeUndefined()
		expect(typed.h).toBeGreaterThan(20.8)
		const read = readTtufx((await saveFile(page)).bytes)
		const shape = read.document.shapes[0]
		expect(shape).toMatchObject({ kind: 'text', text: typed.text })
		expect(shape).not.toHaveProperty('textFit')
		expect(Number(shape?.h)).toBeCloseTo(typed.h, 5)
	})

	test('A file with no fit field opens in the auto mode', async ({ page }) => {
		const shapes = [{ id: 'T', kind: 'text', x: 100, y: 100, w: 200, h: 20.8 }]
		const bytes = buildTtufx({ document: { shapes, nextId: 1 } as never })
		const opened = await openFile(page, bytes)
		expect(await alert(opened)).toHaveCount(0)
		await click(opened, { x: 200, y: 110 })
		await opened.keyboard.press('Enter')
		await expect(opened.getByTestId('text-editor-input')).toBeVisible()
		await opened.keyboard.insertText(words(30))
		await opened.keyboard.press('Escape')
		const wrapped = await readShape(opened, 'T')
		expect(wrapped.textFit).toBeUndefined()
		expect(wrapped.h).toBeGreaterThan(20.8)
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect(saved.document.shapes[0]).not.toHaveProperty('textFit')
	})

	test('The mode of two free texts travels apart', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 100, 100, { text: 'mot' }), freeText('U', 100, 400, { text: 'Plan' })],
		})
		await fitT(page)
		const fitted = await readShape(page, 'T')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const first = await readShape(opened, 'T')
		const second = await readShape(opened, 'U')
		expect(first.textFit).toBe(true)
		expect(first.h).toBe(fitted.h)
		expect(second.textFit).toBeUndefined()
		expect(second.h).toBeCloseTo(20.8, 1)
	})

	test('The height of a wrapped free text survives a save and an open', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await click(page, { x: 200, y: 110 })
		await page.keyboard.press('Enter')
		await page.keyboard.insertText(words(30))
		await page.keyboard.press('Escape')
		const wrapped = await readShape(page, 'T')
		expect(wrapped.h).toBeGreaterThan(20.8)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const reopened = await readShape(opened, 'T')
		expect(reopened.h).toBe(wrapped.h)
		expect(reopened.text).toBe(wrapped.text)
		const box = await screenBox(opened, 'T')
		const text = await textBox(opened, 'T')
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('Saving a fitted free text is repeatable', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await fitT(page)
		expect((await readShape(page, 'T')).textFit).toBe(true)
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

test.describe('The groups of the document travel in the file', () => {
	/** The same shape, in a group. */
	function inGroup<T extends { id: string }>(shape: T, id: string): T {
		return { ...shape, group: id }
	}

	/** The group `g` holds the two bars `a` and `b`. */
	const GROUPED = {
		shapes: [
			inGroup(bar('a', undefined, 300, 200, 120, 40), 'g'),
			inGroup(bar('b', undefined, 300, 300, 120, 40), 'g'),
		],
		groups: [{ id: 'g' }],
	}

	/** The outer group `o` holds the inner group `i` (`a`, `b`) and the Turf `t`. */
	const NESTED = {
		shapes: [
			inGroup(bar('a', undefined, 300, 200, 120, 40), 'i'),
			inGroup(bar('b', undefined, 300, 300, 120, 40), 'i'),
			inGroup({ id: 't', kind: 'turf', x: 300, y: 400, w: 300, h: 60 }, 'o'),
		],
		groups: [{ id: 'o' }, { id: 'i', parent: 'o' }],
	}

	test('A group survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, GROUPED)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		const doc = await readDocument(opened)
		expect(doc.groups).toEqual([{ id: 'g' }])
		expect((await readShapes(opened)).every((s) => s.group === 'g')).toBe(true)
		// A click on one of the bars still selects both.
		await click(opened, { x: 360, y: 220 })
		expect((await selectedIds(opened)).sort()).toEqual(['a', 'b'])
	})

	test('A nested group survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, NESTED)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const doc = await readDocument(opened)
		expect(doc.groups).toEqual([{ id: 'o' }, { id: 'i', parent: 'o' }])
		await click(opened, { x: 360, y: 220 })
		expect((await selectedIds(opened)).sort()).toEqual(['a', 'b', 't'])
	})

	test('A document with no group is written as before', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{ id: 'c', kind: 'crewBar', x: 150, y: 180, w: 100, h: 40 },
				postIt('p', 500, 100),
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		const doc = readTtufx(first.bytes).document
		expect(doc).not.toHaveProperty('groups')
		expect(doc.shapes.every((s) => !('group' in s))).toBe(true)
		expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true)
	})

	test('An older file opens without groups', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						{ id: 'a', kind: 'crewBar', x: 300, y: 200, w: 120, h: 40 },
						{ id: 'b', kind: 'crewBar', x: 300, y: 300, w: 120, h: 40 },
					],
				},
			}),
		)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readDocument(opened)).groups ?? []).toEqual([])
		await click(opened, { x: 360, y: 220 })
		expect(await selectedIds(opened)).toEqual(['a'])
	})

	test('Saving a document with groups is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, NESTED)
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true)
	})

	test('A shape pointing to an unknown group opens without it', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						{ id: 'a', kind: 'crewBar', x: 300, y: 200, w: 120, h: 40, group: 'no-such-group' },
					],
				},
			}),
		)
		await expect(alert(opened)).toHaveCount(0)
		const doc = await readDocument(opened)
		expect(doc.shapes[0]?.group).toBeUndefined()
		expect(doc.groups ?? []).toEqual([])
	})

	test('A cycle of groups opens dissolved', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						{ id: 'A', kind: 'base', x: 100, y: 100, w: 200, h: 200 },
						{ id: 'm', kind: 'crewBar', parent: 'A', x: 150, y: 180, w: 100, h: 40, group: 'g0' },
						{ id: 'n', kind: 'crewBar', parent: 'A', x: 150, y: 240, w: 100, h: 40, group: 'g1' },
					],
					groups: [
						{ id: 'g0', parent: 'g1' },
						{ id: 'g1', parent: 'g0' },
					],
				},
			}),
		)
		await expect(alert(opened)).toHaveCount(0)
		const doc = await readDocument(opened)
		for (const group of doc.groups ?? []) {
			const seen = new Set<string>([group.id])
			let current = group.parent
			while (current !== undefined) {
				expect(seen.has(current)).toBe(false)
				seen.add(current)
				current = (doc.groups ?? []).find((g) => g.id === current)?.parent
			}
		}
		const m = doc.shapes.find((s) => s.id === 'm')
		const n = doc.shapes.find((s) => s.id === 'n')
		expect(m).toMatchObject({ x: 150, y: 180, parent: 'A' })
		expect(n).toMatchObject({ x: 150, y: 240, parent: 'A' })
	})

	test('A group with one child opens dissolved', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [{ id: 'a', kind: 'crewBar', x: 300, y: 200, w: 120, h: 40, group: 'g' }],
					groups: [{ id: 'g' }],
				},
			}),
		)
		await expect(alert(opened)).toHaveCount(0)
		const doc = await readDocument(opened)
		expect(doc.groups ?? []).toEqual([])
		expect(doc.shapes[0]?.group).toBeUndefined()
	})
})

test.describe('The disc color of a shape travels in the file', () => {
	const palette = (page: Page) => page.getByTestId('color-palette')

	/** Gives the selected shape the disc colour `hex` through its toolbar. */
	async function chooseDisc(page: Page, hex: string): Promise<void> {
		await page.getByTestId('shape-icon-color').click()
		await expect(palette(page)).toBeVisible()
		await page.getByTestId(`color-${hex}`).click()
	}

	test('A disc color survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [{ id: 'C', kind: 'turf', x: 400, y: 300, w: 300, h: 44 }] })
		await click(page, { x: 500, y: 320 })
		expect(await selectedIds(page)).toEqual(['C'])
		await chooseDisc(page, '6c3faf')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'C')).iconFill).toBe('#6c3faf')
		await expect(opened.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#6c3faf')
		// The Violet swatch is pressed when the toolbar of the Turf is shown.
		await click(opened, { x: 500, y: 320 })
		await opened.getByTestId('shape-icon-color').click()
		await expect(opened.getByTestId('color-6c3faf')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A shape with no disc color writes no iconFill field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await createShape(page, 'turfTeamOfTeams', { x: 900, y: 500 })
		const text = readTtufx((await saveFile(page)).bytes)
		expect(text.document.shapes).toHaveLength(3)
		for (const shape of text.document.shapes as { iconFill?: string }[]) {
			expect(shape.iconFill, JSON.stringify(shape)).toBeUndefined()
		}
	})

	test('Choosing White removes the iconFill field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [bar('C', undefined, 400, 300, 300, 44)] })
		await click(page, { x: 500, y: 320 })
		await chooseDisc(page, '6c3faf')
		await chooseDisc(page, 'ffffff')
		const text = readTtufx((await saveFile(page)).bytes)
		expect((text.document.shapes[0] as { iconFill?: string }).iconFill).toBeUndefined()
	})

	test('A document with no disc color is written as before', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await createShape(page, 'postIt', { x: 900, y: 500 })
		const first = await saveFile(page)
		const second = await saveFile(page)
		for (const shape of readTtufx(first.bytes).document.shapes as { iconFill?: string }[]) {
			expect(shape.iconFill).toBeUndefined()
		}
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('A color read from a file is kept and drawn', async ({ page }) => {
		await fresh(page)
		const doc = {
			shapes: [{ id: 'C', kind: 'turf', x: 400, y: 300, w: 300, h: 44, iconFill: '#123456' }],
		}
		const opened = await openFile(page, buildTtufx({ document: doc }))
		await expect(alert(opened)).toHaveCount(0)
		await expect(opened.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#123456')
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect((saved.document.shapes[0] as { iconFill?: string }).iconFill).toBe('#123456')
	})

	test('A white read from a file is the default', async ({ page }) => {
		await fresh(page)
		const doc = {
			shapes: [{ id: 'C', kind: 'turf', x: 400, y: 300, w: 300, h: 44, iconFill: '#ffffff' }],
		}
		const opened = await openFile(page, buildTtufx({ document: doc }))
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'C')).iconFill).toBeUndefined()
		await expect(opened.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
		await click(opened, { x: 500, y: 320 })
		await opened.getByTestId('shape-icon-color').click()
		await expect(opened.getByTestId('color-ffffff')).toHaveAttribute('aria-pressed', 'true')
		// Saving writes no field again.
		await opened.keyboard.press('Escape')
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect((saved.document.shapes[0] as { iconFill?: string }).iconFill).toBeUndefined()
	})

	test('Saving a disc color is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [bar('C', undefined, 400, 300, 300, 44)] })
		await click(page, { x: 500, y: 320 })
		await chooseDisc(page, '6c3faf')
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

// ------------------------------------------ the Investment Horizon stars travel (investment-stars)

test.describe('The Investment Horizon stars travel in the file', () => {
	test('Stars survive a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [bar('C', undefined, 400, 300, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		await makeStar(page, 'starMaintenance', { x: 500, y: 322 })
		const extension = await makeStar(page, 'starExtension', { x: 600, y: 322 })
		// 28 by 28 at (586, 308): the right edge to 40 by 40.
		await drag(page, { x: 614, y: 322 }, { x: 626, y: 322 })
		expect(await readShape(page, extension)).toMatchObject({ w: 40, h: 40 })
		const written = await readShapes(page)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		const read = await readShapes(opened)
		expect(read.map((s) => [s.kind, s.x, s.y, s.w, s.h])).toEqual(
			written.map((s) => [s.kind, s.x, s.y, s.w, s.h]),
		)
		expect(read.map((s) => s.kind)).toEqual(['crewBar', 'starMaintenance', 'starExtension'])
		expect(read[1]).toMatchObject({ w: 28, h: 28 })
		expect(read[2]).toMatchObject({ w: 40, h: 40 })
	})

	test('A star keeps its parent through a save', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, 400, 300, 452, 44),
				star('S', 'starImprovement', 500, 308, { parent: 'C' }),
			],
			settings: { nonOverlap: true, guides: false },
		})
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		expect((await readShape(opened, 'S')).parent).toBe('C')
		await drag(opened, { x: 420, y: 322 }, { x: 520, y: 322 })
		expect(await readShape(opened, 'S')).toMatchObject({ parent: 'C', x: 600 })
	})

	test('A star writes only its kind', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [star('S', 'starDisruption', 500, 300)] })
		const saved = readTtufx((await saveFile(page)).bytes)
		const written = saved.document.shapes[0] as unknown as Record<string, unknown>
		expect(written).toMatchObject({ kind: 'starDisruption', x: 500, y: 300, w: 28, h: 28 })
		for (const field of ['text', 'fill', 'letter', 'color', 'avatar', 'iconFill', 'font']) {
			expect(Object.keys(written), field).not.toContain(field)
		}
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('A document without stars is unchanged', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), bar('C', 'A', 150, 200, 300, 44)],
		})
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.shapes.some((s) => s.kind.startsWith('star'))).toBe(false)
		for (const shape of saved.document.shapes) {
			for (const field of Object.keys(shape)) {
				expect(['id', 'kind', 'parent', 'x', 'y', 'w', 'h'], field).toContain(field)
			}
		}
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('Saving a star is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, 400, 300, 452, 44),
				star('S', 'starExtension', 500, 308, { parent: 'C' }),
				star('T', 'starMaintenance', 560, 308, { parent: 'C', size: 40 }),
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('A file written by hand with a star opens', async ({ page }) => {
		await fresh(page)
		const document = { shapes: [star('S', 'starImprovement', 400, 300)] }
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		expect(await readShape(opened, 'S')).toMatchObject({ kind: 'starImprovement', w: 28, h: 28 })
		await expect(part(opened, 'S', 'body')).toHaveAttribute('fill', '#c29506')
		await expect(part(opened, 'S', 'letter')).toHaveText('I')
	})
})

// ------------------------------------------ the Teaming Options travel (teaming-options)

test.describe('The teaming options travel in the file', () => {
	test('Team stamps survive a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [bar('C', undefined, 400, 300, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		await makeTeam(page, 'teamSteady', { x: 500, y: 322 })
		const liquid = await makeTeam(page, 'teamLiquid', { x: 640, y: 322 })
		// 56 by 28 at (612, 308): the right edge to 84 by 42.
		await drag(page, { x: 668, y: 322 }, { x: 696, y: 322 })
		expect(await readShape(page, liquid)).toMatchObject({ w: 84, h: 42 })
		const written = await readShapes(page)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		const read = await readShapes(opened)
		expect(read.map((s) => [s.kind, s.x, s.y, s.w, s.h])).toEqual(
			written.map((s) => [s.kind, s.x, s.y, s.w, s.h]),
		)
		expect(read.map((s) => s.kind)).toEqual(['crewBar', 'teamSteady', 'teamLiquid'])
		expect(read[1]).toMatchObject({ w: 56, h: 28 })
		expect(read[2]).toMatchObject({ w: 84, h: 42 })
		expect((await teamFigure(opened, read[1]?.id ?? '')).dashed).toBe(false)
		expect((await teamFigure(opened, liquid)).dashed).toBe(true)
		expect((await teamFigure(opened, liquid)).arrows[0]).toBeCloseTo(10.5, 9)
	})

	test('A team stamp keeps its parent through a save', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, 400, 300, 452, 44),
				team('S', 'teamDynamic', 500, 308, { parent: 'C' }),
			],
			settings: { nonOverlap: true, guides: false },
		})
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		expect((await readShape(opened, 'S')).parent).toBe('C')
		await drag(opened, { x: 420, y: 322 }, { x: 520, y: 322 })
		expect(await readShape(opened, 'S')).toMatchObject({ parent: 'C', x: 600 })
	})

	test('A team stamp writes only its kind', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [team('S', 'teamMission', 500, 300)] })
		const saved = readTtufx((await saveFile(page)).bytes)
		const written = saved.document.shapes[0] as unknown as Record<string, unknown>
		expect(written).toMatchObject({ kind: 'teamMission', x: 500, y: 300, w: 56, h: 28 })
		for (const field of ['text', 'fill', 'color', 'dash', 'arrow', 'avatar', 'number', 'font']) {
			expect(Object.keys(written), field).not.toContain(field)
		}
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('A document without team stamps is unchanged', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), bar('C', 'A', 150, 200, 300, 44)],
		})
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.shapes.some((s) => s.kind.startsWith('team'))).toBe(false)
		for (const shape of saved.document.shapes) {
			for (const field of Object.keys(shape)) {
				expect(['id', 'kind', 'parent', 'x', 'y', 'w', 'h'], field).toContain(field)
			}
		}
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('Saving a team stamp is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, 400, 300, 452, 44),
				team('S', 'teamLiquid', 500, 308, { parent: 'C' }),
				team('T', 'teamSteady', 600, 308, { parent: 'C', width: 84 }),
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('A file written by hand with a team stamp opens', async ({ page }) => {
		await fresh(page)
		const document = { shapes: [team('S', 'teamDynamic', 400, 300)] }
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		expect(await readShape(opened, 'S')).toMatchObject({ kind: 'teamDynamic', w: 56, h: 28 })
		const figure = await teamFigure(opened, 'S')
		expect(figure.dashed).toBe(true)
		expect(figure.arrows[0]).toBeCloseTo(17.5, 9)
	})
})

// ------------------------------------------ the number of a lifecycle badge travels (lifecycle-badges)

test.describe('The number of a lifecycle badge travels in the file', () => {
	test('Badges survive a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [turf('T', 300, 200, 393, 112)],
			settings: { nonOverlap: true, guides: false },
		})
		const first = await makeBadge(page, { x: 400, y: 250 })
		const second = await makeBadge(page, { x: 500, y: 250 })
		await setBadgeNumber(page, 12)
		await click(page, { x: 400, y: 250 })
		// 28 by 28 at (386, 236): the right edge to 40 by 40.
		await drag(page, { x: 414, y: 250 }, { x: 426, y: 250 })
		expect(await readShape(page, first)).toMatchObject({ w: 40, h: 40, number: 1 })
		expect(await readShape(page, second)).toMatchObject({ w: 28, h: 28, number: 12 })
		const written = await readShapes(page)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		const read = await readShapes(opened)
		expect(read.map((s) => [s.kind, s.x, s.y, s.w, s.h, s.number])).toEqual(
			written.map((s) => [s.kind, s.x, s.y, s.w, s.h, s.number]),
		)
		await expect(part(opened, first, 'badge-disc')).toHaveAttribute('fill', '#610348')
		await expect(part(opened, second, 'badge-disc')).toHaveAttribute('fill', '#333333')
		await expect(part(opened, second, 'badge-icon')).toHaveCount(0)
		await expect(part(opened, first, 'badge-icon')).toHaveCount(1)
	})

	test('A badge keeps its parent through a save', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [turf('T', 300, 200, 393, 112), badge('S', 400, 240, { number: 2, parent: 'T' })],
			settings: { nonOverlap: true, guides: false },
		})
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		expect((await readShape(opened, 'S')).parent).toBe('T')
		await drag(opened, { x: 320, y: 290 }, { x: 420, y: 290 })
		expect(await readShape(opened, 'S')).toMatchObject({ parent: 'T', x: 500 })
	})

	test('A badge writes its number and nothing else', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [badge('S', 500, 300, { number: 7 })] })
		const saved = readTtufx((await saveFile(page)).bytes)
		const written = saved.document.shapes[0] as unknown as Record<string, unknown>
		expect(written).toMatchObject({
			kind: 'lifecycleBadge',
			x: 500,
			y: 300,
			w: 28,
			h: 28,
			number: 7,
		})
		for (const field of [
			'text',
			'fill',
			'color',
			'icon',
			'avatar',
			'iconFill',
			'font',
			'counter',
		]) {
			expect(Object.keys(written), field).not.toContain(field)
		}
		expect(Object.keys(saved.document)).not.toContain('nextBadge')
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('A document without badges is unchanged', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), bar('C', 'A', 150, 200, 300, 44)],
		})
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.shapes.some((s) => s.kind === 'lifecycleBadge')).toBe(false)
		for (const shape of saved.document.shapes) {
			for (const field of Object.keys(shape)) {
				expect(['id', 'kind', 'parent', 'x', 'y', 'w', 'h'], field).toContain(field)
			}
		}
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('Saving a badge is repeatable', async ({ page }) => {
		await fresh(page)
		await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'))
		await seed(page, {
			shapes: [
				turf('T', 300, 200, 393, 112),
				badge('S', 400, 240, { number: 3, parent: 'T' }),
				badge('U', 460, 240, { number: 12, parent: 'T', size: 40 }),
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('The next number is computed after an open', async ({ page }) => {
		await fresh(page)
		await makeBadge(page, { x: 400, y: 300 })
		await makeBadge(page, { x: 500, y: 300 })
		await makeBadge(page, { x: 600, y: 300 })
		await click(page, { x: 500, y: 300 })
		await page.keyboard.press('Delete')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await makeBadge(opened, { x: 700, y: 300 })
		const read = (await readShapes(opened)).filter((s) => s.kind === 'lifecycleBadge')
		expect(read.map((s) => s.number)).toEqual([1, 3, 4])
	})

	test('A file written by hand with a badge opens', async ({ page }) => {
		await fresh(page)
		const document = { shapes: [badge('S', 400, 300, { number: 5 })] }
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		expect(await readShape(opened, 'S')).toMatchObject({ kind: 'lifecycleBadge', number: 5 })
		await expect(part(opened, 'S', 'badge-disc')).toHaveAttribute('fill', '#036153')
		await expect(part(opened, 'S', 'badge-number')).toHaveText('5')
	})

	test('A badge without a number opens as the first stage', async ({ page }) => {
		await fresh(page)
		const document = { shapes: [badge('S', 400, 300)] }
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		await expect(part(opened, 'S', 'badge-disc')).toHaveAttribute('fill', '#610348')
		await expect(part(opened, 'S', 'badge-number')).toHaveText('1')
	})

	test('A number that is not valid is ignored', async ({ page }) => {
		await fresh(page)
		const document = {
			shapes: [
				{ ...badge('S', 400, 300), number: 0 },
				{ ...bar('C', undefined, 300, 100, 200, 44), number: 5 },
			],
		}
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(alert(opened)).toHaveCount(0)
		await expect(part(opened, 'S', 'badge-disc')).toHaveAttribute('fill', '#610348')
		await expect(part(opened, 'S', 'badge-number')).toHaveText('1')
		await expect(part(opened, 'C', 'body')).toHaveAttribute('fill', '#fad45a')
		expect((await readShape(opened, 'C')).number).toBeUndefined()
	})
})

// ------------------------------------------ the font and the text colour travel (text-style)

test.describe('The font and the text color of a shape travel in the file', () => {
	/** Chooses a font through the toolbar of the selected shape. */
	async function chooseFont(page: Page, key?: string): Promise<void> {
		await page.getByTestId('text-font').click()
		await page.getByTestId(key === undefined ? 'font-system' : `font-${key}`).click()
	}

	/** Chooses a text colour through the toolbar of the selected shape. */
	async function chooseTextColor(page: Page, name: string): Promise<void> {
		await page.getByTestId('text-color').click()
		await page.getByTestId(`color-${name}`).click()
	}

	function firstFamily(stack: string | null): string {
		return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
	}

	function rgb(hex: string): string {
		const value = hex.replace('#', '')
		const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
		return `rgb(${r}, ${g}, ${b})`
	}

	test('A font survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
		await chooseFont(page, 'caveat')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		expect((await readShape(opened, 'P')).font).toBe('caveat')
		expect(firstFamily(await fontFamilyOf(opened, 'P'))).toBe('Caveat')
		await click(opened, { x: 400, y: 400 })
		await opened.getByTestId('text-font').click()
		await expect(opened.getByTestId('font-caveat')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A text color survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [{ ...turf('T', 300, 300, 300, 120), text: 'Zone' }] })
		await click(page, { x: 450, y: 360 })
		await chooseTextColor(page, '6c3faf')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		expect((await readShape(opened, 'T')).textColor).toBe('#6c3faf')
		expect(await textColorOf(opened, 'T')).toBe(rgb('6c3faf'))
		await click(opened, { x: 450, y: 360 })
		await opened.getByTestId('text-color').click()
		await expect(opened.getByTestId('color-6c3faf')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A shape with no style writes no field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		await createShape(page, 'crewBar', { x: 300, y: 300 })
		await createShape(page, 'postIt', { x: 800, y: 400 })
		await createShape(page, 'avatar', { x: 1000, y: 500 })
		const shapes = readTtufx((await saveFile(page)).bytes).document.shapes as {
			font?: string
			textColor?: string
		}[]
		expect(shapes.length).toBeGreaterThanOrEqual(4)
		for (const shape of shapes) {
			expect(shape.font, JSON.stringify(shape)).toBeUndefined()
			expect(shape.textColor, JSON.stringify(shape)).toBeUndefined()
		}
	})

	test('Choosing System removes the font field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [bar('C', undefined, 400, 300, 300, 44)] })
		await click(page, { x: 500, y: 320 })
		await chooseFont(page, 'lora')
		await chooseFont(page)
		const shapes = readTtufx((await saveFile(page)).bytes).document.shapes as { font?: string }[]
		expect(shapes[0]?.font).toBeUndefined()
	})

	test('Choosing Automatic removes the text color field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [bar('C', undefined, 400, 300, 300, 44)] })
		await click(page, { x: 500, y: 320 })
		await chooseTextColor(page, '6c3faf')
		await chooseTextColor(page, 'automatic')
		const shapes = readTtufx((await saveFile(page)).bytes).document.shapes as {
			textColor?: string
		}[]
		expect(shapes[0]?.textColor).toBeUndefined()
	})

	test('A font the page does not know is kept', async ({ page }) => {
		await fresh(page)
		const doc = { shapes: [{ ...postIt('P', 300, 300, 200, 200), font: 'no-such-font' }] }
		const opened = await openFile(page, buildTtufx({ document: doc }))
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect((saved.document.shapes[0] as { font?: string }).font).toBe('no-such-font')
	})

	test('A text color read from a file is kept and drawn', async ({ page }) => {
		await fresh(page)
		const doc = {
			shapes: [{ ...turf('T', 300, 300, 300, 120), text: 'Zone', textColor: '#123456' }],
		}
		const opened = await openFile(page, buildTtufx({ document: doc }))
		expect(await textColorOf(opened, 'T')).toBe(rgb('123456'))
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect((saved.document.shapes[0] as { textColor?: string }).textColor).toBe('#123456')
	})

	test('A document with no style is written as before', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				bar('C', 'A', 150, 150, 200, 44),
				postIt('P', 600, 300, 200, 200, 'Plan'),
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		for (const shape of readTtufx(first.bytes).document.shapes as {
			font?: string
			textColor?: string
		}[]) {
			expect(shape.font, JSON.stringify(shape)).toBeUndefined()
			expect(shape.textColor, JSON.stringify(shape)).toBeUndefined()
		}
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('Saving a style is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				{ ...postIt('P', 600, 300, 200, 200, 'Plan'), font: 'caveat', textColor: '#6c3faf' },
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

// ------------------------------------ The text box of a shape travels in the file

/** The attributes of the drawn label of a shape, in document units from its origin. */
async function drawnLabel(page: Page, id: string) {
	const label = part(page, id, 'label')
	return {
		x: Number(await label.getAttribute('x')),
		y: Number(await label.getAttribute('y')),
		w: Number(await label.getAttribute('width')),
		h: Number(await label.getAttribute('height')),
	}
}

test.describe('The text box of a shape travels in the file', () => {
	test('A text box survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				{
					id: 'A',
					kind: 'base',
					x: 100,
					y: 100,
					w: 416,
					h: 400,
					text: 'Payments',
					textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.175 },
				},
			],
		})
		const before = await readShape(page, 'A')
		const labelBefore = await drawnLabel(page, 'A')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		const after = await readShape(opened, 'A')
		expect(after.textBox).toEqual(before.textBox)
		expect(await drawnLabel(opened, 'A')).toEqual(labelBefore)
	})

	test('An avatar name box survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				{
					id: 'V',
					kind: 'avatar',
					x: 400,
					y: 300,
					w: 20,
					h: 20,
					text: 'Alice',
					textBox: { x: -8, y: 24, w: 60, h: 10.4 },
				},
			],
		})
		const labelBefore = await drawnLabel(page, 'V')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		const after = await readShape(opened, 'V')
		expect(after.textBox).toEqual({ x: -8, y: 24, w: 60, h: 10.4 })
		expect(boxOf(after)).toEqual({ x: 400, y: 300, w: 20, h: 20 })
		expect(await drawnLabel(opened, 'V')).toEqual(labelBefore)
	})

	test('A shape with no text box writes no field', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{ id: 'C', kind: 'crewBar', x: 600, y: 100, w: 452, h: 44, text: 'Ops' },
				turf('T', 100, 600, 393, 112),
				{ id: 'V', kind: 'avatar', x: 900, y: 600, w: 20, h: 20, text: 'Alice' },
			],
		})
		const saved = readTtufx((await saveFile(page)).bytes)
		for (const shape of saved.document.shapes) {
			expect(shape).not.toHaveProperty('textBox')
		}
	})

	test('Resetting removes the text box field', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 100,
					y: 100,
					w: 452,
					h: 44,
					text: 'Ops',
					textBox: { x: 0.2, y: 0.1, w: 0.5, h: 0.5 },
				},
			],
		})
		await click(page, { x: 300, y: 120 })
		await page.getByTestId('reset-text-box').click()
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.shapes[0]).not.toHaveProperty('textBox')
	})

	test('An auto label opens hugging its text', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44, text: 'Ops' }],
		})
		const file = await saveFile(page)
		// A shape in the auto mode writes no field, and an opened shape recomputes its box.
		expect(readTtufx(file.bytes).document.shapes[0]).not.toHaveProperty('textBox')
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'C')).textBox).toBeUndefined()
		await click(opened, { x: 150, y: 130 })
		await click(opened, await textPoint(opened, 'C'))
		const read = await textBoxOf(opened)
		if (!read.document) throw new Error('no text box is drawn')
		const letters = await lettersOf(opened, 'C')
		if (!letters) throw new Error('no label is drawn')
		// It hugs the text: narrower than the default area of the bar (4, 2, 400, 40), and the
		// letters lie inside it.
		expect(read.document.w).toBeLessThan(400)
		expect(read.document.x).toBeLessThanOrEqual(letters.x + 1)
		expect(read.document.x + read.document.w).toBeGreaterThanOrEqual(letters.x + letters.w - 1)
	})

	test('A document with no text box is written as before', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{ id: 'C', kind: 'crewBar', x: 600, y: 100, w: 452, h: 44, text: 'Ops' },
				postIt('P', 100, 600, 200, 200, 'Note'),
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		const read = readTtufx(first.bytes)
		for (const shape of read.document.shapes) {
			expect(shape).not.toHaveProperty('textBox')
		}
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('Saving a text box is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				{
					id: 'A',
					kind: 'base',
					x: 100,
					y: 100,
					w: 416,
					h: 400,
					text: 'Payments',
					textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.175 },
				},
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(readTtufx(first.bytes).document.shapes[0]).toMatchObject({
			textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.175 },
		})
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

test.describe('The parents of an opened document are recomputed', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
	})

	/** A file whose Crew bar C lies inside the Base A and holds the parent given. */
	const fileWith = (parent?: string): Uint8Array =>
		buildTtufx({
			document: {
				shapes: [base('A', 100, 100, 400, 400), { ...bar('C', parent, 200, 280, 200, 40) }],
			},
		})

	test('Opening an older file recomputes the parents', async ({ page }) => {
		const opened = await openFile(page, fileWith())
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'C')).parent).toBe('A')
		// Dragging the Base by its outline carries the Crew bar.
		await drag(opened, { x: 100, y: 300 }, { x: 160, y: 300 })
		expect((await readShape(opened, 'C')).x).toBe(260)
	})

	test('A parent that names an unknown shape is replaced', async ({ page }) => {
		const opened = await openFile(page, fileWith('no-such-shape'))
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'C')).parent).toBe('A')
	})

	test('A parent that the place does not give is replaced', async ({ page }) => {
		const file = buildTtufx({
			document: {
				shapes: [base('A', 100, 100, 200, 200), { ...bar('C', 'A', 800, 800, 200, 40) }],
			},
		})
		const opened = await openFile(page, file)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'C')).parent ?? null).toBeNull()
	})

	test('Saving after an open writes the recomputed parents', async ({ page }) => {
		const opened = await openFile(page, fileWith())
		const saved = await saveFile(opened)
		const written = readTtufx(saved.bytes).document
		const c = written.shapes.find((s) => s.id === 'C')
		expect(c?.parent).toBe('A')
	})

	test('The recomputation is not an undo step', async ({ page }) => {
		const opened = await openFile(page, fileWith())
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		await undo(opened)
		expect(await readShapes(opened)).toHaveLength(2)
	})

	test('Two saves of an opened document are identical', async ({ page }) => {
		const opened = await openFile(page, fileWith())
		const first = await saveFile(opened)
		const second = await saveFile(opened)
		expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true)
	})
})

// ------------------------------------------ the colour of a Post-it in the file (postit-colors)

test.describe('The fill of a Post-it travels in the file', () => {
	/** The channels of a `#rrggbb`, to compare a fill and its border. */
	function channels(hex: string): number[] {
		return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
	}

	/** Selects the Post-it P by a press at its centre. */
	async function selectPostIt(page: Page): Promise<void> {
		const s = await readShape(page, 'P')
		await click(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
		expect(await selectedIds(page)).toEqual(['P'])
	}

	/** True when `border` is darker than `fill`, channel by channel. */
	function isDarker(border: string, fill: string): boolean {
		return channels(border).every((channel, i) => channel < (channels(fill)[i] ?? 0))
	}

	test('A Post-it color survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await selectPostIt(page)
		await choosePostItColor(page, 'blue')
		const file = await saveFile(page)
		expect(readTtufx(file.bytes).document.shapes[0]).toMatchObject({
			id: 'P',
			fill: '#bfdcf5',
		})
		const opened = await openFile(page, file.bytes, file.name)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'P')).fill).toBe('#bfdcf5')
		const body = part(opened, 'P', 'body')
		await expect(body).toHaveAttribute('fill', '#bfdcf5')
		expect(isDarker((await body.getAttribute('stroke')) ?? '', '#bfdcf5')).toBe(true)
		// The palette of the new window shows the colour the file carried.
		await selectPostIt(opened)
		await openPostItColorPalette(opened)
		await expect(opened.getByTestId('post-it-color-blue')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A Post-it with no color writes no fill field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'postIt', { x: 700, y: 500 })
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')
		const a = await saveFile(page)
		const b = await saveFile(page)
		const saved = readTtufx(a.bytes)
		expect(saved.document.shapes).toHaveLength(1)
		expect(saved.document.shapes[0]).toMatchObject({ kind: 'postIt', text: 'Plan' })
		expect(saved.document.shapes[0]).not.toHaveProperty('fill')
		expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true)
	})

	test('A file without a Post-it color opens in the default yellow', async ({ page }) => {
		await fresh(page)
		const bytes = buildTtufx({
			document: { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] },
		})
		const opened = await openFile(page, bytes)
		await expect(alert(opened)).toHaveCount(0)
		await expect(part(opened, 'P', 'body')).toHaveAttribute('fill', '#fff3a0')
		await expect(part(opened, 'P', 'body')).toHaveAttribute('stroke', '#d9c24a')
		const saved = await saveFile(opened)
		expect(readTtufx(saved.bytes).document.shapes[0]).not.toHaveProperty('fill')
	})

	test('A color read from a file is kept and drawn', async ({ page }) => {
		await fresh(page)
		const bytes = buildTtufx({
			document: {
				shapes: [{ id: 'P', kind: 'postIt', x: 300, y: 300, w: 200, h: 200, fill: '#123456' }],
			},
		})
		const opened = await openFile(page, bytes)
		await expect(alert(opened)).toHaveCount(0)
		expect((await readShape(opened, 'P')).fill).toBe('#123456')
		const body = part(opened, 'P', 'body')
		await expect(body).toHaveAttribute('fill', '#123456')
		expect(isDarker((await body.getAttribute('stroke')) ?? '', '#123456')).toBe(true)
		const saved = await saveFile(opened)
		expect(readTtufx(saved.bytes).document.shapes[0]).toMatchObject({ fill: '#123456' })
	})

	test('Saving a colored Post-it is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [{ ...postIt('P', 300, 300, 200, 200, 'Plan'), fill: '#bfdcf5' }] })
		const a = await saveFile(page)
		const b = await saveFile(page)
		expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true)
		expect(readTtufx(a.bytes).document.shapes[0]).toMatchObject({ fill: '#bfdcf5' })
	})
})

// ------------------------------------ the properties of the document (document-properties)

test.describe('The properties of the document travel in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('The title and the author reach the manifest', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027', author: 'Alice' })
		const { manifest } = readTtufx((await saveFile(page)).bytes)
		expect(manifest.title).toBe('Plan 2027')
		expect(manifest.author).toBe('Alice')
	})

	test('The description travels in document.json', async ({ page }) => {
		await setProperties(page, { description: 'La revue de mars' })
		const { document } = readTtufx((await saveFile(page)).bytes)
		expect(document.description).toBe('La revue de mars')
		// No shape of the document holds that text.
		expect(document.shapes.every((s) => !(s.text ?? '').includes('La revue'))).toBe(true)
		// In the format of a text: the bold marker of "mars", written by the toolbar of the dialog.
		await openProperties(page)
		await typeDescription(page, 'La revue de mars')
		for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
		await propertiesFormat(page, 'bold').click()
		await applyProperties(page)
		const second = readTtufx((await saveFile(page)).bytes)
		expect(second.document.description).toBe('La revue de **mars**')
	})

	test('A document without a description writes no field', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		// Apply without typing a word: nothing is invented.
		await openProperties(page)
		await applyProperties(page)
		const file = readTtufx((await saveFile(page)).bytes)
		expect(file.document).not.toHaveProperty('description')
		expect(file.manifest).not.toHaveProperty('author')
		expect(file.manifest).not.toHaveProperty('title')
	})

	test('The description is copied into the README', async ({ page }) => {
		await setProperties(page, { description: 'La revue de mars' })
		const { readme } = readTtufx((await saveFile(page)).bytes)
		expect(readme).toContain('## Description')
		expect(readme).toContain('La revue de mars')
	})

	test('The properties survive a save and an open', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027', author: 'Alice' })
		await openProperties(page)
		await typeDescription(page, 'La revue de mars')
		for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
		await propertiesFormat(page, 'bold').click()
		await applyProperties(page)
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		await expect(alert(opened)).toHaveCount(0)
		await openProperties(opened)
		await expect(propertiesTitle(opened)).toHaveValue('Plan 2027')
		await expect(propertiesAuthor(opened)).toHaveValue('Alice')
		await expect(propertiesDescription(opened).locator('strong')).toHaveText('mars')
	})

	test('A file without properties opens without them', async ({ page }) => {
		const opened = await openFile(page, buildTtufx({ document: { shapes: [] } }), 'plain.ttufx')
		await expect(alert(opened)).toHaveCount(0)
		await openProperties(opened)
		await expect(propertiesTitle(opened)).toHaveValue('')
		await expect(propertiesAuthor(opened)).toHaveValue('')
		await expect(propertiesDescription(opened)).toHaveText('')
		await pressEscape(opened)
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect(saved.manifest).not.toHaveProperty('author')
		expect(saved.manifest).not.toHaveProperty('title')
		expect(saved.document).not.toHaveProperty('description')
	})

	test('Saving the properties is repeatable', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027', author: 'Alice', description: 'Bonjour' })
		const a = await saveFile(page)
		const b = await saveFile(page)
		expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true)
	})
})

/** A file written before the marker was a circle: one empty Base under the threshold. */
function smallBaseDocument(w: number, h: number): Document {
	return { shapes: [{ id: 'M', kind: 'base', x: 100, y: 100, w, h }] }
}

test.describe('A marker of an opened document is 64 by 64', () => {
	test('An older file with a small Base opens as a 64 by 64 marker', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: smallBaseDocument(40, 40) }))
		await expect(alert(opened)).toHaveCount(0)
		expect(await readShape(opened, 'M')).toMatchObject({ x: 88, y: 88, w: 64, h: 64 })
		expect(await markerOf(opened, 'M')).toBe(true)
	})

	test('An older file with an oval Base opens as a circle', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: smallBaseDocument(80, 60) }))
		expect(await readShape(opened, 'M')).toMatchObject({ x: 108, y: 98, w: 64, h: 64 })
		const ring = part(opened, 'M', 'body')
		expect(Number(await ring.getAttribute('rx'))).toBe(32)
		expect(Number(await ring.getAttribute('ry'))).toBe(32)
	})

	test('The normalization is not an undo step and not a modification', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: smallBaseDocument(40, 40) }))
		expect(await opened.title()).toBe('TimeToUnfix')
		await undo(opened)
		expect(await readShape(opened, 'M')).toMatchObject({ x: 88, y: 88, w: 64, h: 64 })
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('Saving after an open writes the normalized size', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: smallBaseDocument(40, 40) }))
		const saved = readTtufx((await saveFile(opened)).bytes)
		expect(saved.document.shapes[0]).toMatchObject({ id: 'M', x: 88, y: 88, w: 64, h: 64 })
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('A Base of 96 by 96 opens unchanged', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufx({ document: smallBaseDocument(96, 96) }))
		expect(await readShape(opened, 'M')).toMatchObject({ x: 100, y: 100, w: 96, h: 96 })
		expect(await markerOf(opened, 'M')).toBe(false)
	})
})

// ------------------------------------------ the legend travels in the file (legend)

test.describe('The legend travels in the file', () => {
	const rowsOf = (page: Page, id: string) =>
		page
			.getByTestId(`shape-${id}`)
			.locator('[data-part="legend-row"] [data-part="legend-name"]')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent))
	const legendIn = async (page: Page) => (await readShapes(page)).filter((s) => s.kind === 'legend')
	const GOVERNANCE = { id: 'G', kind: 'crewGovernance', x: 100, y: 560, w: 452, h: 44 }
	const MARKET = { id: 'F', kind: 'forumMarket', x: 700, y: 300, w: 143, h: 226 }

	test('A legend survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [GOVERNANCE, MARKET],
			settings: { nonOverlap: true, guides: false },
		})
		await page.getByTestId('palette-legend').click()
		const legend = (await legendIn(page))[0]
		if (!legend) throw new Error('no legend')
		await drag(
			page,
			{ x: legend.x + 150, y: legend.y + 20 },
			{ x: legend.x + 270, y: legend.y + 20 },
		)
		const written = (await legendIn(page))[0]
		expect(written?.x).toBeCloseTo(legend.x + 120, 0)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const read = await legendIn(opened)
		expect(read).toHaveLength(1)
		expect(read[0]).toEqual(written)
		expect(await rowsOf(opened, written?.id ?? '')).toEqual(['Governance Crew', 'Market Forum'])
	})

	test('A legend writes only its kind', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [GOVERNANCE], settings: { nonOverlap: true, guides: false } })
		await page.getByTestId('palette-legend').click()
		const saved = readTtufx((await saveFile(page)).bytes)
		const written = saved.document.shapes.find((s) => s.kind === 'legend') as unknown as Record<
			string,
			unknown
		>
		// Every shape writes its `parent` key, null for a shape that has none, as the Post-it does.
		expect(Object.keys(written).sort()).toEqual(['h', 'id', 'kind', 'parent', 'w', 'x', 'y'])
		expect(written.parent ?? null).toBeNull()
		for (const field of ['text', 'number', 'avatar', 'fill', 'rows', 'name']) {
			expect(Object.keys(written), field).not.toContain(field)
		}
		const everything = JSON.stringify(saved.document)
		expect(everything).not.toContain('Governance Crew')
		expect(everything).not.toContain('Legend')
		expect(everything).not.toContain('No symbol yet')
		expect(saved.manifest.formatVersion).toBe(2)
	})

	test('A document without a legend is unchanged', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), bar('C', 'A', 150, 200, 300, 44)],
		})
		const saved = readTtufx((await saveFile(page)).bytes)
		expect(saved.document.shapes.map((s) => s.kind)).toEqual(['base', 'crewBar'])
		for (const shape of saved.document.shapes) {
			expect(Object.keys(shape)).not.toContain('legend')
		}
	})

	test('The size comes from the rows when the file is opened', async ({ page }) => {
		await fresh(page)
		const bytes = buildTtufx({
			document: {
				shapes: [GOVERNANCE, { id: 'L', kind: 'legend', x: 50, y: 60, w: 500, h: 900 }],
			},
		})
		const opened = await openFile(page, bytes)
		expect(await readShape(opened, 'L')).toMatchObject({ x: 50, y: 60, w: 300, h: 84 })
		expect(await rowsOf(opened, 'L')).toEqual(['Governance Crew'])
	})

	test('The rows are drawn in the language of the file', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [GOVERNANCE], settings: { nonOverlap: true, guides: false } })
		await chooseLanguage(page, 'fr')
		await page.getByTestId('palette-legend').click()
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const id = (await legendIn(opened))[0]?.id ?? ''
		await expect(
			opened.getByTestId(`shape-${id}`).locator('[data-part="legend-header"]'),
		).toHaveText('Légende')
		expect(await rowsOf(opened, id)).toEqual(['Crew gouvernance'])
	})

	test('Saving a legend is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [GOVERNANCE, MARKET],
			settings: { nonOverlap: true, guides: false },
		})
		await page.getByTestId('palette-legend').click()
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Array.from(second.bytes)).toEqual(Array.from(first.bytes))
	})

	test('The same file gives the same document in both languages', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [GOVERNANCE, MARKET],
			settings: { nonOverlap: true, guides: false },
		})
		await page.getByTestId('palette-legend').click()
		await chooseLanguage(page, 'en')
		const english = readTtufx((await saveFile(page)).bytes)
		await chooseLanguage(page, 'fr')
		const french = readTtufx((await saveFile(page)).bytes)
		const { language: _en, ...en } = english.document
		const { language: _fr, ...fr } = french.document
		expect(fr).toEqual(en)
	})

	test('A file with two legends opens', async ({ page }) => {
		await fresh(page)
		const bytes = buildTtufx({
			document: {
				shapes: [
					GOVERNANCE,
					{ id: 'L1', kind: 'legend', x: 50, y: 60, w: 300, h: 84 },
					{ id: 'L2', kind: 'legend', x: 650, y: 60, w: 300, h: 84 },
				],
			},
		})
		const opened = await openFile(page, bytes)
		await expect(alert(opened)).toHaveCount(0)
		expect(await legendIn(opened)).toHaveLength(2)
		expect(await rowsOf(opened, 'L1')).toEqual(['Governance Crew'])
		expect(await rowsOf(opened, 'L2')).toEqual(['Governance Crew'])
	})
})

// ------------------------------------------ the vertical alignment travels (text-vertical-align)

test.describe('The vertical alignment of a label travels in the file', () => {
	/** A Turf holding "Field" at (100, 100), 594 by 112. */
	const field = { id: 'T', kind: 'turfTeamOfTeams', x: 100, y: 100, w: 594, h: 112, text: 'Field' }

	test('A vertical alignment survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [{ ...field, verticalAlign: 'bottom' }] })
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		expect((await readShape(opened, 'T')).verticalAlign).toBe('bottom')
		const gaps = await labelGaps(opened, 'T')
		expect(gaps.bottom).toBeLessThan(gaps.top)
		expect(gaps.bottom).toBeLessThan(12)
	})

	test('Every value is read back', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 100,
					y: 400,
					w: 452,
					h: 100,
					text: 'Ops',
					verticalAlign: 'middle',
				},
				{
					id: 'F',
					kind: 'forumRegional',
					x: 700,
					y: 100,
					w: 143,
					h: 226,
					text: 'Plan',
					verticalAlign: 'bottom',
				},
			],
		})
		const file = await saveFile(page)
		const saved = readTtufx(file.bytes).document.shapes as { id: string; verticalAlign?: string }[]
		expect(saved.find((x) => x.id === 'C')?.verticalAlign).toBe('middle')
		expect(saved.find((x) => x.id === 'F')?.verticalAlign).toBe('bottom')
		const opened = await openFile(page, file.bytes, file.name)
		const crew = await labelGaps(opened, 'C')
		expect(Math.abs(crew.top - crew.bottom)).toBeLessThanOrEqual(1)
		const forum = await labelGaps(opened, 'F')
		expect(forum.bottom).toBeLessThan(forum.top)
	})

	test('A shape with the default writes no field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		await createShape(page, 'crewBar', { x: 300, y: 300 })
		await createShape(page, 'postIt', { x: 800, y: 400 })
		await createShape(page, 'turfTeamOfTeams', { x: 900, y: 150 })
		const turfId = (await selectedIds(page))[0] ?? ''
		await page.keyboard.press('Enter')
		await page.keyboard.type('Field')
		await page.getByTestId('text-valign-bottom').click()
		await page.getByTestId('text-valign-top').click()
		await page.keyboard.press('Escape')
		const shapes = readTtufx((await saveFile(page)).bytes).document.shapes as unknown as Record<
			string,
			unknown
		>[]
		expect(shapes).toHaveLength(4)
		expect(shapes.some((x) => x.id === turfId)).toBe(true)
		for (const shape of shapes)
			expect(shape, JSON.stringify(shape)).not.toHaveProperty('verticalAlign')
	})

	test('An older file opens unchanged', async ({ page }) => {
		await fresh(page)
		const shapes = [
			{ id: 'B', kind: 'baseStronglyAligned', x: 100, y: 100, w: 416, h: 400, text: 'Sales' },
			{ id: 'C', kind: 'crewGovernance', x: 600, y: 100, w: 452, h: 44, text: 'Ops' },
			{ id: 'F', kind: 'forumRegional', x: 600, y: 300, w: 143, h: 226, text: 'Plan' },
		]
		const opened = await openFile(page, buildTtufx({ document: { shapes } }))
		await expect(opened.getByRole('alert')).toHaveCount(0)
		for (const { id } of shapes) {
			const gaps = await labelGaps(opened, id)
			expect(gaps.top, id).toBeLessThan(12)
			expect(gaps.bottom, id).toBeGreaterThan(gaps.top)
		}
		const centre = (id: string) =>
			({ B: { x: 300, y: 300 }, C: { x: 700, y: 122 }, F: { x: 670, y: 400 } })[id]
		for (const { id } of shapes) {
			await click(opened, centre(id) ?? { x: 0, y: 0 })
			await opened.keyboard.press('Enter')
			await expect(opened.getByTestId('text-valign-top')).toHaveAttribute('aria-pressed', 'true')
			await expect(opened.getByTestId('text-valign-bottom')).toHaveAttribute(
				'aria-pressed',
				'false',
			)
			await opened.keyboard.press('Escape')
		}
	})

	test('An alignment survives together with a text box', async ({ page }) => {
		await fresh(page)
		const textBox = { x: 0.1, y: 0.1, w: 0.5, h: 52 / 112 }
		await seed(page, { shapes: [{ ...field, textBox, verticalAlign: 'middle' }] })
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const read = await readShape(opened, 'T')
		expect(read.textBox).toEqual(textBox)
		expect(read.verticalAlign).toBe('middle')
		const gaps = await labelGaps(opened, 'T')
		expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1)
		expect(gaps.frame.h).toBeCloseTo(52, 0)
	})
})

// ---------------------------------------------------------------- pages (change `pages-model`)

/** The keys a document.json writes at its top level (the flat view of `readTtufx` is not one). */
const topLevel = (document: object) => Object.keys(document)

test.describe('The pages of the document travel in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('Saving writes format version 2 with pages', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		await createPage(page)
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.manifest.formatVersion).toBe(2)
		expect(topLevel(read.document)).not.toContain('shapes')
		const pages = read.document.pages ?? []
		expect(pages).toHaveLength(2)
		expect(pages.map((p) => (p.shapes ?? []).map((s) => s.kind))).toEqual([
			['baseStronglyAligned'],
			['crewBar'],
		])
	})

	test('A new document is saved with one page', async ({ page }) => {
		await openEditor(page, '&starter=1')
		expect(await pageNames(page)).toEqual(['Page 1'])
		const read = readTtufx((await saveFile(page)).bytes)
		const pages = read.document.pages ?? []
		expect(pages).toHaveLength(1)
		expect(pages[0]?.name).toBe('Page 1')
		expect((pages[0]?.shapes ?? []).map((s) => s.kind)).toEqual(['baseStronglyAligned'])
		expect(topLevel(read.document)).not.toContain('shapes')
	})

	test('Reopening gives the same pages', async ({ page }) => {
		await seed(page, { shapes: [] })
		await renamePage(page, 'page-0', 'Today')
		await createPage(page, 'Target')
		await createShape(page, 'crewBar', { x: 400, y: 200 })
		await createShape(page, 'crewBar', { x: 400, y: 400 })
		await selectAllShortcut(page)
		await page.keyboard.press(`${await modifier(page)}+g`)
		await createPage(page, 'Later')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		const last = await currentPage(page)
		await reorderPage(page, last, 0)
		const before = await readDocument(page)
		const list = await pageList(page)
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		expect((await pageList(opened)).pages).toEqual(list.pages)
		for (const { id } of list.pages) {
			expect(await pageShapes(opened, id)).toEqual(
				id === list.current ? before.shapes : before.pages?.find((p) => p.id === id)?.shapes,
			)
		}
		const target = list.pages.find((p) => p.name === 'Target')?.id ?? ''
		expect(await pageGroups(opened, target)).toHaveLength(1)
	})

	test('A file opens on its first page', async ({ page }) => {
		await seed(
			page,
			paged(
				[base('A', 100, 100)],
				[
					{ id: 'p2', name: 'Page 2', shapes: [] },
					{ id: 'p3', name: 'Page 3', shapes: [bar('D', undefined, 600, 400, 300, 44)] },
				],
			),
		)
		await switchPage(page, 'p3')
		await click(page, { x: 750, y: 422 })
		await wheel(page, { x: 300, y: 300 }, { y: -100 }, { ctrl: true })
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		expect(await currentPage(opened)).toBe('page-0')
		expect(await selectedIds(opened)).toEqual([])
		expect(await readCamera(opened)).toEqual({ x: 0, y: 0, zoom: 1 })
	})

	test('The current page is not written', async ({ page }) => {
		await seed(
			page,
			paged(
				[base('A', 100, 100)],
				[{ id: 'p2', name: 'Page 2', shapes: [bar('C', undefined, 600, 600, 300, 44)] }],
			),
		)
		const first = await saveFile(page)
		await switchPage(page, 'p2')
		expect(await currentPage(page)).toBe('p2')
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('The settings are written once', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await pressBehaviorSwitch(page, 'grid-toggle')
		const read = readTtufx((await saveFile(page)).bytes)
		expect(read.document.settings?.grid).toBe(true)
		expect(await pageIds(page)).toHaveLength(2)
		for (const p of read.document.pages ?? []) {
			expect(Object.keys(p).sort()).toEqual(['id', 'name', 'shapes'])
		}
	})

	test('A page name from a file is cleaned', async ({ page }) => {
		const file = buildTtufxV2([
			{ id: 'p1', name: '  Plan  ', shapes: [base('A', 100, 100)] },
			{ id: 'p2', name: '', shapes: [] },
		])
		const opened = await openFile(page, file)
		await expect(alert(opened)).toHaveCount(0)
		expect(await pageNames(opened)).toEqual(['Plan', 'Page 2'])
	})

	test('Saving pages is repeatable', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		await createPage(page, 'Second')
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await createPage(page, 'Third')
		expect(await pageIds(page)).toHaveLength(3)
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})

	test('The README describes the pages', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		expect(await pageIds(page)).toHaveLength(2)
		const { readme } = readTtufx((await saveFile(page)).bytes)
		expect(readme.split('\n')[0]).toBe('# TimeToUnfix document')
		expect(readme).toContain('`pages`')
	})
})

test.describe('A version 1 file opens as one page', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('A version 1 file opens as one page', async ({ page }) => {
		const opened = await openFile(page, await realArchive('v1-three-shapes-group.ttufx'))
		const list = await pageList(opened)
		expect(list.pages.map((p) => p.name)).toEqual(['Page 1'])
		expect(list.current).toBe(list.pages[0]?.id)
		const doc = await readDocument(opened)
		expect(doc.shapes.map((s) => s.id)).toEqual(['baseStronglyAligned-0', 'crewBar-1', 'postIt-2'])
		expect(doc.groups?.map((g) => g.id)).toEqual(['group-3'])
	})

	test('A version 1 file is not touched by the open', async ({ page }) => {
		const bytes = await realArchive('v1-three-shapes-group.ttufx')
		const copy = bytes.slice()
		const opened = await openFile(page, bytes)
		expect(await pageNames(opened)).toEqual(['Page 1'])
		expect(Buffer.from(bytes).equals(Buffer.from(copy))).toBe(true)
		expect(await opened.title()).toBe('TimeToUnfix')
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
	})

	test('Saving a migrated file writes version 2', async ({ page }) => {
		const opened = await openFile(page, await realArchive('v1-three-shapes-group.ttufx'))
		const before = await readDocument(opened)
		const saved = await saveFile(opened)
		const read = readTtufx(saved.bytes)
		expect(read.manifest.formatVersion).toBe(2)
		expect(read.document.pages?.map((p) => p.name)).toEqual(['Page 1'])
		const boxes = (shapes: Document['shapes']) =>
			shapes.map((s) => [s.id, s.kind, s.x, s.y, s.w, s.h, s.group ?? null])
		expect(boxes(read.document.pages?.[0]?.shapes ?? [])).toEqual(boxes(before.shapes))
		const again = await openFile(opened, saved.bytes, saved.name)
		expect(await readDocument(again)).toEqual(before)
		expect(await pageNames(again)).toEqual(['Page 1'])
	})

	test('The migration changes nothing else', async ({ page }) => {
		const opened = await openFile(page, await realArchive('v1-everything-else.ttufx'))
		expect(await pageNames(opened)).toEqual(['Page 1'])
		const read = readTtufx((await saveFile(opened)).bytes)
		expect(read.document.language).toBe('fr')
		expect(read.document.description).toBe('A board kept from version 1')
		expect(read.document.nextId).toBe(42)
		expect(read.document.settings).toMatchObject({ grid: true, snap: true, nonOverlap: false })
		expect(read.document.assets).toHaveLength(1)
		expect(Object.keys(read.assets)).toHaveLength(1)
		expect(read.manifest.title).toBe('Version one')
		expect(read.manifest.author).toBe('Ada')
	})

	test('The migration is repeatable', async ({ page }) => {
		const bytes = await realArchive('v1-everything-else.ttufx')
		const first = await openFile(page, bytes)
		const second = await openFile(page, bytes)
		expect(await pageList(second)).toEqual(await pageList(first))
		expect(await readDocument(second)).toEqual(await readDocument(first))
	})

	test('A real archive of the previous version opens', async ({ page }) => {
		for (const name of ['v1-three-shapes-group.ttufx', 'v1-everything-else.ttufx'] as const) {
			const bytes = await realArchive(name)
			const written = readTtufx(bytes)
			expect(written.manifest.formatVersion).toBe(1)
			const opened = await openFile(page, bytes)
			expect(await pageNames(opened)).toEqual(['Page 1'])
			expect((await readDocument(opened)).shapes).toHaveLength(written.document.shapes.length)
		}
	})
})

test.describe('A reader of the format version 1 refuses version 2', () => {
	test('A version 1 reader refuses a version 2 file', async ({ page }) => {
		// The rule is proved at the codec with a reader of the version 1 (`cargo test -p board-file
		// --test pages`); in the application, a version 2 file opens and a version 3 file, newer
		// than this reader, is refused as written by a newer version.
		await fresh(page)
		await seed(page, { shapes: [base('A', 100, 100)] })
		const opened = await openFile(page, buildTtufxV2([{ id: 'p', name: 'Plan', shapes: [] }]))
		expect(await pageNames(opened)).toEqual(['Plan'])
		await openFileRefused(page, buildTtufx({ manifest: manifestOf({ formatVersion: 3 }) }))
		await expect(alert(page)).toContainText('newer version')
	})
})

test.describe('Files that are refused (pages)', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
	})

	const unchanged = async (page: Page) => {
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A'])
		expect(await pageIds(page)).toEqual(['page-0', 'p2'])
		expect(page.context().pages()).toHaveLength(1)
	}

	test('A version 2 document without a page is refused', async ({ page }) => {
		await openFileRefused(page, buildTtufxV2([]))
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A file with two pages of one id is refused', async ({ page }) => {
		await openFileRefused(
			page,
			buildTtufxV2([
				{ id: 'p', name: 'A', shapes: [bar('a', undefined, 0, 0, 300, 44)] },
				{ id: 'p', name: 'B', shapes: [bar('b', undefined, 0, 0, 300, 44)] },
			]),
		)
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A file with one shape id on two pages is refused', async ({ page }) => {
		await openFileRefused(
			page,
			buildTtufxV2([
				{ id: 'p-a', name: 'A', shapes: [base('base-1', 0, 0)] },
				{ id: 'p-b', name: 'B', shapes: [base('base-1', 0, 0)] },
			]),
		)
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A version 2 document with shapes outside its pages is refused', async ({ page }) => {
		await openFileRefused(
			page,
			buildTtufxV2([{ id: 'p', name: 'A', shapes: [] }], {
				shapes: [base('base-1', 0, 0)],
			}),
		)
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})

	test('A version 2 document with groups outside its pages is refused', async ({ page }) => {
		await openFileRefused(
			page,
			buildTtufxV2([{ id: 'p', name: 'A', shapes: [] }], { groups: [{ id: 'g' }] }),
		)
		await expect(alert(page)).toContainText('not a valid document')
		await unchanged(page)
	})
})

// ------------------------------------------ the style of a free shape travels (shapes-core)

test.describe('The style of a free shape travels in the file', () => {
	const STYLE_KEYS = ['stroke', 'strokeWidth', 'dash', 'radius', 'fill', 'noFill']

	test('Flowchart kinds and styles survive a save and reopen', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		const ids: string[] = []
		for (const [kind, label, x, y, width, height] of [
			['shapeStart', 'Begin', 340, 250, 64, 64],
			['shapeStart', 'Again', 340, 460, 64, 64],
			['shapeSubprocess', 'Work', 650, 310, 160, 100],
		] as const) {
			await expect(page.getByTestId(`palette-${kind}`)).toBeVisible()
			const id = await make(page, kind, { x, y })
			ids.push(id)
			await dragShapeBy(page, id, { x: 30, y: 20 })
			const edge = { x: x + 30 + width / 2, y: y + 20 }
			await drag(page, edge, { x: edge.x + 40, y: edge.y })
			await page.keyboard.press('Enter')
			await expect.poll(() => editingId(page)).toBe(id)
			await page.keyboard.type(label)
			await page.keyboard.press('Escape')
			expect((await readShapes(page)).find((shape) => shape.id === id)).toMatchObject({
				kind,
				w: width + 40,
				h: kind === 'shapeStart' ? height + 40 : height,
				x: x + 30 - width / 2,
				text: `::center:: ${label}`,
			})
		}
		const [start, styledStart, subprocess] = ids as [string, string, string]
		await page.getByTestId('shape-stroke').click()
		await page.getByTestId('color-bf3a39').click()
		await page.getByTestId('shape-radius').fill('20')
		await click(page, { x: 390, y: 480 })
		await page.getByTestId('shape-fill').click()
		await page.getByTestId('color-d6edfe').click()
		await page.getByTestId('shape-no-fill').click()

		const before = await readShapes(page)
		for (const key of STYLE_KEYS) {
			expect(before.find((shape) => shape.id === start)).not.toHaveProperty(key)
		}
		expect(before.find((shape) => shape.id === styledStart)).toMatchObject({
			fill: '#d6edfe',
			noFill: true,
		})
		expect(before.find((shape) => shape.id === subprocess)).toMatchObject({
			stroke: '#bf3a39',
			radius: 20,
		})
		const file = await saveFile(page)
		const saved = readTtufx(file.bytes)
		expect(saved.manifest.formatVersion).toBe(2)
		expect(saved.document.shapes).toEqual(
			before.map((shape) => ({ ...shape, parent: shape.parent ?? null })),
		)
		const opened = await openFile(page, file.bytes, file.name)
		expect(await readShapes(opened)).toEqual(before)
		await expect(part(opened, start, 'flowchart-disc')).toHaveAttribute('fill', '#000000')
		await expect(part(opened, start, 'body')).toHaveAttribute('fill', 'none')
		await expect(part(opened, styledStart, 'flowchart-disc')).toHaveAttribute('fill', 'none')
		await expect(part(opened, subprocess, 'subprocess-inset')).toHaveCount(2)
		await expect(part(opened, subprocess, 'body')).toHaveAttribute('rx', '20')
		await click(opened, { x: 442, y: 480 })
		await expect.poll(() => selectedIds(opened)).toEqual([styledStart])
		await opened.getByTestId('shape-no-fill').click()
		await expect(part(opened, styledStart, 'flowchart-disc')).toHaveAttribute('fill', '#d6edfe')
	})

	test('A free shape with no style writes no style field', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'shapeOval', { x: 200, y: 300 })
		await createShape(page, 'shapeRect', { x: 400, y: 300 })
		await createShape(page, 'shapeDiamond', { x: 600, y: 300 })
		await createShape(page, 'shapeTriangle', { x: 800, y: 300 })
		const file = await saveFile(page)
		const saved = readTtufx(file.bytes).document.shapes as unknown as Record<string, unknown>[]
		expect(saved).toHaveLength(4)
		for (const shape of saved)
			for (const key of STYLE_KEYS) expect(shape, key).not.toHaveProperty(key)
	})

	test('A style read from a file survives a save', async ({ page }) => {
		await fresh(page)
		const style = {
			stroke: '#bf3a39',
			fill: '#d6edfe',
			strokeWidth: 5,
			dash: 'dotted',
			radius: 12,
		}
		const bytes = buildTtufx({
			document: {
				shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100, ...style }],
			} as unknown as Document,
		})
		const opened = await openFile(page, bytes)
		expect(await readShape(opened, 'R')).toMatchObject(style)
		const body = part(opened, 'R', 'body')
		await expect(body).toHaveAttribute('stroke', '#bf3a39')
		await expect(body).toHaveAttribute('fill', '#d6edfe')
		await expect(body).toHaveAttribute('stroke-width', '5')
		await expect(body).toHaveAttribute('stroke-dasharray', '5 20')
		await expect(body).toHaveAttribute('rx', '12')
		const file = await saveFile(opened)
		expect(readTtufx(file.bytes).document.shapes[0]).toMatchObject(style)
	})

	test('An unknown dash word is ignored', async ({ page }) => {
		await fresh(page)
		const bytes = buildTtufx({
			document: {
				shapes: [
					{
						id: 'T',
						kind: 'shapeTriangle',
						x: 300,
						y: 300,
						w: 120,
						h: 104,
						dash: 'wavy',
						strokeWidth: -3,
					},
				],
			} as unknown as Document,
		})
		const opened = await openFile(page, bytes)
		expect(await readShape(opened, 'T')).not.toHaveProperty('dash')
		const body = part(opened, 'T', 'body')
		await expect(body).not.toHaveAttribute('stroke-dasharray', /./)
		await expect(body).toHaveAttribute('stroke-width', '3')
		const file = await saveFile(opened)
		expect(readTtufx(file.bytes).document.shapes[0]).not.toHaveProperty('dash')
		expect(readTtufx(file.bytes).document.shapes[0]).not.toHaveProperty('strokeWidth')
	})

	test('No fill travels in the file with the fill it hides', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [{ id: 'O', kind: 'shapeOval', x: 300, y: 300, w: 160, h: 100, fill: '#d6edfe' }],
		})
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-no-fill').click()
		const file = await saveFile(page)
		const saved = readTtufx(file.bytes).document.shapes[0]
		expect(saved).toMatchObject({ noFill: true, fill: '#d6edfe' })
		const opened = await openFile(page, file.bytes, file.name)
		const body = part(opened, 'O', 'body')
		await expect(body).toHaveAttribute('fill', 'none')
		// The outline of the transparent oval, at its left end.
		await click(opened, { x: 302, y: 350 })
		expect(await selectedIds(opened)).toEqual(['O'])
		await opened.getByTestId('shape-no-fill').click()
		await expect(body).toHaveAttribute('fill', '#d6edfe')
	})

	test('A rectangle with no radius field takes the default radius', async ({ page }) => {
		await fresh(page)
		const bytes = buildTtufx({
			document: {
				shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 }],
			} as unknown as Document,
		})
		const opened = await openFile(page, bytes)
		const body = part(opened, 'R', 'body')
		await expect(body).toHaveAttribute('rx', '4')
		await expect(body).toHaveAttribute('ry', '4')
		const file = await saveFile(opened)
		expect(readTtufx(file.bytes).document.shapes[0]).not.toHaveProperty('radius')
	})
})

test.describe('A connector travels in the file', () => {
	type EndRead = { x: number; y: number; shape?: string; anchor?: string }
	type Joint = { from: EndRead; to: EndRead; route: string; points: [number, number][] }
	const jointOf = async (page: Page, id: string) =>
		((await shapeOf(page, id)) as unknown as { connector: Joint }).connector
	const fileShapes = (doc: unknown) =>
		(doc as { pages: { shapes: (Record<string, unknown> & { id: string })[] }[] }).pages[0]
			?.shapes ?? []
	const CLEAR = 'TimeToUnfix'

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A connector survives a save and an open', async ({ page }) => {
		await seed(page, {
			shapes: [
				box160('A', 100, 100),
				box160('B', 400, 300),
				joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
				joint('s', { x: 300, y: 600 }, { x: 500, y: 700 }, 'straight'),
			],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		const before = await Promise.all(['k', 's'].map((id) => shapeOf(page, id)))
		const saved = await saveOf(page)
		const opened = await openOf(page, saved.bytes, saved.name)
		expect(await Promise.all(['k', 's'].map((id) => shapeOf(opened, id)))).toEqual(before)
		await dragOf(opened, { x: 480, y: 350 }, { x: 480, y: 450 })
		expect((await jointOf(opened, 'k')).to).toMatchObject({ shape: 'B', x: 400, y: 450 })
	})

	test('A connector is written with its ends and its route', async ({ page }) => {
		await seed(page, {
			shapes: [
				box160('shape-1', 100, 100),
				joint('k', { shape: 'shape-1', anchor: 'right' }, { x: 500, y: 400 }),
			],
		})
		const file = ttufxRead((await saveOf(page)).bytes)
		const shapes = fileShapes(file.document)
		const k = shapes.find((s) => s.id === 'k') as unknown as { kind: string; connector: Joint }
		expect(k.kind).toBe('connector')
		expect(k.connector.from).toEqual({ x: 260, y: 150, shape: 'shape-1', anchor: 'right' })
		expect(k.connector.to).toEqual({ x: 500, y: 400 })
		expect(k.connector.route).toBe('elbow')
		expect(k.connector.points).toEqual([
			[260, 150],
			[500, 150],
			[500, 400],
		])
		for (const s of shapes.filter((x) => x.id !== 'k')) expect(s.connector).toBeUndefined()
	})

	test('An attachment to a missing element opens as a free end', async ({ page }) => {
		const k = joint('k', { shape: 'A', anchor: 'right' }, { x: 0, y: 0 })
		k.connector.to = { x: 480, y: 300, shape: 'crew-9', anchor: 'left' }
		const opened = await openOf(page, ttufxOf({ document: { shapes: [box160('A', 100, 100), k] } }))
		expect((await jointOf(opened, 'k')).to).toEqual({ x: 480, y: 300 })
		expect(await historyOf(opened)).toMatchObject({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe(CLEAR)
	})

	test('An attachment to a shape of another page opens as a free end', async ({ page }) => {
		const k = joint('k', { shape: 'A', anchor: 'right' }, { x: 0, y: 0 })
		k.connector.to = { x: 700, y: 600, shape: 'C', anchor: 'top' }
		const opened = await openOf(
			page,
			buildTtufxV2([
				{ id: 'page-0', name: 'Page 1', shapes: [box160('A', 100, 100), k] },
				{ id: 'page-5', name: 'Page 2', shapes: [bar('C', undefined, 600, 600, 300, 44)] },
			]),
		)
		expect((await jointOf(opened, 'k')).to).toEqual({ x: 700, y: 600 })
	})

	test('An attachment to a kind that cannot be attached opens as a free end', async ({ page }) => {
		const face = { id: 'V', kind: 'avatar', x: 600, y: 100, w: 40, h: 40 }
		const k = joint('k', { shape: 'A', anchor: 'right' }, { x: 0, y: 0 })
		k.connector.to = { x: 600, y: 120, shape: 'V', anchor: 'left' }
		const opened = await openOf(
			page,
			ttufxOf({ document: { shapes: [box160('A', 100, 100), face, k] } }),
		)
		expect((await jointOf(opened, 'k')).to).toEqual({ x: 600, y: 120 })
		expect(await shapeOf(opened, 'V')).toEqual(face)
	})

	test('An unknown route opens as elbow', async ({ page }) => {
		const k = joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' })
		;(k.connector as unknown as { route: string }).route = 'curved'
		const opened = await openOf(
			page,
			ttufxOf({ document: { shapes: [box160('A', 100, 100), box160('B', 400, 300), k] } }),
		)
		expect(await routeOf(opened, 'k')).toEqual([
			{ x: 260, y: 150 },
			{ x: 330, y: 150 },
			{ x: 330, y: 350 },
			{ x: 400, y: 350 },
		])
		const file = ttufxRead((await saveOf(opened)).bytes)
		const saved = fileShapes(file.document).find((s) => s.id === 'k') as unknown as {
			connector: Joint
		}
		expect(saved.connector.route).toBe('elbow')
	})

	test('The route of an opened connector is computed again', async ({ page }) => {
		const k = joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' })
		k.connector.points = [
			[0, 0],
			[10, 10],
		]
		const opened = await openOf(
			page,
			ttufxOf({ document: { shapes: [box160('A', 100, 100), box160('B', 400, 300), k] } }),
		)
		expect(await routeOf(opened, 'k')).toEqual([
			{ x: 260, y: 150 },
			{ x: 330, y: 150 },
			{ x: 330, y: 350 },
			{ x: 400, y: 350 },
		])
	})

	test('A file without connectors is written as before', async ({ page }) => {
		await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'))
		await seed(page, { shapes: [box160('A', 100, 100), postIt('P', 400, 100)] })
		const first = await saveOf(page)
		const second = await saveOf(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
		for (const s of fileShapes(ttufxRead(first.bytes).document)) expect(s.connector).toBeUndefined()
		expect(await shapesOf(page)).toHaveLength(2)
	})

	/** Opens a palette of the connector style bar and presses one of its entries. */
	const choose = async (page: Page, trigger: string, entry: string) => {
		await page.getByTestId(trigger).click()
		await page.getByTestId(entry).click()
	}

	test('The heads and the curve are written in the file', async ({ page }) => {
		await seed(page, {
			shapes: [
				box160('A', 100, 100),
				box160('B', 380, 260),
				joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
		await choose(page, 'connector-start-head', 'head-circle')
		await choose(page, 'connector-end-head', 'head-none')
		await choose(page, 'connector-route', 'route-curve')
		const file = ttufxRead((await saveOf(page)).bytes)
		const k = fileShapes(file.document).find((s) => s.id === 'k') as unknown as {
			connector: Joint & { startHead?: string; endHead?: string }
		}
		expect(k.connector.startHead).toBe('circle')
		expect(k.connector.endHead).toBe('none')
		expect(k.connector.route).toBe('curve')
		expect(k.connector.points).toEqual([
			[260, 150],
			[360, 150],
			[280, 310],
			[380, 310],
		])
	})

	test('A connector with the default heads writes no head field', async ({ page }) => {
		await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'))
		await seed(page, {
			shapes: [box160('A', 100, 100)],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 180, y: 150 })
		const handle = await toScreenOf(page, { x: 274, y: 150 })
		const target = await toScreenOf(page, { x: 600, y: 400 })
		await page.mouse.move(handle.x, handle.y)
		await page.mouse.down()
		await page.mouse.move(target.x, target.y, { steps: 12 })
		await page.mouse.up()
		const shapes = await shapesOf(page)
		expect(shapes.filter((s) => s.kind === 'connector')).toHaveLength(1)
		const first = await saveOf(page)
		const second = await saveOf(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
		const written = fileShapes(ttufxRead(first.bytes).document).find(
			(s) => s.kind === 'connector',
		) as unknown as { connector: Record<string, unknown> }
		expect(written.connector).not.toHaveProperty('startHead')
		expect(written.connector).not.toHaveProperty('endHead')
	})

	test('An unknown head opens as the default', async ({ page }) => {
		const k = joint('k', { x: 300, y: 300 }, { x: 500, y: 300 })
		;(k.connector as unknown as Record<string, unknown>).startHead = 'star'
		;(k.connector as unknown as Record<string, unknown>).endHead = 7
		const opened = await openOf(page, ttufxOf({ document: { shapes: [k] } }))
		const heads = (end: string) => opened.locator(`[data-shape-id="k"] [data-part="head-${end}"]`)
		await expect(heads('end')).toHaveCount(1)
		await expect(heads('end')).toHaveAttribute('data-head', 'arrow')
		await expect(heads('start')).toHaveCount(0)
		expect(await opened.title()).toBe(CLEAR)
		const saved = fileShapes(ttufxRead((await saveOf(opened)).bytes).document).find(
			(s) => s.id === 'k',
		) as unknown as { connector: Record<string, unknown> }
		expect(saved.connector).not.toHaveProperty('startHead')
		expect(saved.connector).not.toHaveProperty('endHead')
	})
})

test.describe('The label of a connector travels in the file', () => {
	type Label = {
		text?: string
		textColor?: string
		connector: { labelAt?: number; points: [number, number][] }
	}
	const labelOf = async (page: Page, id: string) => (await shapeOf(page, id)) as unknown as Label
	const fileShapes = (doc: unknown) =>
		(doc as { pages: { shapes: (Record<string, unknown> & { id: string })[] }[] }).pages[0]
			?.shapes ?? []
	/** Two rectangles joined by `k`, its label "Yes" in Red at 0.25 unless told otherwise. */
	const labelled = (labelAt: number | null = 0.25, color: string | null = '#bf3a39') => {
		const k = joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' })
		return {
			shapes: [
				box160('A', 100, 100),
				box160('B', 400, 300),
				{
					...k,
					text: '::center:: Yes',
					...(color ? { textColor: color } : {}),
					connector: { ...k.connector, ...(labelAt === null ? {} : { labelAt }) },
				},
			],
			settings: { nonOverlap: false, guides: false },
		} as Document
	}
	/** The field of the drawn label of `id`, its centre in document units. */
	const fieldCentre = async (page: Page, id: string) => {
		const box = await page.locator(`[data-shape-id="${id}"] [data-part="label"]`).boundingBox()
		const board = await page.getByTestId('board').boundingBox()
		const camera = await page.evaluate(() => window.__e2e?.readCamera())
		if (!box || !board || !camera) throw new Error('no label drawn')
		return {
			x: (box.x + box.width / 2 - board.x) / camera.zoom + camera.x,
			y: (box.y + box.height / 2 - board.y) / camera.zoom + camera.y,
		}
	}
	/** The point at the fraction `t` of the length of a polyline. */
	const along = (points: [number, number][], t: number) => {
		const lengths = points.slice(1).map((p, i) => {
			const q = points[i] ?? p
			return Math.hypot(p[0] - q[0], p[1] - q[1])
		})
		let target = t * lengths.reduce((a, b) => a + b, 0)
		for (const [i, length] of lengths.entries()) {
			const [a, b] = [points[i], points[i + 1]]
			if (!a || !b) break
			if (target <= length) {
				const u = length === 0 ? 0 : target / length
				return { x: a[0] + u * (b[0] - a[0]), y: a[1] + u * (b[1] - a[1]) }
			}
			target -= length
		}
		const last = points[points.length - 1] ?? [0, 0]
		return { x: last[0], y: last[1] }
	}

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A label survives a save and an open', async ({ page }) => {
		await seed(page, labelled())
		const saved = await saveOf(page)
		const opened = await openOf(page, saved.bytes, saved.name)
		const k = await labelOf(opened, 'k')
		expect(k.text).toBe('::center:: Yes')
		expect(k.textColor).toBe('#bf3a39')
		expect(k.connector.labelAt).toBe(0.25)
		await expect(opened.getByTestId('text-k')).toHaveAttribute('data-text-color', '#bf3a39')
		const at = await fieldCentre(opened, 'k')
		const want = along(k.connector.points, 0.25)
		expect(Math.abs(at.x - want.x)).toBeLessThanOrEqual(0.5)
		expect(Math.abs(at.y - want.y)).toBeLessThanOrEqual(0.5)
		expect(
			await opened.locator('[data-shape-id="k"] [data-part="line"]').getAttribute('mask'),
		).not.toBeNull()
	})

	test('A label is written with its text and its fraction', async ({ page }) => {
		await seed(page, labelled())
		const k = fileShapes(ttufxRead((await saveOf(page)).bytes).document).find(
			(s) => s.id === 'k',
		) as unknown as Label
		expect(k.text?.replace(/^::center::\s*/, '')).toBe('Yes')
		expect(k.textColor).toBe('#bf3a39')
		expect(k.connector.labelAt).toBe(0.25)
	})

	test('A label in the middle writes no fraction', async ({ page }) => {
		// The time is fixed before the page starts, so that a save is a function of the document.
		await fresh(page)
		await seed(page, labelled(null, null))
		const first = await saveOf(page)
		const second = await saveOf(page)
		expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true)
		const k = fileShapes(ttufxRead(first.bytes).document).find(
			(s) => s.id === 'k',
		) as unknown as Label
		expect(k.text).toBe('::center:: Yes')
		expect('labelAt' in k.connector).toBe(false)
	})

	test('A connector with no label writes no text', async ({ page }) => {
		await seed(page, {
			shapes: [
				box160('A', 100, 100),
				box160('B', 400, 300),
				joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
		} as Document)
		const k = fileShapes(ttufxRead((await saveOf(page)).bytes).document).find(
			(s) => s.id === 'k',
		) as unknown as Label
		expect('text' in k).toBe(false)
		expect('textColor' in k).toBe(false)
		expect('labelAt' in k.connector).toBe(false)
	})

	test('A fraction that cannot be read opens in the middle', async ({ page }) => {
		const half = joint('k', { x: 100, y: 100 }, { x: 300, y: 100 }, 'straight')
		const seven = joint('m', { x: 100, y: 300 }, { x: 300, y: 300 }, 'straight')
		const opened = await openOf(
			page,
			ttufxOf({
				document: {
					shapes: [
						{
							...half,
							text: '::center:: Yes',
							// A word where a number is expected: the file is written by hand.
							connector: { ...half.connector, labelAt: 'half' as unknown as number },
						},
						{ ...seven, text: '::center:: No', connector: { ...seven.connector, labelAt: 7 } },
					],
				},
			}),
		)
		expect(await historyOf(opened)).toMatchObject({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
		const k = await fieldCentre(opened, 'k')
		expect(Math.abs(k.x - 200)).toBeLessThanOrEqual(0.5)
		expect(Math.abs(k.y - 100)).toBeLessThanOrEqual(0.5)
		const m = await fieldCentre(opened, 'm')
		expect(Math.abs(m.x - 300)).toBeLessThanOrEqual(0.5)
		expect(Math.abs(m.y - 300)).toBeLessThanOrEqual(0.5)
		expect((await labelOf(opened, 'm')).connector.labelAt).toBe(1)
	})
})

test.describe('The frames and the frame ratio travel in the file', () => {
	/** A frame created by a click at the document point (500, 300), with the camera at 100 %. */
	async function createFrame(page: Page): Promise<void> {
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
	}

	test('A frame survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300)],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await drag(page, { x: 1, y: 200 }, { x: 101, y: 200 })
		const before = framesOf(await readShapes(page))
		const opened = await openFile(page, (await saveFile(page)).bytes)
		const shapes = await readShapes(opened)
		expect(framesOf(shapes)).toEqual(before)
		expect(shapes[0]?.kind).toBe('frame')
		expect((await readFrames(opened)).map((f) => f.name)).toEqual(['Intro'])
	})

	test('A frame writes its kind, its box and its name only', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [frame({ id: 'F', x: 10, y: 20, name: 'Intro' })] })
		const { document, manifest } = readTtufx((await saveFile(page)).bytes)
		const [written] = document.shapes as unknown as Record<string, unknown>[]
		expect(written).toMatchObject({ kind: 'frame', x: 10, y: 20, w: 1280, h: 720, name: 'Intro' })
		for (const key of ['text', 'fill', 'angle', 'stroke', 'strokeWidth', 'dash', 'radius'])
			expect(written, key).not.toHaveProperty(key)
		expect(written?.parent ?? null).toBeNull()
		expect(manifest.formatVersion).toBe(2)
	})

	test('The 4:3 ratio survives a save and an open', async ({ page }) => {
		await fresh(page)
		await chooseFrameRatio(page, '4:3')
		const opened = await openFile(page, (await saveFile(page)).bytes)
		await openProperties(opened)
		await expect(propertiesFrameRatio(opened)).toHaveValue('4:3')
		await opened.keyboard.press('Escape')
		await createFrame(opened)
		expect(framesOf(await readShapes(opened))[0]).toMatchObject({ w: 960, h: 720 })
	})

	test('A 16:9 document writes no ratio', async ({ page }) => {
		await fresh(page)
		await createFrame(page)
		const { document } = readTtufx((await saveFile(page)).bytes)
		expect(document.settings).not.toHaveProperty('frameRatio')
	})

	test('A file without the ratio opens in 16:9', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [], settings: { nonOverlap: true } } }),
		)
		await openProperties(opened)
		await expect(propertiesFrameRatio(opened)).toHaveValue('16:9')
		await opened.keyboard.press('Escape')
		await createFrame(opened)
		expect(framesOf(await readShapes(opened))[0]).toMatchObject({ w: 1280, h: 720 })
	})

	test('An unknown ratio reads as 16:9', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [],
					settings: { nonOverlap: true, frameRatio: '21:9' },
				} as unknown as Document,
			}),
		)
		await expect(opened.getByRole('alert')).toHaveCount(0)
		await openProperties(opened)
		await expect(propertiesFrameRatio(opened)).toHaveValue('16:9')
		await opened.keyboard.press('Escape')
		const { document } = readTtufx((await saveFile(opened)).bytes)
		expect(document.settings).not.toHaveProperty('frameRatio')
	})

	test('The height of a frame is fitted when the file is opened', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [{ id: 'F', kind: 'frame', x: 40, y: 60, w: 1280, h: 500, name: 'Intro' }],
				},
			}),
		)
		expect((await readShapes(opened))[0]).toMatchObject({ x: 40, y: 60, w: 1280, h: 720 })
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		expect(await opened.title()).not.toContain('•')
	})

	test('A frame with no name opens unnamed', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(
			page,
			buildTtufx({
				document: { shapes: [{ id: 'F', kind: 'frame', x: 0, y: 0, w: 1280, h: 720 }] },
			}),
		)
		const [drawn] = await readFrames(opened)
		expect(drawn?.name).toBeNull()
		await setCamera(opened, { x: -200, y: -50, zoom: 1 })
		await click(opened, { x: 2, y: 300 })
		expect(await selectedIds(opened)).toEqual(['F'])
	})

	test('Saving frames is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				frame({ id: 'G', x: 2000, y: 0, name: 'Detail' }),
			],
			settings: { nonOverlap: true, frameRatio: '4:3' },
		})
		const first = (await saveFile(page)).bytes
		const second = (await saveFile(page)).bytes
		expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true)
	})
})

test.describe('The order of the slides and the transition travel in the file', () => {
	/** A frame of 320 by 180 at (x, 100), named after its id. */
	const slide = (id: string, x: number) => frame({ id, x, y: 100, w: 320, h: 180, name: id })

	/** "A" and "B" on the first page, "C" on the second. */
	const PAGES = [
		{ id: 'page-0', name: 'Page 1', shapes: [slide('A', 100), slide('B', 500)] },
		{ id: 'p2', name: 'Page 2', shapes: [slide('C', 100)] },
	]

	/** The same document, seeded: the first page current. */
	const seeded = (rest: Partial<Document> = {}): Document => ({
		nextId: 100,
		shapes: PAGES[0]?.shapes ?? [],
		pages: [
			{ id: 'page-0', name: 'Page 1', shapes: [] },
			{ id: 'p2', name: 'Page 2', shapes: PAGES[1]?.shapes ?? [] },
		],
		...rest,
	})

	const radio = (page: Page, name: 'Animated' | 'Cut') =>
		page.getByRole('radio', { name, exact: true })

	test('Save and open keep the order of the slides', async ({ page }) => {
		await fresh(page)
		await seed(page, seeded())
		await openPanel(page)
		await slideButton(page, 'C', 'up').click()
		await slideButton(page, 'C', 'up').click()
		expect(await slideNames(page)).toEqual(['C', 'A', 'B'])
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes)
		await openPanel(opened)
		expect(await slideNames(opened)).toEqual(['C', 'A', 'B'])
	})

	test('The order is written as a list of frame ids', async ({ page }) => {
		await fresh(page)
		await seed(page, seeded({ presentation: ['C', 'A', 'B'] }))
		const json = readTtufx((await saveFile(page)).bytes).document as unknown as Record<
			string,
			unknown
		>
		expect(json.presentation).toEqual(['C', 'A', 'B'])
		for (const p of json.pages as Record<string, unknown>[]) {
			expect(p).not.toHaveProperty('presentation')
		}
	})

	test('A document without a frame writes no presentation', async ({ page }) => {
		await fresh(page)
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const json = readTtufx((await saveFile(page)).bytes).document as unknown as Record<
			string,
			unknown
		>
		expect(json).not.toHaveProperty('presentation')
		expect(json.settings).not.toHaveProperty('transition')
	})

	test('A file without the order opens in the default order', async ({ page }) => {
		await fresh(page)
		const opened = await openFile(page, buildTtufxV2(PAGES, { nextId: 100 }))
		await openPanel(opened)
		expect(await slideNames(opened)).toEqual(['A', 'B', 'C'])
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('An order that names unknown ids is cleaned', async ({ page }) => {
		await fresh(page)
		const file = buildTtufxV2(
			[
				{
					id: 'page-0',
					name: 'Page 1',
					shapes: [slide('A', 100), slide('B', 500), bar('K', undefined, 100, 400, 300, 44)],
				},
			],
			{ nextId: 100, presentation: ['B', 'zz', 'K', 'B'] },
		)
		const opened = await openFile(page, file)
		await expect(alert(opened)).toHaveCount(0)
		await openPanel(opened)
		expect(await slideNames(opened)).toEqual(['B', 'A'])
		expect(await readSequence(opened)).toEqual(['B', 'A'])
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('The cut transition survives a save and an open', async ({ page }) => {
		await fresh(page)
		await seed(page, seeded())
		await openPanel(page)
		await radio(page, 'Cut').click()
		const saved = await saveFile(page)
		const json = readTtufx(saved.bytes).document as unknown as Record<string, unknown>
		expect((json.settings as Record<string, unknown>).transition).toBe('cut')
		const opened = await openFile(page, saved.bytes)
		await openPanel(opened)
		await expect(radio(opened, 'Cut')).toBeChecked()
	})

	test('An unknown transition reads as animated', async ({ page }) => {
		await fresh(page)
		const file = buildTtufxV2(PAGES, {
			nextId: 100,
			settings: { nonOverlap: true, transition: 'fade' },
		})
		const opened = await openFile(page, file)
		await expect(alert(opened)).toHaveCount(0)
		await openPanel(opened)
		await expect(radio(opened, 'Animated')).toBeChecked()
		const json = readTtufx((await saveFile(opened)).bytes).document as unknown as Record<
			string,
			unknown
		>
		expect(json.settings).not.toHaveProperty('transition')
	})

	test('Saving the presentation is repeatable', async ({ page }) => {
		await fresh(page)
		await seed(page, seeded({ settings: { nonOverlap: true, transition: 'cut' } }))
		const first = (await saveFile(page)).bytes
		await switchPage(page, 'p2')
		expect(await currentPage(page)).toBe('p2')
		const second = (await saveFile(page)).bytes
		expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true)
	})
})

test.describe('The document colors and their references travel in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	/** Selects the shape `id` by a press on its centre. */
	async function selectShape(page: Page, id: string): Promise<void> {
		const s = await readShape(page, id)
		await click(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
		expect(await selectedIds(page)).toEqual([id])
	}

	/** Opens the picker `trigger` of the selection and presses the swatch of `slot`. */
	async function chooseSlot(page: Page, trigger: string, slot: number): Promise<void> {
		await page.getByTestId(trigger).click()
		await page.getByTestId(`doc-color-${slot}`).click()
		await expect(page.getByTestId('color-palette')).toHaveCount(0)
	}

	const rgb = (hex: string) => {
		const v = hex.replace('#', '')
		const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(v.slice(i, i + 2), 16))
		return `rgb(${r}, ${g}, ${b})`
	}

	test('Save and open keep the slots and the references', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200, 'Plan'), box160('R', 500, 100)],
		})
		await setDocumentColors(page, [
			{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
			{ slot: 4, hex: '#c0392b' },
		])
		await selectShape(page, 'P')
		await chooseSlot(page, 'text-color', 1)
		await selectShape(page, 'R')
		await chooseSlot(page, 'shape-stroke', 4)
		const opened = await openFile(page, (await saveFile(page)).bytes)
		await openProperties(opened)
		await expectSlots(opened, { 1: { hex: '#0a7f5c', name: 'Brand' }, 4: { hex: '#c0392b' } })
		await pressEscape(opened)
		await expect.poll(() => textColorOf(opened, 'P')).toBe(rgb('#0a7f5c'))
		await expect(part(opened, 'R', 'body')).toHaveAttribute('stroke', '#c0392b')
		await setDocumentColors(opened, [{ slot: 1, hex: '#aa3300' }])
		await expect.poll(() => textColorOf(opened, 'P')).toBe(rgb('#aa3300'))
	})

	test('The slots and the references are written in document.json', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Plan')] })
		await setDocumentColors(page, [
			{ slot: 4, hex: '#c0392b' },
			{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
		])
		await selectShape(page, 'P')
		await chooseSlot(page, 'text-color', 1)
		const { document } = readTtufx((await saveFile(page)).bytes)
		expect(document.documentColors).toEqual([
			{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
			{ slot: 4, hex: '#c0392b' },
		])
		const note = document.shapes.find((s) => s.id === 'P')
		expect(note).toMatchObject({ textColor: '#0a7f5c', colorRefs: { textColor: 1 } })
	})

	test('A document with no document color writes no field', async ({ page }) => {
		await seed(page, { shapes: [box160('R', 500, 100)] })
		await selectShape(page, 'R')
		await page.getByTestId('shape-stroke').click()
		await page.getByTestId('color-bf3a39').click()
		const { document } = readTtufx((await saveFile(page)).bytes)
		expect(document).not.toHaveProperty('documentColors')
		expect(document.shapes[0]).toMatchObject({ stroke: '#bf3a39' })
		expect(document.shapes[0]).not.toHaveProperty('colorRefs')
	})

	test('An older file opens with empty slots', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [postIt('P', 100, 100, 200, 200, 'Plan')] } }),
		)
		await openProperties(opened)
		await expectSlots(opened, {})
		await pressEscape(opened)
		await selectShape(opened, 'P')
		await opened.getByTestId('text-color').click()
		await expect(opened.getByTestId('color-palette')).toBeVisible()
		await expect(opened.locator('[data-testid^="doc-color-"]')).toHaveCount(0)
		await pressEscape(opened)
		const { document } = readTtufx((await saveFile(opened)).bytes)
		expect(document).not.toHaveProperty('documentColors')
	})

	test('Unreadable document colors are dropped', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({
				document: JSON.stringify({
					shapes: [
						{
							...postIt('P', 100, 100, 200, 200, 'Plan'),
							textColor: '#abcdef',
							colorRefs: { textColor: 9 },
						},
					],
					documentColors: [
						{ slot: 7, hex: '#112233' },
						{ slot: 2, hex: 'blue' },
						{ slot: 3, hex: '#ABCDEF' },
						{ slot: 3, hex: '#000000' },
					],
				}),
			}),
		)
		await expect(alert(opened)).toHaveCount(0)
		await openProperties(opened)
		await expectSlots(opened, { 3: { hex: '#abcdef' } })
		await pressEscape(opened)
		expect(await readShape(opened, 'P')).not.toHaveProperty('colorRefs')
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('A reference that does not match its slot is dropped on open', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						{
							...postIt('P', 100, 100, 200, 200, 'Plan'),
							textColor: '#aa3300',
							colorRefs: { textColor: 2 },
						},
						{ ...box160('R', 500, 100), stroke: '#336699', colorRefs: { stroke: 5 } },
					],
					documentColors: [{ slot: 2, hex: '#336699' }],
				},
			}),
		)
		await expect.poll(() => textColorOf(opened, 'P')).toBe(rgb('#aa3300'))
		expect((await readHistory(opened)).undo).toBe(0)
		expect(await opened.title()).toBe('TimeToUnfix')
		const { document } = readTtufx((await saveFile(opened)).bytes)
		for (const s of document.shapes) expect(s, s.id).not.toHaveProperty('colorRefs')
	})

	test('Saving document colors is repeatable', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...postIt('P', 100, 100, 200, 200, 'Plan'),
					textColor: '#0a7f5c',
					colorRefs: { textColor: 1 },
				},
				{ ...box160('R', 500, 100), stroke: '#c0392b', colorRefs: { stroke: 4 } },
				{ ...turf('T', 100, 500, 393, 112), iconFill: '#0a7f5c', colorRefs: { iconFill: 1 } },
			],
			documentColors: [
				{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
				{ slot: 4, hex: '#c0392b' },
			],
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true)
		expect(readTtufx(first.bytes).document.documentColors).toHaveLength(2)
	})
})

test.describe('The background color of a page travels in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('Save and open keep the backgrounds of the pages', async ({ page }) => {
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		await chooseBackground(page, 'Page 1', 'Light red')
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2'])
		let dialog = await openBackgroundDialog(page, 'Page 2')
		await dialog.getByTestId('doc-color-2').click()
		await expect(dialog).toBeHidden()
		await pageCreateRow(page).click()
		await expect.poll(() => pageNames(page)).toEqual(['Page 1', 'Page 2', 'Page 3'])
		dialog = await openBackgroundDialog(page, 'Page 3')
		await dialog.getByTestId('page-background-default').click()
		await expect(dialog).toBeHidden()
		await pressEscape(page)
		const [first, second, third] = await pageIds(page)
		await switchPage(page, first ?? '')
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		await expect.poll(() => boardBackground(opened)).toBe('#ffe2df')
		await switchPage(opened, second ?? '')
		await expect.poll(() => boardBackground(opened)).toBe('#336699')
		dialog = await openBackgroundDialog(opened, 'Page 2')
		await expect(dialog.getByTestId('doc-color-2')).toHaveAttribute('aria-pressed', 'true')
		await pressEscape(opened)
		await pressEscape(opened)
		await switchPage(opened, third ?? '')
		await expect.poll(() => boardBackground(opened)).toBe('#f2f2f2')
	})

	test('The background is written in the page', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		let dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-hex').fill('#d6edfe')
		await dialog.getByTestId('page-background-hex').press('Enter')
		await expect(dialog).toBeHidden()
		dialog = await openBackgroundDialog(page, 'Page 2')
		await dialog.getByTestId('doc-color-2').click()
		await expect(dialog).toBeHidden()
		await pressEscape(page)
		const json = readTtufx((await saveFile(page)).bytes).document as unknown as {
			pages: Record<string, unknown>[]
		} & Record<string, unknown>
		expect(json.pages[0]?.background).toBe('#d6edfe')
		expect(json.pages[0]).not.toHaveProperty('backgroundRef')
		expect(json.pages[1]?.background).toBe('#336699')
		expect(json.pages[1]?.backgroundRef).toBe(2)
		expect(json).not.toHaveProperty('background')
		expect(json).not.toHaveProperty('backgroundRef')
	})

	test('The default background writes nothing', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		let dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-hex').fill('#d6edfe')
		await dialog.getByTestId('page-background-hex').press('Enter')
		await expect(dialog).toBeHidden()
		dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-default').click()
		await expect(dialog).toBeHidden()
		await pressEscape(page)
		const text = JSON.stringify(readTtufx((await saveFile(page)).bytes).document)
		expect(text).not.toContain('"background"')
		expect(text).not.toContain('backgroundRef')
	})

	test('An older file opens with the default background', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufxV2([
				{ id: 'p1', name: 'Page 1', shapes: [base('A', 100, 100)] },
				{ id: 'p2', name: 'Page 2', shapes: [] },
			]),
		)
		await expect.poll(() => boardBackground(opened)).toBe('#f2f2f2')
		await switchPage(opened, 'p2')
		await expect.poll(() => boardBackground(opened)).toBe('#f2f2f2')
		expect(await opened.title()).toBe('TimeToUnfix')
		const text = JSON.stringify(readTtufx((await saveFile(opened)).bytes).document)
		expect(text).not.toContain('"background"')
	})

	test('Unreadable backgrounds read as the default', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufxV2([
				{ id: 'p1', name: 'Page 1', shapes: [], background: 'blue' },
				{ id: 'p2', name: 'Page 2', shapes: [], background: 5 },
				{ id: 'p3', name: 'Page 3', shapes: [], background: '#D6EDFE', backgroundRef: 9 },
				{ id: 'p4', name: 'Page 4', shapes: [], background: '#f2f2f2' },
			]),
		)
		await expect(alert(opened)).toHaveCount(0)
		expect(await pageBackgrounds(opened)).toEqual({
			p1: {},
			p2: {},
			p3: { background: '#d6edfe' },
			p4: {},
		})
		await expect.poll(() => boardBackground(opened)).toBe('#f2f2f2')
		await switchPage(opened, 'p3')
		await expect.poll(() => boardBackground(opened)).toBe('#d6edfe')
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('A background reference that does not match its slot is dropped on open', async ({
		page,
	}) => {
		const opened = await openFile(
			page,
			buildTtufxV2(
				[
					{ id: 'p1', name: 'Page 1', shapes: [], background: '#aa3300', backgroundRef: 2 },
					{ id: 'p2', name: 'Page 2', shapes: [], background: '#d6edfe', backgroundRef: 5 },
				],
				{ documentColors: [{ slot: 2, hex: '#336699' }] },
			),
		)
		await expect.poll(() => boardBackground(opened)).toBe('#aa3300')
		await switchPage(opened, 'p2')
		await expect.poll(() => boardBackground(opened)).toBe('#d6edfe')
		expect((await readHistory(opened)).undo).toBe(0)
		expect(await opened.title()).toBe('TimeToUnfix')
		const text = JSON.stringify(readTtufx((await saveFile(opened)).bytes).document)
		expect(text).not.toContain('backgroundRef')
	})

	test('A background that references a grey slot is kept', async ({ page }) => {
		await setDocumentColors(page, [{ slot: 1, hex: '#f2f2f2' }])
		let dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('doc-color-1').click()
		await expect(dialog).toBeHidden()
		await pressEscape(page)
		const saved = await saveFile(page)
		const json = readTtufx(saved.bytes).document as unknown as { pages: Record<string, unknown>[] }
		expect(json.pages[0]?.background).toBe('#f2f2f2')
		expect(json.pages[0]?.backgroundRef).toBe(1)
		const opened = await openFile(page, saved.bytes, saved.name)
		dialog = await openBackgroundDialog(opened, 'Page 1')
		await expect(dialog.getByTestId('doc-color-1')).toHaveAttribute('aria-pressed', 'true')
	})

	test('Saving backgrounds is repeatable', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds(
				[base('A', 100, 100)],
				[
					{ id: 'p2', name: 'Page 2', shapes: [] },
					{ id: 'p3', name: 'Page 3', shapes: [] },
				],
				['#d6edfe', '#336699', '#ffe2df'],
				{ documentColors: [{ slot: 2, hex: '#336699' }] },
			),
		)
		const seeded = await readDocument(page)
		await seed(page, {
			...seeded,
			pages: (seeded.pages ?? []).map((p) => (p.id === 'p2' ? { ...p, backgroundRef: 2 } : p)),
		})
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true)
		expect(readTtufx(first.bytes).document.pages?.[1]?.backgroundRef).toBe(2)
	})
})

test.describe('The tool set of a page travels in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('Save and open keep the tool sets of the pages', async ({ page }) => {
		await seed(page, pagesNamed(['Page 1', 'Page 2']))
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await setTools(
			page,
			'Page 2',
			[
				['unfix', 'participants'],
				['common', 'participants'],
			],
			false,
		)
		expect(await currentPage(page)).toBe('p1')
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		await expect(opened.getByTestId('palette-group-crew')).toBeVisible()
		await expect(opened.getByTestId('palette-group-shapes')).toHaveCount(0)
		await openToolsDialog(opened, 'Page 1')
		expect(await switchStates(opened)).toEqual(statesWithOff(['diagram', 'owner']))
		await closeToolsDialog(opened)
		await openToolsDialog(opened, 'Page 2')
		expect(await switchStates(opened)).toEqual(
			statesWithOff(['unfix', 'participants'], ['common', 'participants']),
		)
	})

	test('The tool set is written in the page', async ({ page }) => {
		await setTools(
			page,
			'Page 1',
			[
				['presentation', 'owner'],
				['diagram', 'owner'],
				['common', 'participants'],
			],
			false,
		)
		const json = readTtufx((await saveFile(page)).bytes).document as unknown as {
			pages: Record<string, unknown>[]
		} & Record<string, unknown>
		expect(json.pages[0]?.hiddenTools).toEqual({
			owner: ['diagram', 'presentation'],
			participants: ['common'],
		})
		expect(JSON.stringify(json.pages[0]?.hiddenTools)).toBe(
			'{"owner":["diagram","presentation"],"participants":["common"]}',
		)
		expect(json).not.toHaveProperty('hiddenTools')
	})

	test('A page that offers every family writes nothing', async ({ page }) => {
		await setTools(page, 'Page 1', [['diagram', 'owner']], false)
		await setTools(page, 'Page 1', [['diagram', 'owner']], true)
		const text = JSON.stringify(readTtufx((await saveFile(page)).bytes).document)
		expect(text).not.toContain('hiddenTools')
	})

	test('An unreadable tool set reads leniently', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufxV2([
				{ id: 'p1', name: 'Page 1', shapes: [], hiddenTools: 'all' },
				{
					id: 'p2',
					name: 'Page 2',
					shapes: [],
					hiddenTools: { owner: ['diagram', 'laser', 3, 'diagram'], participants: 'unfix' },
				},
			]),
		)
		await expect(alert(opened)).toHaveCount(0)
		await openToolsDialog(opened, 'Page 1')
		expect(await switchStates(opened)).toEqual(statesWithOff())
		await closeToolsDialog(opened)
		await openToolsDialog(opened, 'Page 2')
		expect(await switchStates(opened)).toEqual(statesWithOff(['diagram', 'owner']))
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('An older file opens with every family', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufxV2([
				{ id: 'p1', name: 'Page 1', shapes: [base('A', 100, 100)] },
				{ id: 'p2', name: 'Page 2', shapes: [] },
			]),
		)
		for (const id of ['p1', 'p2']) {
			await switchPage(opened, id)
			await expect.poll(() => currentPage(opened)).toBe(id)
			await expect.poll(() => paletteGroupIds(opened)).toEqual(ALL_GROUPS)
			for (const command of PALETTE_COMMANDS)
				await expect(opened.getByTestId(command), command).toBeVisible()
		}
		expect(await opened.title()).toBe('TimeToUnfix')
		const text = JSON.stringify(readTtufx((await saveFile(opened)).bytes).document)
		expect(text).not.toContain('hiddenTools')
	})

	test('Saving tool sets is repeatable', async ({ page }) => {
		await seed(
			page,
			withHiddenTools(
				withHiddenTools(pagesNamed(['Page 1', 'Page 2']), 0, {
					owner: ['diagram'],
					participants: ['unfix', 'common'],
				}),
				1,
				{ owner: ['presentation'] },
			),
		)
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true)
		const pages = readTtufx(first.bytes).document.pages as unknown as Record<string, unknown>[]
		expect(pages.map((p) => p.hiddenTools)).toEqual([
			{ owner: ['diagram'], participants: ['unfix', 'common'] },
			{ owner: ['presentation'] },
		])
	})
})

test.describe('The text size of an element travels in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('A text size survives a save and an open', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100, 200, 200, 'Plan'), fontSize: 24 }] })
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.shapes[0]?.fontSize).toBe(24)
		const opened = await openFile(page, saved.bytes)
		expect((await readShape(opened, 'P')).fontSize).toBe(24)
		expect(await fontSizeOf(opened, 'P')).toBe(24)
	})

	test('An element with no size writes no field', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Plan')] })
		const saved = await saveFile(page)
		const json = JSON.stringify(readTtufx(saved.bytes).document)
		expect(json).not.toContain('fontSize')
	})

	test('Auto removes the size field', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100, 200, 200, 'Plan'), fontSize: 24 }] })
		await click(page, { x: 200, y: 200 })
		await page.getByTestId('text-size-auto').click()
		await expect.poll(async () => (await readShape(page, 'P')).fontSize).toBeUndefined()
		const saved = await saveFile(page)
		expect(JSON.stringify(readTtufx(saved.bytes).document)).not.toContain('fontSize')
	})

	test('A size out of the bounds is brought back on open', async ({ page }) => {
		const file = buildTtufx({
			document: {
				shapes: [
					{ ...postIt('P', 100, 100, 200, 200, 'Plan'), fontSize: 500 },
					{ ...postIt('Q', 400, 100, 200, 200, 'Plan'), fontSize: 2 },
					{ ...postIt('R', 700, 100, 200, 200, 'Plan'), fontSize: 12.6 },
				],
			},
		})
		const opened = await openFile(page, file)
		expect((await readShape(opened, 'P')).fontSize).toBe(200)
		expect((await readShape(opened, 'Q')).fontSize).toBe(6)
		expect((await readShape(opened, 'R')).fontSize).toBe(13)
	})

	test('A size that is not a number is read as none', async ({ page }) => {
		const file = buildTtufx({
			document: {
				shapes: [
					{ ...postIt('P', 100, 100, 200, 200, 'Plan'), fontSize: 'big' as unknown as number },
				],
			},
		})
		const opened = await openFile(page, file)
		expect((await readShape(opened, 'P')).fontSize).toBeUndefined()
		expect((await readShape(opened, 'P')).text).toBe('Plan')
	})

	test('An older file opens with no size', async ({ page }) => {
		const file = buildTtufx({ document: { shapes: [postIt('P', 100, 100, 200, 200, 'Plan')] } })
		const opened = await openFile(page, file)
		expect((await readShape(opened, 'P')).fontSize).toBeUndefined()
		expect(await fontSizeOf(opened, 'P')).toBeGreaterThan(8)
	})

	test('Saving a text size is repeatable', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100, 200, 200, 'Plan'), fontSize: 24 }] })
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(readTtufx(second.bytes).document).toEqual(readTtufx(first.bytes).document)
		expect(second.bytes).toEqual(first.bytes)
	})
})

test.describe('The text sizes of the document travel in the file', () => {
	test.beforeEach(async ({ page }) => {
		await fresh(page)
	})

	test('The text sizes survive a save and an open', async ({ page }) => {
		await seed(page, { shapes: [avatar('V', 300, 300, { text: 'Alice' })] })
		await setTextSizes(page, { avatarName: 12, postIt: 30, frameName: 16 })
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes)
		await openProperties(opened)
		await expectRows(opened, { avatarName: 12, postIt: 30, frameName: 16 })
		expect(await fontSizeOf(opened, 'V')).toBe(12)
	})

	test('A document without text sizes writes no member', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.settings).not.toHaveProperty('textSizes')
		expect(JSON.stringify(readTtufx(saved.bytes).document)).not.toContain('textSizes')
	})

	test('Only the families with a size are written', async ({ page }) => {
		await seed(page, { shapes: [] })
		await setTextSizes(page, { legend: 10, avatarName: 12 })
		const saved = await saveFile(page)
		const settings = readTtufx(saved.bytes).document.settings
		expect(JSON.stringify(settings?.textSizes)).toBe('{"avatarName":12,"legend":10}')
	})

	test('An older file opens with empty text sizes', async ({ page }) => {
		const file = buildTtufx({
			document: {
				shapes: [
					postIt('P', 100, 100, 200, 200, 'Plan'),
					{ id: 'C', kind: 'crewGovernance', x: 400, y: 100, w: 303, h: 44, text: 'Ops' },
					avatar('V', 500, 400, { text: 'Alice' }),
				],
			},
		})
		const opened = await openFile(page, file)
		await openProperties(opened)
		await expectRows(opened, {})
		expect(await fontSizeOf(opened, 'P')).toBeGreaterThan(8)
		expect(await fontSizeOf(opened, 'C')).toBe(14)
		expect(await fontSizeOf(opened, 'V')).toBe(8)
	})

	test('Text sizes out of the bounds are brought back on open', async ({ page }) => {
		const file = buildTtufx({
			document: JSON.stringify({
				shapes: [],
				settings: {
					nonOverlap: true,
					textSizes: { postIt: 500, crewTitle: 2, forumTitle: 12.6, legend: 'big', unknown: 20 },
				},
			}),
		})
		const opened = await openFile(page, file)
		expect((await readDocument(opened)).settings?.textSizes).toMatchObject({
			postIt: 200,
			crewTitle: 6,
			forumTitle: 13,
		})
		await openProperties(opened)
		await expectRows(opened, { postIt: 200, crewTitle: 6, forumTitle: 13 })
	})

	test('Saving text sizes is repeatable', async ({ page }) => {
		await seed(page, { shapes: [], settings: settingsWithSizes({ avatarName: 12, postIt: 30 }) })
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(readTtufx(second.bytes).document).toEqual(readTtufx(first.bytes).document)
		expect(second.bytes).toEqual(first.bytes)
	})
})

test.describe('The edited path of a connector travels in the file', () => {
	type Saved = { id: string; connector?: { route: string; path?: unknown } }
	const savedConnector = (bytes: Uint8Array, id: string) =>
		(
			(readTtufx(bytes).document as unknown as { pages: { shapes: Saved[] }[] }).pages[0]?.shapes ??
			[]
		).find((s) => s.id === id)?.connector
	const twoRects = () => [box160('A', 100, 100), box160('B', 380, 260)]

	test('A path that cannot be read opens as the automatic curve', async ({ page }) => {
		await fresh(page)
		const k = curveAB('k')
		;(k.connector as unknown as { path: unknown }).path = { start: [50, 0], end: 'left', knots: 7 }
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [...twoRects(), k] } as unknown as Document }),
		)
		expect(await routeOf(opened, 'k')).toEqual(AUTO_ROUTE)
		expect(await readHistory(opened)).toMatchObject({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('A path on a straight connector is dropped', async ({ page }) => {
		await fresh(page)
		const k = joint(
			'k',
			{ shape: 'A', anchor: 'right' },
			{ shape: 'B', anchor: 'left' },
			'straight',
		)
		k.connector.path = SPEC_PATH
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [...twoRects(), k] } as unknown as Document }),
		)
		expect(await routeOf(opened, 'k')).toEqual([
			{ x: 260, y: 150 },
			{ x: 380, y: 310 },
		])
		const saved = savedConnector((await saveFile(opened)).bytes, 'k')
		expect(saved?.route).toBe('straight')
		expect(saved).not.toHaveProperty('path')
	})

	test('An edited curve is written with its path', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [...twoRects(), curveAB('k')],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.keyboard.down('Alt')
		await click(page, { x: 320, y: 230 })
		await page.keyboard.up('Alt')
		const saved = savedConnector((await saveFile(page)).bytes, 'k') as
			| { route: string; path?: unknown; points?: [number, number][] }
			| undefined
		expect(saved?.route).toBe('curve')
		const path = saved?.path as
			| {
					start: number[]
					end: number[]
					knots: { x: number; y: number; in: number[]; out: number[] }[]
			  }
			| undefined
		const r = (v: number) => Math.round(v * 100) / 100
		const rs = (v: number[] | undefined) => (v ?? []).map(r)
		expect(rs(path?.start)).toEqual([50, 0])
		expect(rs(path?.end)).toEqual([-50, 0])
		expect(path?.knots).toHaveLength(1)
		const knot = path?.knots[0]
		expect([r(knot?.x ?? 0), r(knot?.y ?? 0)]).toEqual([320, 230])
		expect(rs(knot?.in)).toEqual([-5, -40])
		expect(rs(knot?.out)).toEqual([5, 40])
		expect((saved?.points ?? []).map(([x, y]) => [r(x), r(y)])).toEqual(
			SPEC_ROUTE.map((p) => [p.x, p.y]),
		)
	})

	test('An edited curve survives a save and an open', async ({ page }) => {
		await fresh(page)
		const first = await openFile(
			page,
			buildTtufx({
				document: { shapes: [...twoRects(), curveAB('k', SPEC_PATH)] } as unknown as Document,
			}),
		)
		const saved = await saveFile(first)
		const opened = await openFile(first, saved.bytes, saved.name)
		expect(await routeOf(opened, 'k')).toEqual(SPEC_ROUTE)
		const k = (await shapeOf(opened, 'k')) as unknown as {
			connector: { from: { shape?: string }; to: { shape?: string } }
		}
		expect([k.connector.from.shape, k.connector.to.shape]).toEqual(['A', 'B'])
		await click(opened, { x: 289.77, y: 156.88 })
		expect(await selectedIds(opened)).toEqual(['k'])
		const knot = opened.locator('[data-part="path-knot"]')
		await expect(knot).toHaveCount(1)
		await expect(knot).toHaveAttribute('data-x', '320')
		await expect(knot).toHaveAttribute('data-y', '230')
	})

	test('A curve with no path writes no path', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [...twoRects(), curveAB('k')] } as Document)
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
		const saved = savedConnector(first.bytes, 'k')
		expect(saved?.route).toBe('curve')
		expect(saved).not.toHaveProperty('path')
	})
})

test.describe('The edited right-angle route of a connector travels in the file', () => {
	type Saved = { id: string; connector?: { route: string; waypoints?: unknown } }
	const savedConnector = (bytes: Uint8Array, id: string) =>
		(
			(readTtufx(bytes).document as unknown as { pages: { shapes: Saved[] }[] }).pages[0]?.shapes ??
			[]
		).find((s) => s.id === id)?.connector
	const twoRects = () => [box160('A', 100, 100), box160('B', 400, 300)]
	const openWith = (page: Page, k: Shape) =>
		openFile(page, buildTtufx({ document: { shapes: [...twoRects(), k] } as unknown as Document }))

	test('An edited right-angle route is written with its waypoints', async ({ page }) => {
		await fresh(page)
		await seed(page, {
			shapes: [...twoRects(), elbowAB('k')],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 330, y: 200 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.keyboard.down('Alt')
		await click(page, { x: 330, y: 250 })
		await page.keyboard.up('Alt')
		const saved = savedConnector((await saveFile(page)).bytes, 'k') as
			| { route: string; waypoints?: [number, number][]; points?: [number, number][] }
			| undefined
		expect(saved?.route).toBe('elbow')
		expect(saved?.waypoints).toEqual([
			[330, 150],
			[330, 250],
			[330, 350],
		])
		expect(saved?.points).toEqual([
			[260, 150],
			[330, 150],
			[330, 250],
			[330, 350],
			[400, 350],
		])
	})

	test('An edited right-angle route survives a save and an open', async ({ page }) => {
		await fresh(page)
		const first = await openWith(
			page,
			elbowAB('k', [
				[330, 150],
				[330, 250],
				[330, 350],
			]),
		)
		const saved = await saveFile(first)
		const opened = await openFile(first, saved.bytes, saved.name)
		expect(await routeOf(opened, 'k')).toEqual([
			{ x: 260, y: 150 },
			{ x: 330, y: 150 },
			{ x: 330, y: 250 },
			{ x: 330, y: 350 },
			{ x: 400, y: 350 },
		])
		const k = (await shapeOf(opened, 'k')) as unknown as {
			connector: { from: { shape?: string }; to: { shape?: string } }
		}
		expect([k.connector.from.shape, k.connector.to.shape]).toEqual(['A', 'B'])
		await click(opened, { x: 275, y: 150 })
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.locator('[data-part="path-knot"][data-x="330"][data-y="250"]')).toHaveCount(
			1,
		)
	})

	test('Waypoints on a curve connector are dropped', async ({ page }) => {
		await fresh(page)
		const k = curveAB('k')
		k.connector.waypoints = [
			[330, 150],
			[330, 350],
		]
		const opened = await openWith(page, k)
		const route = await routeOf(opened, 'k')
		expect(route).toHaveLength(4)
		expect(route[0]).toEqual({ x: 260, y: 150 })
		expect(route[3]).toEqual({ x: 400, y: 350 })
		const saved = savedConnector((await saveFile(opened)).bytes, 'k')
		expect(saved?.route).toBe('curve')
		expect(saved).not.toHaveProperty('waypoints')
	})

	test('Waypoints that cannot be read open as the automatic route', async ({ page }) => {
		await fresh(page)
		const k = elbowAB('k')
		;(k.connector as unknown as { waypoints: unknown }).waypoints = 'left'
		const opened = await openWith(page, k)
		expect(await routeOf(opened, 'k')).toEqual(ELBOW_AB)
		expect(await readHistory(opened)).toMatchObject({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('Waypoints that are not orthogonal are dropped on opening', async ({ page }) => {
		await fresh(page)
		const opened = await openWith(
			page,
			elbowAB('k', [
				[330, 150],
				[360, 350],
			]),
		)
		expect(await routeOf(opened, 'k')).toEqual(ELBOW_AB)
		expect(await readHistory(opened)).toMatchObject({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe('TimeToUnfix')
	})

	test('A right-angle connector with no manual route writes no waypoints', async ({ page }) => {
		await fresh(page)
		await seed(page, { shapes: [...twoRects(), elbowAB('k')] } as Document)
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
		const saved = savedConnector(first.bytes, 'k')
		expect(saved?.route).toBe('elbow')
		expect(saved).not.toHaveProperty('waypoints')
	})
})
