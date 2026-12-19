import { expect, type Page, test } from '@playwright/test'
import {
	applyProperties,
	armTool,
	avatar,
	base,
	buildTtufx,
	chooseFrameRatio,
	chooseLanguage,
	click,
	currentPage,
	drag,
	expectRows,
	FAMILIES,
	fillProperties,
	fontSizeOf,
	frame,
	isMac,
	connector as line,
	manifestOf,
	openEditor,
	openFile,
	openProperties,
	paged,
	pageShapes,
	part,
	postIt,
	pressEscape,
	pressedTools,
	pressLegend,
	propertiesApply,
	propertiesAuthor,
	propertiesButton,
	propertiesCancel,
	propertiesDescription,
	propertiesDialog,
	propertiesFormat,
	propertiesFrameRatio,
	propertiesLanguage,
	propertiesLinkInput,
	propertiesPresentation,
	propertiesTitle,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	readTextSizes,
	readTtufx,
	rect,
	redo,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	setProperties,
	setTextSizes,
	settingsWithSizes,
	sizeAuto,
	sizeField,
	sizeMinus,
	sizePlus,
	sizeRow,
	switchPage,
	textColorOf,
	textSizesSection,
	turf,
	typeDescription,
	typeRowSize,
	undo,
	WORLD,
	wheel,
	withoutLanguage,
} from './helpers'
import {
	colorClear,
	colorHex,
	colorMessage,
	colorName,
	colorSwatch,
	documentColorsSection,
	expectSlots,
	fillDocumentColors,
	readDocumentColors,
	SLOTS,
	setDocumentColors,
} from './helpers/document-colors'

/** A file that carries the three properties: title and author in the manifest, description in the document. */
const NAMED = {
	manifest: manifestOf({ title: 'Plan 2027', author: 'Alice' }),
	document: { shapes: [], description: 'La revue de **mars**' },
}

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The Properties dialog opens from the File group', () => {
	test('The Properties button opens the dialog', async ({ page }) => {
		await openProperties(page)
		await expect(propertiesDialog(page)).toHaveAccessibleName('Properties')
		await expect(propertiesTitle(page)).toBeVisible()
		await expect(propertiesAuthor(page)).toBeVisible()
		await expect(propertiesDescription(page)).toBeVisible()
		// Four controls: the Language selector sits between Author and Description.
		await expect(propertiesLanguage(page)).toBeVisible()
		const order = await propertiesDialog(page).evaluate((element) =>
			[...element.querySelectorAll<HTMLElement>('[data-testid^="properties-"]')]
				.map((node) => node.getAttribute('data-testid') ?? '')
				.filter((id) =>
					[
						'properties-title',
						'properties-author',
						'properties-language',
						'properties-description',
					].includes(id),
				),
		)
		expect(order).toEqual([
			'properties-title',
			'properties-author',
			'properties-language',
			'properties-description',
		])
		// It is the only dialog of the page.
		await expect(page.getByRole('dialog')).toHaveCount(1)
		await expect(page.locator('dialog[open]')).toHaveCount(1)
	})

	test('The dialog shows the current values', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(NAMED), 'plan.ttufx')
		await openProperties(opened)
		await expect(propertiesTitle(opened)).toHaveValue('Plan 2027')
		await expect(propertiesAuthor(opened)).toHaveValue('Alice')
		const description = propertiesDescription(opened)
		await expect(description).toHaveText('La revue de mars')
		await expect(description.locator('strong')).toHaveText('mars')
	})

	test('A file without properties opens the dialog empty', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(), 'plan.ttufx')
		await openProperties(opened)
		await expect(propertiesTitle(opened)).toHaveValue('')
		await expect(propertiesAuthor(opened)).toHaveValue('')
		await expect(propertiesDescription(opened)).toHaveText('')
	})

	test('A second Properties command opens nothing new', async ({ page }) => {
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openProperties(page)
		await propertiesTitle(page).fill('Plan 2027')
		// The page is inert while a modal dialog is open: the command arrives as a programmatic
		// click, which is what a second press would run.
		await propertiesButton(page).dispatchEvent('click')
		await expect(page.locator('dialog[open]')).toHaveCount(1)
		await expect(propertiesTitle(page)).toHaveValue('Plan 2027')
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Escape closes the Properties dialog', async ({ page }) => {
		await openProperties(page)
		await pressEscape(page)
		await expect(propertiesDialog(page)).toBeHidden()
		await expect(propertiesButton(page)).toBeFocused()
	})

	test('The focus stays inside the Properties dialog', async ({ page }) => {
		await openProperties(page)
		const focusables = await propertiesDialog(page).evaluate((element) =>
			[...element.querySelectorAll<HTMLElement>('input, button, [contenteditable="true"]')]
				.filter((node) => node.getClientRects().length > 0)
				.map((node) => node.getAttribute('data-testid') ?? ''),
		)
		expect(focusables.length).toBeGreaterThan(1)
		const first = focusables[0] ?? ''
		const last = focusables[focusables.length - 1] ?? ''
		expect(first).toBe('properties-title')
		expect(last).toBe('properties-cancel')
		await page.getByTestId(last).focus()
		await page.keyboard.press('Tab')
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe(first)
		await page.getByTestId(first).focus()
		await page.keyboard.press('Shift+Tab')
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe(last)
	})

	test('The keyboard of the board does nothing while the Properties dialog is open', async ({
		page,
	}) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120)] })
		await click(page, { x: 560, y: 160 })
		expect(await selectedIds(page)).toEqual(['P'])
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openProperties(page)
		await page.keyboard.press('Delete')
		await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+a`)
		await expect(propertiesDialog(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Opening the Properties dialog leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120)] })
		await click(page, { x: 560, y: 160 })
		// One step of the shapes, from a drag of the Post-it.
		await drag(page, { x: 560, y: 160 }, { x: 600, y: 180 })
		expect(await selectedIds(page)).toEqual(['P'])
		await armTool(page, 'crewBar')
		expect(await pressedTools(page)).toEqual(['crewBar'])
		await wheel(page, { x: 400, y: 300 }, { y: 80 })
		const before = await readDocument(page)
		const camera = await readCamera(page)
		const history = await readHistory(page)
		expect(history).toEqual({ undo: 1, redo: 0 })
		await openProperties(page)
		await pressEscape(page)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual(history)
		expect(await readDocument(page)).toEqual(before)
		// Undo still reverts the step of the shapes.
		await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+z`)
		expect(await readShapes(page)).toHaveLength(before.shapes.length)
		expect((await readShape(page, 'P')).x).toBe(500)
	})
})

