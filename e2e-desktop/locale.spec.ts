import { rm } from 'node:fs/promises'
import type { ElectronApplication } from '@playwright/test'
import { base, dragShapeBy, readDocument, readHistory, readShapes } from '../e2e/helpers'
import {
	chooseMenuItem,
	chooseMenuLanguage,
	focusWindow,
	menuItems,
	recentMenu,
} from './helpers/menu'
import {
	applicationEnded,
	closeWindow,
	expect,
	modifyWindow,
	openThrough,
	press,
	quitApp,
	replaceByFolder,
	savedShapes,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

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

test.describe('The menu follows the language of the document of the focused window, English by default', () => {
	test('A French host gives an English menu and page', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		expect(await labels(s.app)).toEqual(ENGLISH)
		const top = await s.app.evaluate(
			({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label) ?? [],
		)
		expect(top).toEqual(expect.arrayContaining(['File', 'Edit']))
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('en')
		await expect(s.page.getByTestId('save-button')).toHaveAttribute('aria-label', 'Save')
		// The document records no language: it reads as English, not as the host.
		expect((await readDocument(s.page)).language).toBeUndefined()
	})

	test('A regional French host gives English too', async ({ start }) => {
		const s = await start({ lang: 'fr-CA' })
		expect((await labels(s.app)).saveAs).toBe('Save As...')
		expect(await s.page.evaluate(() => document.documentElement.lang)).toBe('en')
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
		await expectMenu(s.app, ENGLISH)
		await chooseMenuLanguage(s.app, 'fr')
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		await expectMenu(s.app, FRENCH)
		await expect(s.page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Ouvrir')
		await expect(s.page.locator('html')).toHaveAttribute('lang', 'fr')
		// Rebuilding the menu opens no window.
		expect(s.app.windows()).toHaveLength(windows)
	})

	test('Desktop: an opened file brings its menu language', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await focusWindow(s.app, s.page)
		await expectMenu(s.app, ENGLISH)
		const path = await writeDoc(s.dialogs.dir, 'french.ttufx', {
			document: { shapes: [], language: 'fr' },
		})
		const opened = await openThrough(s, s.page, path)
		expect((await readDocument(opened)).language).toBe('fr')
		await focusWindow(s.app, opened)
		await expectMenu(s.app, FRENCH)
		// The first window still follows its own document, which records no language.
		await focusWindow(s.app, s.page)
		await expectMenu(s.app, ENGLISH)
	})

	test('Desktop: the menu of a window without a language is English', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await focusWindow(s.app, s.page)
		await expect((await readDocument(s.page)).language).toBeUndefined()
		await expectMenu(s.app, ENGLISH)
		// Choosing French records it and the menu follows; the host never made it French.
		await chooseMenuLanguage(s.app, 'fr')
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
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

/** A press on the left edge of the Base `A`, away from its members and from its handles. */
const A_OUTLINE = { x: 100, y: 200 }
/** A press on the left edge of the Base `B`. */
const B_OUTLINE = { x: 500, y: 200 }

const FRENCH_QUESTION = 'Voulez-vous enregistrer les modifications ?'
const FRENCH_ANSWERS = ['Enregistrer', 'Ne pas enregistrer', 'Annuler']
const ENGLISH_QUESTION = 'Do you want to save the changes?'
const ENGLISH_ANSWERS = ['Save', "Don't Save", 'Cancel']

test.describe('The dialogs of the shell speak the language of the window, English by default', () => {
	test('A French host asks in English', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await modifyWindow(s.page)
		const title = await titleOf(s.app, s.page)
		await closeWindow(s.app, s.page)

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const calls = await s.dialogs.messageCalls()
		expect(calls[0]).toMatchObject({
			message: ENGLISH_QUESTION,
			buttons: ENGLISH_ANSWERS,
			// The question names the window with the title the window shows.
			detail: title,
		})
		await s.dialogs.answerMessageBox(1)
		await expect.poll(() => s.app.windows()).toHaveLength(0)
	})

	test('A document that records French asks in French', async ({ start }) => {
		const s = await start({ lang: 'en-US' })
		await chooseMenuLanguage(s.app, 'fr')
		await modifyWindow(s.page)
		const title = await titleOf(s.app, s.page)
		await closeWindow(s.app, s.page)

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const calls = await s.dialogs.messageCalls()
		expect(calls[0]).toMatchObject({
			message: FRENCH_QUESTION,
			buttons: FRENCH_ANSWERS,
			detail: title,
		})
		await s.dialogs.answerMessageBox(1)
		await expect.poll(() => s.app.windows()).toHaveLength(0)
	})

	test('The question follows the language of the document', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await chooseMenuLanguage(s.app, 'fr')
		await chooseMenuLanguage(s.app, 'en')
		await modifyWindow(s.page)
		await closeWindow(s.app, s.page)

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const calls = await s.dialogs.messageCalls()
		expect(calls[0]).toMatchObject({ message: ENGLISH_QUESTION, buttons: ENGLISH_ANSWERS })
		await s.dialogs.answerMessageBox(1)
		await expect.poll(() => s.app.windows()).toHaveLength(0)
	})

	test('The refusal of a file in use follows the language of the window', async ({ start }) => {
		// An English host, so that the French message can only come from the document of the window.
		const s = await start({ lang: 'en-US' })
		const french = await writeDoc(s.dialogs.dir, 'french.ttufx', {
			document: { shapes: [base('A', 100, 100)], language: 'fr' },
		})
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', {
			document: { shapes: [base('B', 500, 100)] },
		})
		const first = await openThrough(s, s.page, french)
		await openThrough(s, first, other)
		await dragShapeBy(first, 'A', { x: 80, y: 0 }, A_OUTLINE)

		await s.dialogs.answerSave(other)
		await press(first, 'saveAs')

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const calls = await s.dialogs.messageCalls()
		expect(calls[0]).toMatchObject({
			message: 'Ce fichier est ouvert dans une autre fenêtre.',
			detail: 'other.ttufx',
			buttons: ['OK'],
		})
	})

	test('Two windows ask in their own language as the quit goes', async ({ start }) => {
		// A German host gives the English words, so only the first window's document makes it French.
		const s = await start({ lang: 'de' })
		const french = await writeDoc(s.dialogs.dir, 'french.ttufx', {
			document: { shapes: [base('A', 100, 100)], language: 'fr' },
		})
		const english = await writeDoc(s.dialogs.dir, 'english.ttufx', {
			document: { shapes: [base('B', 500, 100)], language: 'en' },
		})
		const first = await openThrough(s, s.page, french)
		const second = await openThrough(s, first, english)
		await dragShapeBy(first, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await dragShapeBy(second, 'B', { x: 80, y: 0 }, B_OUTLINE)
		const shapes = [await readShapes(first), await readShapes(second)]
		const histories = [await readHistory(first), await readHistory(second)]

		// Both answers discard, so the files show that no dialog touched a document.
		await s.dialogs.answerMessageBox(1, 1)
		await quitApp(s.app)

		await expect.poll(() => applicationEnded(s.app)).toBe(true)
		const calls = await s.dialogs.messageCalls()
		expect(calls.map((c) => c.message)).toEqual([FRENCH_QUESTION, ENGLISH_QUESTION])
		expect(calls[0]?.buttons).toEqual(FRENCH_ANSWERS)
		expect(calls[1]?.buttons).toEqual(ENGLISH_ANSWERS)
		// The document, the file and the history of neither window changed with its dialog.
		expect((await savedShapes(french))?.length).toBe(1)
		expect((await savedShapes(english))?.length).toBe(1)
		expect(histories).toEqual([
			{ undo: 1, redo: 0 },
			{ undo: 1, redo: 0 },
		])
		expect(shapes.map((shapes) => shapes.length)).toEqual([1, 1])
	})
})

const RECENT_FRENCH = { label: 'Ouvrir un fichier récent', clear: 'Effacer le menu' }
const RECENT_ENGLISH = { label: 'Open Recent', clear: 'Clear menu' }

/** The words of the Open Recent submenu of the application menu, as the user reads them. */
async function recentWords(app: ElectronApplication): Promise<{ label: string; clear: string }> {
	const menu = await recentMenu(app)
	return { label: menu.label, clear: menu.clear.label }
}

test.describe('The Open Recent menu speaks the language of the window', () => {
	test('The recent menu follows the language of the window', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, plan)
		// One window is left, whose document records no language: the menu is English.
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		await expect.poll(() => recentWords(s.app)).toEqual(RECENT_ENGLISH)
		const windows = s.app.windows().length
		// A mark of this page: a reload would lose it.
		await s.page.evaluate(() => {
			;(window as unknown as { __noReload?: boolean }).__noReload = true
		})

		await chooseMenuItem(s.app, 'language-fr')

		await expect.poll(() => recentWords(s.app)).toEqual(RECENT_FRENCH)
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		expect(s.app.windows()).toHaveLength(windows)
		expect(
			await s.page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload),
		).toBe(true)
	})

	test('A missing file is reported in the language of the window', async ({ start }) => {
		// An English host, so that the French words can only come from the document of the window.
		const s = await start({ lang: 'en-US' })
		// The window that stays records French, and holds no file of its own.
		await chooseMenuItem(s.app, 'language-fr')
		// The command reaches the page by an asynchronous message: wait for its effect.
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		const french = await writeDoc(s.dialogs.dir, 'french.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, french)
		// The window of the file closes, so that the entry, not the window, is what answers.
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		await rm(french)

		await chooseMenuItem(s.app, 'recent-0')

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call).toMatchObject({
			message: "Ce fichier n'existe plus.",
			detail: 'french.ttufx',
			buttons: ['OK'],
		})
		// No window was opened, and the window that answered keeps its document.
		expect(s.app.windows()).toHaveLength(1)
		expect((await readDocument(s.page)).language).toBe('fr')
	})

	test('A file that cannot be opened is reported in the language of the window', async ({
		start,
	}) => {
		// A French host, so that the English words can only come from the document of the window.
		const s = await start({ lang: 'fr' })
		await chooseMenuItem(s.app, 'language-en')
		// The command reaches the page by an asynchronous message: wait for its effect.
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('en')
		const english = await writeDoc(s.dialogs.dir, 'english.ttufx', {
			document: { shapes: [base('A', 100, 100)] },
		})
		const opened = await openThrough(s, s.page, english)
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		// The file is replaced by a folder of the same name: it can be read as nothing.
		await replaceByFolder(english)

		await chooseMenuItem(s.app, 'recent-0')

		await expect.poll(() => s.dialogs.messageCalls()).toHaveLength(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call).toMatchObject({
			message: 'This file could not be opened.',
			detail: 'english.ttufx',
			buttons: ['OK'],
		})
		expect(s.app.windows()).toHaveLength(1)
		expect((await readDocument(s.page)).language).toBe('en')
	})

	test('Two windows show their own recent words in turn', async ({ start }) => {
		// A German host gives the English words, so neither set is the host's by accident.
		const s = await start({ lang: 'de' })
		const french = await writeDoc(s.dialogs.dir, 'french.ttufx', {
			document: { shapes: [base('A', 100, 100)], language: 'fr' },
		})
		const english = await writeDoc(s.dialogs.dir, 'english.ttufx', {
			document: { shapes: [base('B', 500, 100)], language: 'en' },
		})
		const first = await openThrough(s, s.page, french)
		const second = await openThrough(s, first, english)

		await focusWindow(s.app, first)
		await expect.poll(() => recentWords(s.app)).toEqual(RECENT_FRENCH)
		await focusWindow(s.app, second)
		await expect.poll(() => recentWords(s.app)).toEqual(RECENT_ENGLISH)

		// Moving the focus changed neither document.
		expect((await readDocument(first)).language).toBe('fr')
		expect((await readDocument(second)).language).toBe('en')
	})
})
