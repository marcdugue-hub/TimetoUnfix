import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	base,
	buildTtufx,
	click,
	createShape,
	openEditor,
	openFile,
	pressedTools,
	readDocument,
	seed,
	selectedIds,
} from './helpers'

const language = (page: Page) => page.getByTestId('language-select')
const paletteNames = (page: Page) =>
	page.getByTestId('palette').getByRole('button').allTextContents()

const FRENCH = {
	open: 'Ouvrir',
	save: 'Enregistrer',
	palette: ['Base', 'Turf', 'Barre Crew', 'Post-it'],
	nonOverlap: 'Les Bases ne se chevauchent pas',
}
const ENGLISH = {
	open: 'Open',
	save: 'Save',
	palette: ['Base', 'Turf', 'Crew bar', 'Post-it'],
	nonOverlap: 'Bases do not overlap',
}

async function expectLabels(page: Page, labels: typeof FRENCH): Promise<void> {
	await expect(page.getByTestId('open-button')).toHaveText(labels.open)
	await expect(page.getByTestId('save-button')).toHaveText(labels.save)
	expect(await paletteNames(page)).toEqual(labels.palette)
	await expect(page.getByTestId('non-overlap-switch')).toContainText(labels.nonOverlap)
}

test.describe('The interface speaks French or English', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-CA' })

		test('A French locale starts in French', async ({ page }) => {
			await openEditor(page)
			await expectLabels(page, FRENCH)
			await expect(language(page)).toHaveValue('fr')
			await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
		})

		test('Messages follow the language', async ({ page }) => {
			await openEditor(page)
			await openFile(page, buildTtufx({ omit: ['document.json'] }))
			await expect(page.getByRole('alert')).toContainText('pas un document valide')
			await language(page).selectOption('en')
			await expect(page.getByRole('alert')).toContainText('not a valid document')
			await language(page).selectOption('fr')
			await openFile(page, buildTtufx({ manifest: { format: 'ttufx', formatVersion: 3 } }))
			await expect(page.getByRole('alert')).toContainText('plus récente')
		})
	})

	test.describe('with a German locale', () => {
		test.use({ locale: 'de-DE' })

		test('Any other locale starts in English', async ({ page }) => {
			await openEditor(page)
			await expectLabels(page, ENGLISH)
			await expect(language(page)).toHaveValue('en')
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
			await language(page).selectOption('fr')
			await expectLabels(page, FRENCH)
			await expect(language(page)).toHaveAccessibleName('Langue')
			expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(
				1,
			)
		})

		test('Switching leaves the session as it is', async ({ page }) => {
			await openEditor(page)
			await seed(page, { shapes: [base('A', 100, 100)] })
			await click(page, { x: 100, y: 200 })
			await page.getByTestId('palette-crewBar').click()
			const document = await readDocument(page)
			await language(page).selectOption('fr')
			expect(await selectedIds(page)).toEqual(['A'])
			expect(await pressedTools(page)).toEqual(['crewBar'])
			expect(await readDocument(page)).toEqual(document)
		})
	})
})

test.describe('unFIX terms are not translated', () => {
	test.use({ locale: 'fr-FR' })

	test('Base and Turf keep their names', async ({ page }) => {
		await openEditor(page)
		await expect(page.getByTestId('palette-base')).toHaveText('Base')
		await expect(page.getByTestId('palette-turf')).toHaveText('Turf')
	})

	test('Crew keeps its name inside a translated phrase', async ({ page }) => {
		await openEditor(page)
		const text = (await page.getByTestId('palette-crewBar').textContent()) ?? ''
		expect(text).toContain('Crew')
		expect(text).not.toBe('Crew bar')
	})
})

test.describe('The document holds no interface text', () => {
	test('A document does not know its language', async ({ browser }) => {
		const documents = []
		for (const locale of ['fr-FR', 'en-US']) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditor(page)
			await seed(page, { shapes: [] })
			await createShape(page, 'base', { x: 400, y: 350 })
			await createShape(page, 'crewBar', { x: 400, y: 350 })
			await createShape(page, 'turf', { x: 900, y: 600 })
			documents.push(await readDocument(page))
			await context.close()
		}
		expect(documents[0]).toEqual(documents[1])
		expect(JSON.stringify(documents[0])).not.toMatch(/Crew bar|Barre/)
	})
})