test.describe('The properties are written when the dialog is applied', () => {
	test('Apply writes the three fields', async ({ page }) => {
		await openProperties(page)
		await fillProperties(page, {
			title: 'Plan 2027',
			author: 'Alice',
			description: 'La revue de mars',
		})
		await applyProperties(page)
		await expect(page.locator('dialog[open]')).toHaveCount(0)
		await openProperties(page)
		await expect(propertiesTitle(page)).toHaveValue('Plan 2027')
		await expect(propertiesAuthor(page)).toHaveValue('Alice')
		await expect(propertiesDescription(page)).toHaveText('La revue de mars')
		await expect(page.getByRole('dialog')).toHaveCount(1)
	})

	test('Apply writes the description in the format of a text', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, 'La revue de mars')
		for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
		await propertiesFormat(page, 'bold').click()
		await applyProperties(page)
		expect((await readDocument(page)).description).toBe('La revue de **mars**')
		await openProperties(page)
		await expect(propertiesDescription(page).locator('strong')).toHaveText('mars')
	})

	test('Cancel changes nothing', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(NAMED), 'plan.ttufx')
		await openProperties(opened)
		await fillProperties(opened, {
			title: 'Autre plan',
			author: 'Bob',
			description: 'Autre texte',
		})
		await propertiesCancel(opened).click()
		await expect(propertiesDialog(opened)).toBeHidden()
		await openProperties(opened)
		await expect(propertiesTitle(opened)).toHaveValue('Plan 2027')
		await expect(propertiesAuthor(opened)).toHaveValue('Alice')
		await expect(propertiesDescription(opened)).toHaveText('La revue de mars')
	})

	test('Escape changes nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const before = await readDocument(page)
		const history = await readHistory(page)
		await openProperties(page)
		await fillProperties(page, {
			title: 'Plan 2027',
			author: 'Alice',
			description: 'La revue de mars',
		})
		await pressEscape(page)
		await expect(propertiesDialog(page)).toBeHidden()
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual(history)
		await openProperties(page)
		await expect(propertiesTitle(page)).toHaveValue('')
		await expect(propertiesAuthor(page)).toHaveValue('')
		await expect(propertiesDescription(page)).toHaveText('')
		expect(await readHistory(page)).toEqual(history)
	})

	test('An emptied field is absent', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(NAMED), 'plan.ttufx')
		await openProperties(opened)
		await propertiesTitle(opened).fill('')
		await applyProperties(opened)
		const { manifest } = readTtufx((await saveFile(opened)).bytes)
		expect(manifest).not.toHaveProperty('title')
		// The other two properties are kept as they were.
		expect(manifest.author).toBe('Alice')
	})

	test('The title and the author are single-line fields', async ({ page }) => {
		await openProperties(page)
		const title = await propertiesTitle(page).evaluate((el) => ({
			tag: el.tagName,
			type: (el as HTMLInputElement).type,
			name: el.getAttribute('aria-label'),
		}))
		const author = await propertiesAuthor(page).evaluate((el) => ({
			tag: el.tagName,
			type: (el as HTMLInputElement).type,
			name: el.getAttribute('aria-label'),
		}))
		expect(title).toEqual({ tag: 'INPUT', type: 'text', name: null })
		expect(author).toEqual({ tag: 'INPUT', type: 'text', name: null })
		// Each has its own name, from its label.
		await expect(page.getByLabel('Title', { exact: true })).toHaveCount(1)
		await expect(page.getByLabel('Author', { exact: true })).toHaveCount(1)
		// The Description is a rich text editor with its formatting toolbar.
		const description = propertiesDescription(page)
		await expect(description).toHaveAttribute('contenteditable', 'true')
		await expect(description).toHaveAttribute('aria-label', 'Description')
		await expect(page.getByTestId('properties-toolbar')).toBeVisible()
	})

	test('The description is drawn nowhere', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120, 'Autre')] })
		const before = await readShapes(page)
		await setProperties(page, { description: 'La revue de mars' })
		expect(await readShapes(page)).toEqual(before)
		const { document } = readTtufx((await saveFile(page)).bytes)
		expect(document.description).toBe('La revue de mars')
		for (const shape of document.shapes) expect(shape.text ?? '').not.toContain('La revue')
	})
})

