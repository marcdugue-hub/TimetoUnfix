import type { ElectronApplication, Page } from '@playwright/test'
import { readDocument } from '../e2e/helpers'
import { menuItems } from './helpers/menu'
import { expect, openThrough, test, writeDoc } from './helpers/session'

const IDS = ['open', 'save', 'saveAs', 'undo', 'redo', 'duplicate']

const FRENCH = {
	open: 'Ouvrir…',
	save: 'Enregistrer',
	saveAs: 'Enregistrer sous…',
	undo: 'Annuler',
	redo: 'Rétablir',
	duplicate: 'Dupliquer',
}
const ENGLISH = {
	open: 'Open...',
	save: 'Save',
	saveAs: 'Save As...',
	undo: 'Undo',
	redo: 'Redo',
	duplicate: 'Duplicate',
}

async function labels(app: ElectronApplication): Promise<Record<string, string>> {
	const items = await menuItems(app)
	return Object.fromEntries(IDS.map((id) => [id, items.find((i) => i.id === id)?.label ?? '']))
}

/** Waits for the menu to be the one expected: it is rebuilt when the focus or a document changes. */
async function expectMenu(
	app: ElectronApplication,
	expected: Record<string, string>,
): Promise<void> {
	await expect.poll(() => labels(app)).toEqual(expected)
}

/**
 * Gives a window the focus the way the application sees it. The window server of the machine is
 * asked first (`show`, `focus`), and the `browser-window-focus` event is then reported with that
 * window, as Electron reports it when the focus really moves: a headless or locked session, where
 * the application cannot become active, still exercises the handler the shell runs on a focus
 * change instead of reading the menu of another window.
 */
async function focusWindow(app: ElectronApplication, page: Page): Promise<void> {
	const id = await (await app.browserWindow(page)).evaluate((w) => w.id)
	await app.evaluate(({ app, BrowserWindow }, target) => {
		const win = BrowserWindow.fromId(target)
		if (!win) throw new Error(`no window ${target}`)
		app.focus({ steal: true })
		win.show()
		win.focus()
		app.emit('browser-window-focus', {}, win)
	}, id)
}

/** Chooses a language with the language control of a page, as the user does. */
async function chooseLanguageIn(page: Page, name: 'English' | 'Français'): Promise<void> {
	await page.getByTestId('language-button').click()
	await page.getByRole('menuitemradio', { name }).click()
}

test.describe('The menu follows the language of the document of the focused window', () => {
	test('A French host gives a French menu and page', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		expect(await labels(s.app)).toEqual(FRENCH)
		const top = await s.app.evaluate(
			({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label) ?? [],
		)
		expect(top).toEqual(expect.arrayContaining(['Fichier', 'Édition']))
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('fr')
		await expect(s.page.getByTestId('save-button')).toHaveAttribute('aria-label', 'Enregistrer')
		// The document records no language: the menu is the one of the host.
		expect((await readDocument(s.page)).language).toBeUndefined()
	})

	test('A regional French gives French too', async ({ start }) => {
		const s = await start({ lang: 'fr-CA' })
		expect((await labels(s.app)).saveAs).toBe('Enregistrer sous…')
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('fr')
	})

	test('Another locale gives English', async ({ start }) => {
		const s = await start({ lang: 'de' })
		expect(await labels(s.app)).toEqual(ENGLISH)
		const top = await s.app.evaluate(
			({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label) ?? [],
		)
		expect(top).toEqual(expect.arrayContaining(['File', 'Edit']))
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('en')
		await expect(s.page.getByTestId('save-button')).toHaveAttribute('aria-label', 'Save')
		// The document records no language: the menu is the one of the host.
		expect((await readDocument(s.page)).language).toBeUndefined()
	})

	test('Desktop: the menu follows the language of the document', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		const windows = s.app.windows().length
		await chooseLanguageIn(s.page, 'English')
		expect((await readDocument(s.page)).language).toBe('en')
		await expectMenu(s.app, ENGLISH)
		await expect(s.page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Open')
		// Rebuilding the menu opens no window.
		expect(s.app.windows()).toHaveLength(windows)
	})

	test('Desktop: an opened file brings its menu language', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await focusWindow(s.app, s.page)
		await expectMenu(s.app, FRENCH)
		const path = await writeDoc(s.dialogs.dir, 'english.ttufx', {
			document: { shapes: [], language: 'en' },
		})
		const opened = await openThrough(s, s.page, path)
		expect((await readDocument(opened)).language).toBe('en')
		await focusWindow(s.app, opened)
		await expectMenu(s.app, ENGLISH)
		// The first window still follows its own document, which records no language.
		await focusWindow(s.app, s.page)
		await expectMenu(s.app, FRENCH)
	})

	test("Desktop: the menu of a window without a language is the host's", async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await focusWindow(s.app, s.page)
		await expect((await readDocument(s.page)).language).toBeUndefined()
		await expectMenu(s.app, FRENCH)
		// Choosing French records it, and the menu stays French.
		await chooseLanguageIn(s.page, 'Français')
		expect((await readDocument(s.page)).language).toBe('fr')
		await expectMenu(s.app, FRENCH)
	})

	test('Desktop: two windows show two menus in turn', async ({ start }) => {
		// A German host gives the English menu, so neither menu is the host's.
		const s = await start({ lang: 'de' })
		const french = await writeDoc(s.dialogs.dir, 'french.ttufx', {
			document: { shapes: [], language: 'fr' },
		})
		const english = await writeDoc(s.dialogs.dir, 'english.ttufx', {
			document: { shapes: [], language: 'en' },
		})
		const first = await openThrough(s, s.page, french)
		const second = await openThrough(s, first, english)
		await focusWindow(s.app, first)
		await expectMenu(s.app, FRENCH)
		expect((await readDocument(first)).language).toBe('fr')
		expect((await readDocument(second)).language).toBe('en')
		await focusWindow(s.app, second)
		await expectMenu(s.app, ENGLISH)
		// Moving the focus changed neither document.
		expect((await readDocument(first)).language).toBe('fr')
		expect((await readDocument(second)).language).toBe('en')
	})
})
