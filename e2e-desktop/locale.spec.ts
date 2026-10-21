import { menuItems } from './helpers/menu'
import { expect, test } from './helpers/session'

const IDS = ['open', 'save', 'saveAs', 'undo', 'redo', 'duplicate']

async function labels(app: Parameters<typeof menuItems>[0]): Promise<Record<string, string>> {
	const items = await menuItems(app)
	return Object.fromEntries(IDS.map((id) => [id, items.find((i) => i.id === id)?.label ?? '']))
}

test.describe('The menu and the page follow the language of the host', () => {
	test('A French host gives a French menu and page', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		expect(await labels(s.app)).toEqual({
			open: 'Ouvrir…',
			save: 'Enregistrer',
			saveAs: 'Enregistrer sous…',
			undo: 'Annuler',
			redo: 'Rétablir',
			duplicate: 'Dupliquer',
		})
		const top = await s.app.evaluate(
			({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label) ?? [],
		)
		expect(top).toEqual(expect.arrayContaining(['Fichier', 'Édition']))
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('fr')
		await expect(s.page.getByTestId('save-button')).toHaveAttribute('aria-label', 'Enregistrer')
	})

	test('A regional French gives French too', async ({ start }) => {
		const s = await start({ lang: 'fr-CA' })
		expect((await labels(s.app)).saveAs).toBe('Enregistrer sous…')
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('fr')
	})

	test('Another locale gives English', async ({ start }) => {
		const s = await start({ lang: 'de' })
		expect(await labels(s.app)).toEqual({
			open: 'Open...',
			save: 'Save',
			saveAs: 'Save As...',
			undo: 'Undo',
			redo: 'Redo',
			duplicate: 'Duplicate',
		})
		const top = await s.app.evaluate(
			({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label) ?? [],
		)
		expect(top).toEqual(expect.arrayContaining(['File', 'Edit']))
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('en')
		await expect(s.page.getByTestId('save-button')).toHaveAttribute('aria-label', 'Save')
	})
})