test.describe('The description is formatted with the text toolbar', () => {
	/**
	 * Clicks the description and waits until ProseMirror is done taking the focus: 20 ms after the
	 * editor takes it, `handlers.focus` of `prosemirror-view` puts the last selection back, which
	 * undoes a key pressed before (seen on a loaded Linux runner). A page timer set after that one
	 * runs after it.
	 */
	async function focusDescription(page: Page): Promise<void> {
		await propertiesDescription(page).click()
		await expect(propertiesDescription(page)).toBeFocused()
		await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)))
	}

	/** The text of the description between its start and the caret. */
	async function textBeforeCaret(page: Page): Promise<string> {
		return propertiesDescription(page).evaluate((element) => {
			const selection = window.getSelection()
			if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return ''
			const range = document.createRange()
			range.setStart(element, 0)
			range.setEnd(selection.focusNode as Node, selection.focusOffset)
			return range.toString()
		})
	}

	test('The toolbar of the dialog formats the description', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, 'La revue de mars')
		for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
		await propertiesFormat(page, 'bold').click()
		await applyProperties(page)
		expect((await readDocument(page)).description).toBe('La revue de **mars**')
		await openProperties(page)
		await expect(propertiesDescription(page).locator('strong')).toHaveText('mars')
		// The bold button is pressed when the caret is inside the bold text.
		await focusDescription(page)
		await page.keyboard.press('End')
		await page.keyboard.press('ArrowLeft')
		await expect.poll(() => textBeforeCaret(page)).toBe('La revue de mar')
		await expect(propertiesFormat(page, 'bold')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A heading button makes a heading in the description', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, 'Plan')
		await propertiesFormat(page, 'h2').click()
		await propertiesFormat(page, 'center').click()
		await applyProperties(page)
		expect((await readDocument(page)).description).toBe('::center:: ## Plan')
	})

	test('A link is created in the description', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, 'site')
		for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
		await propertiesFormat(page, 'link').click()
		await propertiesLinkInput(page).fill('exemple.org')
		await propertiesLinkInput(page).press('Enter')
		await applyProperties(page)
		expect((await readDocument(page)).description).toBe('[site](https://exemple.org)')
	})

	test('The description has no font or text colour menu', async ({ page }) => {
		await openProperties(page)
		const names = await page
			.getByTestId('properties-toolbar')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''))
		expect(names).toEqual([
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
		// No font sub-menu and no text colour sub-menu: they style a shape, and the description
		// belongs to no shape.
		await expect(propertiesFormat(page, 'font')).toHaveCount(0)
		await expect(propertiesFormat(page, 'text-color')).toHaveCount(0)
		await expect(page.getByTestId('font-palette')).toHaveCount(0)
		await expect(page.getByTestId('text-color')).toHaveCount(0)
	})

	test('The strikethrough button strikes the description', async ({ page }) => {
		await openProperties(page)
		await typeDescription(page, 'ancien plan')
		await page.keyboard.press('Home')
		for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowRight')
		await propertiesFormat(page, 'strike').click()
		await applyProperties(page)
		const { document } = readTtufx((await saveFile(page)).bytes)
		expect(document.description).toBe('~~ancien~~ plan')
		await openProperties(page)
		await focusDescription(page)
		await page.keyboard.press('Home')
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
		await expect.poll(() => textBeforeCaret(page)).toBe('anc')
		await expect(propertiesFormat(page, 'strike')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A description read from a file shows its formatting', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [], description: '::center:: ## Plan' } }),
			'plan.ttufx',
		)
		await openProperties(opened)
		const heading = propertiesDescription(opened).locator('h2')
		await expect(heading).toHaveText('Plan')
		await expect(heading).toHaveCSS('text-align', 'center')
	})
})

test.describe('The window title shows the title of the document', () => {
	test('The page is named after the product before any document title', async ({ page }) => {
		await expect(page).toHaveTitle('TimeToUnfix')
		expect(await page.evaluate(() => document.title)).toBe('TimeToUnfix')
	})

	test('The page served before the host speaks is named after the product', async ({ page }) => {
		// The `<title>` of the HTML the server sends, before any script runs.
		const html = await (await page.request.get('/')).text()
		expect(html).toContain('<title>TimeToUnfix</title>')
	})

	test('The window title follows the title', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027' })
		// Setting a property modifies the document, so the title carries the dot of `undo-redo`.
		await expect(page).toHaveTitle('• Plan 2027 - TimeToUnfix')
	})

	test('Removing the title restores the window title', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027' })
		await expect(page).toHaveTitle('• Plan 2027 - TimeToUnfix')
		// Erasing the title brings the properties back to their saved value: no dot either.
		await setProperties(page, { title: '' })
		await expect(page).toHaveTitle('TimeToUnfix')
	})

	test('An opened file names the window', async ({ page }) => {
		const opened = await openFile(page, buildTtufx(NAMED), 'plan.ttufx')
		await expect(opened).toHaveTitle('Plan 2027 - TimeToUnfix')
		// The page where the file was opened keeps its own title.
		await expect(page).toHaveTitle('TimeToUnfix')
	})
})

test.describe('The Properties dialog sets the language of a document that starts in English', () => {
	test('The selector offers the two languages', async ({ page }) => {
		await openProperties(page)
		const selector = propertiesLanguage(page)
		await expect(selector).toBeVisible()
		await expect(selector.locator('option')).toHaveText(['English', 'Français'])
	})

	test('The selector shows the language of the window', async ({ page }) => {
		// A file that records French, opened on a host whose locale is English.
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [], language: 'fr' } }),
			'plan.ttufx',
		)
		await openProperties(opened)
		await expect(propertiesLanguage(opened)).toHaveValue('fr')
		await expect(propertiesLanguage(opened).locator('option:checked')).toHaveText('Français')
	})

	test('Apply with another language changes the language of the document', async ({ page }) => {
		await pressLegend(page)
		await expect(page.getByTestId('palette-legend')).toBeVisible()
		await openProperties(page)
		await propertiesLanguage(page).selectOption('fr')
		await applyProperties(page)
		await expect(propertiesDialog(page)).toBeHidden()
		expect((await readDocument(page)).language).toBe('fr')
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
		await expect(propertiesButton(page)).toHaveAccessibleName('Propriétés')
		const legend = (await readShapes(page)).find((shape) => shape.kind === 'legend')
		await expect(page.getByTestId(`shape-${legend?.id}`)).toHaveAttribute('aria-label', 'Légende')
	})

	test('The web build changes language through Properties', async ({ page }) => {
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
		await openProperties(page)
		await propertiesLanguage(page).selectOption('fr')
		await applyProperties(page)
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
		await expect(propertiesButton(page)).toHaveAccessibleName('Propriétés')
		await chooseLanguage(page, 'en')
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
		await expect(propertiesButton(page)).toHaveAccessibleName('Properties')
	})

	test('The dialog opens again in the new language', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openProperties(page)
		await expect(propertiesDialog(page)).toHaveAccessibleName('Propriétés')
		await expect(propertiesLanguage(page)).toHaveValue('fr')
		await expect(propertiesLanguage(page).locator('option:checked')).toHaveText('Français')
	})

	test('The selector works with the keyboard', async ({ page }) => {
		await openProperties(page)
		await propertiesLanguage(page).focus()
		// Typing the first letter of a choice picks it, whether or not the platform opens the list.
		await page.keyboard.press('f')
		await expect(propertiesLanguage(page)).toHaveValue('fr')
		await propertiesApply(page).click()
		await expect(propertiesDialog(page)).toBeHidden()
		expect((await readDocument(page)).language).toBe('fr')
	})

	test('A selector left alone records no language', async ({ page }) => {
		// Green from the start, on purpose: it guards the rule that Apply writes a language only
		// when the selector changed, so that the application never invents one.
		await setProperties(page, { title: 'Plan' })
		const file = await saveFile(page)
		expect(readTtufx(file.bytes).document.language).toBeUndefined()
		expect(JSON.stringify(readTtufx(file.bytes).document)).not.toContain('language')
	})

	test('Cancel keeps the language', async ({ page }) => {
		// Green from the start, on purpose: it guards against a selector that writes at once.
		await openProperties(page)
		await propertiesLanguage(page).selectOption('fr')
		await propertiesCancel(page).click()
		await expect(propertiesDialog(page)).toBeHidden()
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
		expect((await readDocument(page)).language).toBeUndefined()
		await openProperties(page)
		await expect(propertiesLanguage(page)).toHaveValue('en')
	})

	test('Escape keeps the language', async ({ page }) => {
		// Green from the start, on purpose: it guards against a selector that writes at once.
		await seed(page, WORLD)
		await drag(page, { x: 100, y: 200 }, { x: 130, y: 200 })
		const history = await readHistory(page)
		await openProperties(page)
		await propertiesLanguage(page).selectOption('fr')
		await pressEscape(page)
		await expect(propertiesDialog(page)).toBeHidden()
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
		expect((await readDocument(page)).language).toBeUndefined()
		expect(await readHistory(page)).toEqual(history)
	})

	test('Applying a language leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), postIt('P', 500, 100, 120, 120)] })
		await click(page, { x: 560, y: 160 })
		await drag(page, { x: 560, y: 160 }, { x: 600, y: 180 })
		await armTool(page, 'crewBar')
		await wheel(page, { x: 400, y: 300 }, { y: 80 })
		const before = await readDocument(page)
		const camera = await readCamera(page)
		const history = await readHistory(page)
		await chooseLanguage(page, 'fr')
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual(history)
		const after = await readDocument(page)
		expect(after.shapes).toEqual(before.shapes)
		expect(after.settings).toEqual(before.settings)
		expect(after.language).toBe('fr')
	})

	test('Applying a language is not an undo step', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, { x: 100, y: 200 }, { x: 130, y: 200 })
		await saveFile(page)
		expect(await page.title()).toBe('TimeToUnfix')
		const history = await readHistory(page)
		expect(history).toEqual({ undo: 1, redo: 0 })
		await chooseLanguage(page, 'fr')
		// The same history, and the Apply marked the document modified.
		expect(await readHistory(page)).toEqual(history)
		expect(await page.title()).toBe('• TimeToUnfix')
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
		expect((await readDocument(page)).language).toBe('fr')
		expect(withoutLanguage(await readDocument(page)).shapes).toEqual(WORLD.shapes)
	})

	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('A window without a language shows English', async ({ page }) => {
			await openProperties(page)
			await expect(propertiesLanguage(page)).toHaveValue('en')
			await expect(propertiesLanguage(page).locator('option:checked')).toHaveText('English')
			expect((await readDocument(page)).language).toBeUndefined()
		})
	})
})

