import { expect, type Page, test } from '@playwright/test'
import { bar, chooseLanguage, frame, openEditor, openExport, seed } from './helpers'

/**
 * The PDF format in the web build (spec `export`, "The PDF format needs the desktop application";
 * change `presentation-pdf`): the web host cannot print a PDF, so the format is shown disabled with
 * a tooltip. The PDF files themselves are tested in the desktop app (`tests/desktop/export-pdf.spec.ts`).
 */

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

const pdfOption = (page: Page) => page.getByTestId('export-format-pdf')
/** The label of the PDF radio button: a disabled input takes no pointer event, its label does. */
const pdfLabel = (page: Page) => page.locator('label', { has: pdfOption(page) })

test.describe('The PDF format needs the desktop application', () => {
	test('Web: the PDF format is disabled with a tooltip', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 1600, 200, 300, 44),
			],
		})
		await openExport(page)
		await expect(pdfOption(page)).toBeDisabled()
		await expect(pdfOption(page)).not.toBeChecked()
		await pdfLabel(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('PDF export needs the desktop application.')
		await expect(page.getByTestId('export-scope-presentation')).toBeDisabled()
		await expect(page.getByTestId('export-format-svg')).toBeChecked()
	})

	test('Web: the tooltip of the PDF format follows the language', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 200, 300, 44)] })
		await chooseLanguage(page, 'fr')
		await openExport(page)
		await pdfLabel(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText(
			"L'export PDF nécessite l'application de bureau.",
		)
	})
})