test.describe('The Properties dialog sets the frame ratio of the document', () => {
	test('The dialog holds a Presentation section with the ratio', async ({ page }) => {
		await openProperties(page)
		await expect(propertiesPresentation(page)).toBeVisible()
		await expect(propertiesPresentation(page).getByRole('heading')).toHaveText('Presentation')
		const options = await propertiesFrameRatio(page)
			.locator('option')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent))
		expect(options).toEqual(['16:9', '4:3'])
		await expect(propertiesFrameRatio(page)).toHaveAccessibleName('Frame ratio')
		// After the Description field.
		const after = await page.evaluate(() => {
			const description = document.querySelector('[data-testid="properties-description"]')
			const section = document.querySelector('[data-testid="properties-presentation"]')
			return (
				!!description &&
				!!section &&
				(description.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
			)
		})
		expect(after).toBe(true)
	})

	test('The selector shows the ratio of the document', async ({ page }) => {
		await seed(page, { shapes: [], settings: { nonOverlap: true, frameRatio: '4:3' } })
		await openProperties(page)
		await expect(propertiesFrameRatio(page)).toHaveValue('4:3')
	})

	test('A new document shows 16:9', async ({ page }) => {
		await openProperties(page)
		await expect(propertiesFrameRatio(page)).toHaveValue('16:9')
	})

	test('Apply with 4:3 sets the ratio', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await chooseFrameRatio(page, '4:3')
		expect((await readShapes(page))[0]).toMatchObject({ w: 1280, h: 960 })
		await openProperties(page)
		await expect(propertiesFrameRatio(page)).toHaveValue('4:3')
	})

	test('Cancel keeps the ratio', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await openProperties(page)
		await propertiesFrameRatio(page).selectOption('4:3')
		await propertiesCancel(page).click()
		expect((await readShapes(page))[0]).toMatchObject({ w: 1280, h: 720 })
		await openProperties(page)
		await expect(propertiesFrameRatio(page)).toHaveValue('16:9')
	})

	test('A selector left alone records no ratio', async ({ page }) => {
		await setProperties(page, { title: 'Plan' })
		const { document } = readTtufx((await saveFile(page)).bytes)
		expect(document.settings).not.toHaveProperty('frameRatio')
		expect((await readDocument(page)).settings?.frameRatio ?? '16:9').toBe('16:9')
		// The section is there whatever the page holds.
		await openProperties(page)
		await expect(propertiesFrameRatio(page)).toHaveValue('16:9')
	})

	test('Applying a ratio is not an undo step', async ({ page }) => {
		await seed(page, {
			shapes: [base('B', 100, 100)],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await drag(page, { x: 200, y: 200 }, { x: 300, y: 200 })
		expect((await readHistory(page)).undo).toBe(1)
		await chooseFrameRatio(page, '4:3')
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readShapes(page))[0]).toMatchObject({ x: 100 })
		expect((await readDocument(page)).settings?.frameRatio).toBe('4:3')
	})

	test('The ratio selector works with the keyboard', async ({ page }) => {
		await openProperties(page)
		await propertiesFrameRatio(page).focus()
		await expect(propertiesFrameRatio(page)).toBeFocused()
		// Typing the first character of a choice picks it, whether or not the platform opens the list.
		await page.keyboard.press('4')
		await expect(propertiesFrameRatio(page)).toHaveValue('4:3')
		await propertiesApply(page).click()
		expect((await readDocument(page)).settings?.frameRatio).toBe('4:3')
	})
})

test.describe('The Properties dialog edits six document colors', () => {
	test('A new document shows six empty slots', async ({ page }) => {
		await openProperties(page)
		const section = documentColorsSection(page)
		await expect(section).toBeVisible()
		await expect(section).toHaveAccessibleName('Document colors')
		await expect(section.getByRole('heading', { name: 'Document colors' })).toBeVisible()
		// After the Presentation section, before the buttons.
		const after = await propertiesPresentation(page).evaluate(
			(presentation, colors) =>
				colors !== null &&
				(presentation.compareDocumentPosition(colors) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
			await section.elementHandle(),
		)
		expect(after).toBe(true)
		for (const n of SLOTS) {
			await expect(colorSwatch(page, n)).toBeVisible()
			await expect(colorClear(page, n)).toBeVisible()
		}
		await expectSlots(page, {})
	})

	test('The dialog shows the colors of the document', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [],
					documentColors: [
						{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
						{ slot: 4, hex: '#c0392b' },
					],
				},
			}),
		)
		await openProperties(opened)
		await expect(colorSwatch(opened, 1)).toHaveAttribute('data-color', '#0a7f5c')
		await expect(colorSwatch(opened, 4)).toHaveAttribute('data-color', '#c0392b')
		await expect(colorSwatch(opened, 2)).toHaveAttribute('data-color', '')
		await expectSlots(opened, { 1: { hex: '#0a7f5c', name: 'Brand' }, 4: { hex: '#c0392b' } })
	})

	test('Apply fills two slots', async ({ page }) => {
		await openProperties(page)
		await fillDocumentColors(page, [
			{ slot: 1, hex: '#0A7F5C', name: 'Brand' },
			{ slot: 4, hex: '#c0392b' },
		])
		await applyProperties(page)
		expect(await readDocumentColors(page)).toEqual([
			{ slot: 1, hex: '#0a7f5c', name: 'Brand' },
			{ slot: 4, hex: '#c0392b' },
		])
		await openProperties(page)
		await expectSlots(page, { 1: { hex: '#0a7f5c', name: 'Brand' }, 4: { hex: '#c0392b' } })
	})

	test('The color chooser fills the hex field', async ({ page }) => {
		await openProperties(page)
		// Playwright sets the value of the native input as the chooser of the system does (design D6).
		await colorSwatch(page, 2).fill('#336699')
		await expect(colorHex(page, 2)).toHaveValue('#336699')
		await expect(colorSwatch(page, 2)).toHaveAttribute('data-color', '#336699')
		expect(await readDocumentColors(page)).toEqual([])
	})

	test('The clear button empties a slot', async ({ page }) => {
		await seed(page, { shapes: [], documentColors: [{ slot: 3, hex: '#336699', name: 'Sky' }] })
		await openProperties(page)
		await expectSlots(page, { 3: { hex: '#336699', name: 'Sky' } })
		await colorClear(page, 3).click()
		await expectSlots(page, {})
		await applyProperties(page)
		expect(await readDocumentColors(page)).toEqual([])
		await openProperties(page)
		await expectSlots(page, {})
	})

	test('A name without a hex is dropped', async ({ page }) => {
		await openProperties(page)
		await colorName(page, 5).fill('Orphan')
		await applyProperties(page)
		expect(await readDocumentColors(page)).toEqual([])
		await openProperties(page)
		await expectSlots(page, {})
	})

	test('Cancel writes no document color', async ({ page }) => {
		const before = await readHistory(page)
		await openProperties(page)
		await fillDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		await expect(colorHex(page, 2)).toHaveValue('#336699')
		await propertiesCancel(page).click()
		await expect(propertiesDialog(page)).toBeHidden()
		expect(await readDocumentColors(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
		await openProperties(page)
		await expectSlots(page, {})
	})

	test('Escape writes no document color', async ({ page }) => {
		const before = await readHistory(page)
		await openProperties(page)
		await fillDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		await expect(colorHex(page, 2)).toHaveValue('#336699')
		await pressEscape(page)
		await expect(propertiesDialog(page)).toBeHidden()
		expect(await readDocumentColors(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
		await openProperties(page)
		await expectSlots(page, {})
	})

	test('The document color controls work with the keyboard', async ({ page }) => {
		await openProperties(page)
		const focused = () =>
			page.evaluate(() => ({
				id: document.activeElement?.getAttribute('data-testid') ?? '',
				name: document.activeElement?.getAttribute('aria-label') ?? '',
			}))
		// One full turn of Tab reaches every control of the six slots, each named for its slot. The
		// turn holds the Text sizes section too since `text-size-defaults`: 120 presses, not 60.
		const reached = new Map<string, string>()
		for (let i = 0; i < 120; i++) {
			await page.keyboard.press('Tab')
			const { id, name } = await focused()
			if (/^properties-color-/.test(id)) reached.set(id, name)
		}
		for (const n of SLOTS) {
			expect(reached.get(`properties-color-${n}`)).toBe(`Choose color ${n}`)
			expect(reached.get(`properties-color-hex-${n}`)).toBe(`Hex code of color ${n}`)
			expect(reached.get(`properties-color-name-${n}`)).toBe(`Name of color ${n}`)
			expect(reached.get(`properties-color-clear-${n}`)).toBe(`Clear color ${n}`)
		}
		// Tab to the hex field of slot 1, type, Tab to Apply and press Enter.
		for (let i = 0; i < 120 && (await focused()).id !== 'properties-color-hex-1'; i++) {
			await page.keyboard.press('Tab')
		}
		await expect(colorHex(page, 1)).toBeFocused()
		await page.keyboard.type('#336699')
		for (let i = 0; i < 120 && (await focused()).id !== 'properties-apply'; i++) {
			await page.keyboard.press('Tab')
		}
		await expect(propertiesApply(page)).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(propertiesDialog(page)).toBeHidden()
		expect(await readDocumentColors(page)).toEqual([{ slot: 1, hex: '#336699' }])
	})
})

test.describe('An invalid hex code is refused', () => {
	test('An invalid hex shows a message', async ({ page }) => {
		await openProperties(page)
		await colorHex(page, 1).fill('#12345g')
		await page.keyboard.press('Tab')
		await expect(colorHex(page, 1)).toHaveAttribute('aria-invalid', 'true')
		await expect(colorMessage(page, 1)).toHaveText('Enter a color as #rrggbb.')
		await expect(colorHex(page, 1)).toHaveAccessibleDescription('Enter a color as #rrggbb.')
		await expect(colorSwatch(page, 1)).toHaveAttribute('data-color', '')
	})

	test('A short hex is refused', async ({ page }) => {
		await openProperties(page)
		await colorHex(page, 2).fill('#fff')
		await page.keyboard.press('Tab')
		await expect(colorHex(page, 2)).toHaveAttribute('aria-invalid', 'true')
		await expect(colorMessage(page, 2)).toHaveText('Enter a color as #rrggbb.')
		await expect(colorMessage(page, 1)).toHaveCount(0)
	})

	test('An invalid hex is not applied', async ({ page }) => {
		await seed(page, { shapes: [], documentColors: [{ slot: 1, hex: '#336699' }] })
		const before = await readHistory(page)
		await openProperties(page)
		await colorHex(page, 1).fill('blue')
		await page.keyboard.press('Tab')
		// The swatch keeps the color the slot had before the edit.
		await expect(colorSwatch(page, 1)).toHaveAttribute('data-color', '#336699')
		await propertiesTitle(page).fill('Plan')
		await applyProperties(page)
		expect(await readDocumentColors(page)).toEqual([{ slot: 1, hex: '#336699' }])
		expect(await readHistory(page)).toEqual(before)
		await openProperties(page)
		await expectSlots(page, { 1: { hex: '#336699' } })
		await expect(propertiesTitle(page)).toHaveValue('Plan')
	})

	test('Fixing the hex removes the message', async ({ page }) => {
		await openProperties(page)
		await colorHex(page, 1).fill('#12345g')
		await page.keyboard.press('Tab')
		await expect(colorMessage(page, 1)).toBeVisible()
		await colorHex(page, 1).fill('#336699')
		await page.keyboard.press('Tab')
		await expect(colorHex(page, 1)).not.toHaveAttribute('aria-invalid', 'true')
		await expect(colorMessage(page, 1)).toHaveCount(0)
	})
})

/** `#rrggbb` to the `rgb()` form the computed style reports. */
function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

test.describe('Applying the document colors is one undo step that recolors the elements', () => {
	const SKY = { slot: 2, hex: '#336699' }

	/** The first page holds a Post-it whose text and a rectangle whose stroke reference slot 2, the
	 * second page a connector whose line references slot 2. */
	const twoPages = () =>
		paged(
			[
				{
					...postIt('P', 100, 100, 200, 200, 'Plan'),
					textColor: '#336699',
					colorRefs: { textColor: 2 },
				},
				{ ...rect('R', 400, 100), stroke: '#336699', colorRefs: { stroke: 2 } },
			],
			[
				{
					id: 'page-1',
					name: 'Page 2',
					shapes: [
						{
							...line('L', { x: 100, y: 100 }, { x: 400, y: 100 }),
							stroke: '#336699',
							colorRefs: { stroke: 2 },
						},
					],
				},
			],
			{ documentColors: [SKY] },
		)

	test('Changing a slot recolors every referencing element on every page', async ({ page }) => {
		await seed(page, twoPages())
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#aa3300'))
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
		const [connector] = await pageShapes(page, 'page-1')
		expect(connector).toMatchObject({ stroke: '#aa3300', colorRefs: { stroke: 2 } })
		expect(await readShape(page, 'P')).toMatchObject({ colorRefs: { textColor: 2 } })
		expect(await readShape(page, 'R')).toMatchObject({ colorRefs: { stroke: 2 } })
	})

	test('One undo gives back the slot and the elements', async ({ page }) => {
		await seed(page, twoPages())
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
		await undo(page)
		expect(await readDocumentColors(page)).toEqual([SKY])
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#336699'))
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#336699')
		expect((await pageShapes(page, 'page-1'))[0]?.stroke).toBe('#336699')
		expect(await currentPage(page)).toBe('page-0')
		await redo(page)
		expect(await readDocumentColors(page)).toEqual([{ slot: 2, hex: '#aa3300' }])
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#aa3300'))
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
		expect((await pageShapes(page, 'page-1'))[0]?.stroke).toBe('#aa3300')
		expect(await currentPage(page)).toBe('page-0')
	})

	test('An element with the same hex but no reference is left alone', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...rect('R', 400, 100), stroke: '#336699' }],
			documentColors: [SKY],
		})
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		expect(await readDocumentColors(page)).toEqual([{ slot: 2, hex: '#aa3300' }])
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#336699')
	})

	test('Clearing a slot keeps the colors and drops the references', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...turf('T', 300, 200, 393, 112), iconFill: '#336699', colorRefs: { iconFill: 2 } },
			],
			documentColors: [SKY],
		})
		await openProperties(page)
		await colorClear(page, 2).click()
		await applyProperties(page)
		await expect(page.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#336699')
		expect(await readShape(page, 'T')).not.toHaveProperty('colorRefs')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect(page.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#336699')
	})

	test('Renaming a slot changes no element', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...postIt('P', 100, 100, 200, 200, 'Plan'),
					textColor: '#336699',
					colorRefs: { textColor: 2 },
				},
			],
			documentColors: [{ ...SKY, name: 'Sky' }],
		})
		const before = await readHistory(page)
		await setDocumentColors(page, [{ slot: 2, name: 'Ocean' }])
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		expect(await readDocumentColors(page)).toEqual([{ ...SKY, name: 'Ocean' }])
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#336699'))
		await undo(page)
		expect(await readDocumentColors(page)).toEqual([{ ...SKY, name: 'Sky' }])
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#336699'))
	})

	test('Apply with unchanged colors adds no step', async ({ page }) => {
		await seed(page, {
			shapes: [base('B', 100, 100)],
			settings: { nonOverlap: true, guides: false },
			documentColors: [SKY],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await drag(page, { x: 200, y: 200 }, { x: 300, y: 200 })
		expect((await readShapes(page))[0]).toMatchObject({ x: 200 })
		await undo(page)
		expect((await readShapes(page))[0]).toMatchObject({ x: 100 })
		await setProperties(page, { title: 'Plan' })
		await redo(page)
		expect((await readShapes(page))[0]).toMatchObject({ x: 200 })
	})

	test('The colors are undone and the title is kept', async ({ page }) => {
		await openProperties(page)
		await propertiesTitle(page).fill('Plan')
		await fillDocumentColors(page, [{ slot: 1, hex: '#336699' }])
		await applyProperties(page)
		expect(await readDocumentColors(page)).toEqual([{ slot: 1, hex: '#336699' }])
		await undo(page)
		expect(await readDocumentColors(page)).toEqual([])
		await openProperties(page)
		await expectSlots(page, {})
		await expect(propertiesTitle(page)).toHaveValue('Plan')
	})

	test('Applying document colors marks the document', async ({ page }) => {
		expect(await page.title()).toBe('TimeToUnfix')
		await setDocumentColors(page, [{ slot: 1, hex: '#336699' }])
		await expect.poll(() => page.title()).toBe('• TimeToUnfix')
		await undo(page)
		await expect.poll(() => page.title()).toBe('TimeToUnfix')
	})
})

test.describe('The Properties dialog sets the text sizes of the document', () => {
	test('A new document shows every text size empty', async ({ page }) => {
		await openProperties(page)
		const section = textSizesSection(page)
		await expect(section).toBeVisible()
		await expect(section).toHaveAccessibleName('Text sizes')
		await expect(section.getByRole('heading', { name: 'Text sizes' })).toBeVisible()
		// After the Document colors section, before the buttons.
		const after = await documentColorsSection(page).evaluate(
			(colors, sizes) =>
				sizes !== null &&
				(colors.compareDocumentPosition(sizes) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
			await section.elementHandle(),
		)
		expect(after).toBe(true)
		const rows = await section
			.locator('[data-testid^="properties-text-size-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(rows).toEqual(FAMILIES.map((f) => `properties-text-size-${f}`))
		await expectRows(page, {})
		const placeholders = []
		for (const family of FAMILIES) {
			placeholders.push(await sizeField(page, family).getAttribute('placeholder'))
		}
		expect(placeholders).toEqual(['8', '8', '14', '14', '14', '72', '16', '16', '14', '12', '12'])
	})

	test('The dialog shows the text sizes of the document', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({
				document: { shapes: [], settings: settingsWithSizes({ avatarName: 12, legend: 10 }) },
			}),
		)
		await openProperties(opened)
		await expectRows(opened, { avatarName: 12, legend: 10 })
	})

	test('The frame names row is a screen size', async ({ page }) => {
		await openProperties(page)
		await expect(sizeRow(page, 'frameName')).toContainText('Frame names (on screen)')
		await expect(sizeField(page, 'frameName')).toHaveAccessibleName(/Frame names \(on screen\)/)
	})

	test('Plus in an empty row starts from its placeholder', async ({ page }) => {
		await seed(page, { shapes: [avatar('V', 300, 300, { text: 'Alice' })] })
		await openProperties(page)
		await sizePlus(page, 'avatarName').click()
		await sizePlus(page, 'avatarName').click()
		await expect(sizeField(page, 'avatarName')).toHaveValue('10')
		expect(await fontSizeOf(page, 'V')).toBe(8)
		expect(await readTextSizes(page)).toEqual({})
	})

	test('A typed text size is brought back within the bounds', async ({ page }) => {
		await openProperties(page)
		await typeRowSize(page, 'postIt', '300')
		await expect(sizeField(page, 'postIt')).toHaveValue('200')
		await expect(sizePlus(page, 'postIt')).toBeDisabled()
		await typeRowSize(page, 'crewTitle', '2', 'Tab')
		await expect(sizeField(page, 'crewTitle')).toHaveValue('6')
		await expect(sizeMinus(page, 'crewTitle')).toBeDisabled()
		// An entry that is not a number shows the value of the row again.
		await typeRowSize(page, 'crewTitle', 'abc')
		await expect(sizeField(page, 'crewTitle')).toHaveValue('6')
		await expect(propertiesDialog(page)).toBeVisible()
		expect(await readTextSizes(page)).toEqual({})
	})

	test('Cancel writes no text size', async ({ page }) => {
		await seed(page, { shapes: [avatar('V', 300, 300, { text: 'Alice' })] })
		const before = await readHistory(page)
		await openProperties(page)
		await typeRowSize(page, 'avatarName', '12')
		await expect(sizeField(page, 'avatarName')).toHaveValue('12')
		await propertiesCancel(page).click()
		await expect(propertiesDialog(page)).toBeHidden()
		expect(await fontSizeOf(page, 'V')).toBe(8)
		expect(await readTextSizes(page)).toEqual({})
		expect(await readHistory(page)).toEqual(before)
		await openProperties(page)
		await expectRows(page, {})
	})

	test('Escape writes no text size', async ({ page }) => {
		await seed(page, { shapes: [avatar('V', 300, 300, { text: 'Alice' })] })
		const before = await readHistory(page)
		await openProperties(page)
		await sizeField(page, 'avatarName').fill('12')
		await pressEscape(page)
		await expect(propertiesDialog(page)).toBeHidden()
		expect(await fontSizeOf(page, 'V')).toBe(8)
		expect(await readTextSizes(page)).toEqual({})
		expect(await readHistory(page)).toEqual(before)
	})
})

test.describe('The Properties dialog sets the text sizes of the document', () => {
	test('Apply with every text size empty changes nothing', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 100, 100, 200, 200, 'Plan'),
				{ id: 'C', kind: 'crewGovernance', x: 400, y: 100, w: 303, h: 44, text: 'Ops' },
				avatar('V', 500, 400, { text: 'Alice' }),
			],
		})
		const fitted = await fontSizeOf(page, 'P')
		const before = await readHistory(page)
		await setProperties(page, { title: 'Plan' })
		expect(await fontSizeOf(page, 'P')).toBe(fitted)
		expect(await fontSizeOf(page, 'C')).toBe(14)
		expect(await fontSizeOf(page, 'V')).toBe(8)
		expect(await readHistory(page)).toEqual(before)
		expect(await readTextSizes(page)).toEqual({})
	})

	test('Auto empties a row', async ({ page }) => {
		await seed(page, { shapes: [], settings: settingsWithSizes({ postIt: 30 }) })
		await openProperties(page)
		await expectRows(page, { postIt: 30 })
		await sizeAuto(page, 'postIt').click()
		await expect(sizeField(page, 'postIt')).toHaveValue('')
		await applyProperties(page)
		expect(await readTextSizes(page)).toEqual({})
		await openProperties(page)
		await expect(sizeField(page, 'postIt')).toHaveValue('')
		await expect(sizeField(page, 'postIt')).toHaveAttribute('placeholder', '72')
		await expect(sizeAuto(page, 'postIt')).toHaveAttribute('aria-pressed', 'true')
	})

	test('The text size controls work with the keyboard', async ({ page }) => {
		await openProperties(page)
		const focused = () =>
			page.evaluate(() => {
				const active = document.activeElement
				const row = active?.closest('[data-testid^="properties-text-size-"]')
				return {
					id: active?.getAttribute('data-testid') ?? '',
					row: row?.getAttribute('data-testid')?.replace('properties-text-size-', '') ?? '',
					name: active?.getAttribute('aria-label') ?? '',
				}
			})
		// One full turn of Tab reaches every control of the eleven rows, each with a name.
		const reached = new Map<string, string>()
		for (let i = 0; i < 160; i++) {
			await page.keyboard.press('Tab')
			const { id, row, name } = await focused()
			if (row !== '') reached.set(`${row}/${id}`, name)
		}
		for (const family of FAMILIES) {
			for (const control of [
				'text-size-minus',
				'text-size-input',
				'text-size-plus',
				'text-size-auto',
			]) {
				expect(reached.get(`${family}/${control}`), `${family}/${control}`).toBeTruthy()
			}
		}
		expect(reached.get('avatarName/text-size-input')).toBe('Avatar names, Text size')
		expect(reached.get('avatarName/text-size-plus')).toBe('Increase text size')
		// Tab to the field of the avatar names, type 12, Tab to Apply and press Enter.
		const at = async () => {
			const f = await focused()
			return `${f.row}/${f.id}`
		}
		for (let i = 0; i < 160 && (await at()) !== 'avatarName/text-size-input'; i++) {
			await page.keyboard.press('Tab')
		}
		await expect(sizeField(page, 'avatarName')).toBeFocused()
		await page.keyboard.type('12')
		for (let i = 0; i < 160 && (await focused()).id !== 'properties-apply'; i++) {
			await page.keyboard.press('Tab')
		}
		await expect(propertiesApply(page)).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(propertiesDialog(page)).toBeHidden()
		expect(await readTextSizes(page)).toEqual({ avatarName: 12 })
	})
})

test.describe('Applying the text sizes is one undo step that every element of the family follows', () => {
	/** "Alice" on the first page, "Bob" on the second. */
	const twoPages = () =>
		paged(
			[avatar('A', 300, 300, { text: 'Alice' })],
			[{ id: 'page-1', name: 'Page 2', shapes: [avatar('B', 300, 300, { text: 'Bob' })] }],
		)

	test('Avatar names at 12 draw every avatar name at 12', async ({ page }) => {
		await seed(page, twoPages())
		await setTextSizes(page, { avatarName: 12 })
		await expect.poll(() => fontSizeOf(page, 'A')).toBe(12)
		expect(await readTextSizes(page)).toEqual({ avatarName: 12 })
		expect((await readShape(page, 'A')).fontSize).toBeUndefined()
		await switchPage(page, 'page-1')
		await expect.poll(() => fontSizeOf(page, 'B')).toBe(12)
	})

	test('One undo gives back the avatar names at 8', async ({ page }) => {
		await seed(page, twoPages())
		await setTextSizes(page, { avatarName: 12 })
		await expect.poll(() => fontSizeOf(page, 'A')).toBe(12)
		await undo(page)
		await expect.poll(() => fontSizeOf(page, 'A')).toBe(8)
		expect(await currentPage(page)).toBe('page-0')
		await openProperties(page)
		await expectRows(page, {})
		await propertiesCancel(page).click()
		await expect(propertiesDialog(page)).toBeHidden()
		await redo(page)
		await expect.poll(() => fontSizeOf(page, 'A')).toBe(12)
		expect(await currentPage(page)).toBe('page-0')
	})

	test('Apply with unchanged text sizes adds no step', async ({ page }) => {
		await seed(page, {
			shapes: [base('B', 100, 100)],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await drag(page, { x: 200, y: 200 }, { x: 300, y: 200 })
		expect((await readShapes(page))[0]).toMatchObject({ x: 200 })
		await undo(page)
		expect((await readShapes(page))[0]).toMatchObject({ x: 100 })
		await setProperties(page, { title: 'Plan' })
		await redo(page)
		expect((await readShapes(page))[0]).toMatchObject({ x: 200 })
	})

	test('Colors and text sizes of one Apply are one step', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...rect('R', 400, 100), stroke: '#336699', colorRefs: { stroke: 2 } }],
			documentColors: [{ slot: 2, hex: '#336699' }],
		})
		const before = await readHistory(page)
		await openProperties(page)
		await fillDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await typeRowSize(page, 'postIt', '30')
		await applyProperties(page)
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
		expect(await readTextSizes(page)).toEqual({ postIt: 30 })
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#336699')
		expect(await readTextSizes(page)).toEqual({})
		await redo(page)
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
		expect(await readTextSizes(page)).toEqual({ postIt: 30 })
	})

	test('Post-its at 30 grow in the same step', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 100, 200, 200, 'a\nb\nc\nd\ne\nf\ng\nh')] })
		const fitted = await fontSizeOf(page, 'P')
		const before = await readHistory(page)
		await setTextSizes(page, { postIt: 30 })
		await expect.poll(() => fontSizeOf(page, 'P')).toBe(30)
		expect((await readShape(page, 'P')).h).toBeGreaterThan(200)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect((await readShape(page, 'P')).h).toBe(200)
		await expect.poll(() => fontSizeOf(page, 'P')).toBe(fitted)
	})

	test('Applying text sizes marks the document', async ({ page }) => {
		expect(await page.title()).toBe('TimeToUnfix')
		await setTextSizes(page, { avatarName: 12 })
		await expect.poll(() => page.title()).toBe('• TimeToUnfix')
		await undo(page)
		await expect.poll(() => page.title()).toBe('TimeToUnfix')
	})
})
