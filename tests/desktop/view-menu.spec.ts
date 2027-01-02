import type { ElectronApplication, Page } from '@playwright/test'
import {
	armTool,
	base,
	click,
	dragShapeBy,
	editingId,
	editorText,
	openProperties,
	pressedTools,
	pressLegend,
	propertiesApply,
	propertiesLanguage,
	readCamera,
	readDocument,
	readHistory,
	readLegend,
	seed,
	selectedIds,
	theLegend,
	undo,
	WORLD,
	wheel,
} from '../e2e/helpers'
import {
	checkedLanguage,
	chooseMenuItem,
	focusWindow,
	languageMenu,
	menuItems,
} from './helpers/menu'
import {
	closeWindow,
	expect,
	openThrough,
	press,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

const A_OUTLINE = { x: 100, y: 200 }

/** Waits for the checked item of the Language submenu: the menu is rebuilt as the focus moves. */
async function expectChecked(app: ElectronApplication, id: 'language-en' | 'language-fr') {
	await expect.poll(() => checkedLanguage(app)).toBe(id)
}

/** The label of a menu entry by id, in the menu as it is now. */
async function labelOf(app: ElectronApplication, id: string): Promise<string | undefined> {
	return (await menuItems(app)).find((i) => i.id === id)?.label
}

/** Sends a command to the first window from the main process, as the shell does (and as it must not). */
async function sendRaw(app: ElectronApplication, payload: unknown): Promise<void> {
	await app.evaluate(({ BrowserWindow }, value) => {
		BrowserWindow.getAllWindows()[0]?.webContents.send('ttufx:command', value)
	}, payload)
}

/** Records every command the page of a window receives through the host adapter. */
async function recordCommands(page: Page): Promise<void> {
	await page.evaluate(() => {
		const seen: unknown[] = []
		;(window as unknown as { __commands: unknown[] }).__commands = seen
		window.ttufx?.onCommand((payload: unknown) => {
			seen.push(payload)
		})
	})
}

const commandsOf = (page: Page) =>
	page.evaluate(() => (window as unknown as { __commands?: unknown[] }).__commands ?? [])

test.describe('The View menu holds a Language submenu', () => {
	test('The View menu holds two radio items and checks the current one', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await expect.poll(async () => (await languageMenu(s.app)).view).toBe('View')
		const menu = await languageMenu(s.app)
		expect(menu.bar).toEqual(expect.arrayContaining(['File', 'Edit', 'View', 'Window']))
		expect(menu.language).toBe('Language')
		expect(menu.items.map((i) => [i.id, i.label, i.type, i.checked])).toEqual([
			['language-en', 'English', 'radio', true],
			['language-fr', 'Français', 'radio', false],
		])
		// The document records no language: the check is the language in use, English.
		expect((await readDocument(s.page)).language).toBeUndefined()
	})

	test('Choosing a language in the menu changes the document, the interface, the menu and the legend', async ({
		start,
	}) => {
		const s = await start({ lang: 'fr' })
		await seed(s.page, {
			shapes: [{ id: 'G', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44 }],
		})
		await pressLegend(s.page)
		const legend = await theLegend(s.page)
		expect((await readLegend(s.page, legend.id)).rows.map((r) => r.name)).toContain(
			'Governance Crew',
		)
		const windows = s.app.windows().length
		await chooseMenuItem(s.app, 'language-fr')
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		await expect(s.page.locator('html')).toHaveAttribute('lang', 'fr')
		await expect(s.page.getByTestId('open-button')).toHaveAttribute('aria-label', 'Ouvrir')
		await expect.poll(() => labelOf(s.app, 'open')).toBe('Ouvrir…')
		await expectChecked(s.app, 'language-fr')
		const read = await readLegend(s.page, legend.id)
		expect(read.header).toBe('Légende')
		expect(read.rows.map((r) => r.name)).toContain('Crew gouvernance')
		// No window was opened by the choice.
		expect(s.app.windows()).toHaveLength(windows)
	})

	test('Choosing a language in the menu leaves the session as it is', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, {
			shapes: [
				{ id: 'M', kind: 'crewBar', x: 100, y: 100, w: 120, h: 40 },
				{ id: 'G', kind: 'crewGovernance', x: 100, y: 300, w: 452, h: 44 },
			],
		})
		await click(s.page, { x: 160, y: 120 })
		expect(await selectedIds(s.page)).toEqual(['M'])
		await armTool(s.page, 'crewBar')
		await wheel(s.page, { x: 400, y: 300 }, { y: 80 })
		const before = await readDocument(s.page)
		const camera = await readCamera(s.page)
		const history = await readHistory(s.page)
		await chooseMenuItem(s.app, 'language-fr')
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		expect(await selectedIds(s.page)).toEqual(['M'])
		expect(await pressedTools(s.page)).toEqual(['crewBar'])
		expect(await readCamera(s.page)).toEqual(camera)
		expect(await readHistory(s.page)).toEqual(history)
		const after = await readDocument(s.page)
		expect(after.shapes).toEqual(before.shapes)
		expect(after.settings).toEqual(before.settings)
		// A Governance Crew open for editing stays open, with its text.
		await s.page.keyboard.press('Escape')
		await click(s.page, { x: 300, y: 322 })
		await s.page.keyboard.press('Enter')
		await s.page.keyboard.type('Plan')
		expect(await editingId(s.page)).toBe('G')
		await chooseMenuItem(s.app, 'language-en')
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('en')
		expect(await editingId(s.page)).toBe('G')
		expect(await editorText(s.page)).toBe('Plan')
	})

	test('Choosing a language in the menu is not an undo step', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [base('A', 100, 100)], settings: { nonOverlap: true, guides: false } },
		})
		const opened = await openThrough(s, s.page, plan)
		await dragShapeBy(opened, 'A', { x: 80, y: 0 }, A_OUTLINE)
		await press(opened, 'save')
		await expect.poll(() => titleOf(s.app, opened)).toBe('plan.ttufx - TimeToUnfix')
		const history = await readHistory(opened)
		expect(history).toEqual({ undo: 1, redo: 0 })
		await focusWindow(s.app, opened)
		await chooseMenuItem(s.app, 'language-fr')
		await expect.poll(async () => (await readDocument(opened)).language).toBe('fr')
		// The same history, and the choice marked the document modified.
		expect(await readHistory(opened)).toEqual(history)
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
		await undo(opened)
		await expect.poll(async () => (await readDocument(opened)).shapes[0]?.x).toBe(100)
		expect((await readDocument(opened)).language).toBe('fr')
	})

	test('With two windows the menu follows the focused window', async ({ start }) => {
		// A German host gives the English menu, so neither window is the host's.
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
		await expectChecked(s.app, 'language-fr')
		await focusWindow(s.app, second)
		await expectChecked(s.app, 'language-en')
		await focusWindow(s.app, first)
		await expectChecked(s.app, 'language-fr')
		// Moving the focus changed neither document.
		expect((await readDocument(first)).language).toBe('fr')
		expect((await readDocument(second)).language).toBe('en')
	})

	test('The menu acts on the focused window only', async ({ start }) => {
		const s = await start({ lang: 'de' })
		const one = await writeDoc(s.dialogs.dir, 'one.ttufx', {
			document: { shapes: [], language: 'fr' },
		})
		const two = await writeDoc(s.dialogs.dir, 'two.ttufx', {
			document: { shapes: [], language: 'fr' },
		})
		const first = await openThrough(s, s.page, one)
		const second = await openThrough(s, first, two)
		await focusWindow(s.app, second)
		await expectChecked(s.app, 'language-fr')
		await chooseMenuItem(s.app, 'language-en')
		await expect.poll(async () => (await readDocument(second)).language).toBe('en')
		await expect(second.locator('html')).toHaveAttribute('lang', 'en')
		await settle(first)
		expect((await readDocument(first)).language).toBe('fr')
		await expect(first.locator('html')).toHaveAttribute('lang', 'fr')
	})

	test('A language chosen under a modal dialog changes nothing', async ({ start }) => {
		const s = await start({ lang: 'en' })
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', {
			document: { shapes: [], language: 'fr' },
		})
		const opened = await openThrough(s, s.page, plan)
		await focusWindow(s.app, opened)
		await expectChecked(s.app, 'language-fr')
		await openProperties(opened)
		await chooseMenuItem(s.app, 'language-en')
		await settle(opened)
		expect((await readDocument(opened)).language).toBe('fr')
		await expect(opened.locator('html')).toHaveAttribute('lang', 'fr')
		await expect(opened.getByTestId('properties-dialog')).toBeVisible()
		// The radio flipped under the click, and the menu goes back to the language in use.
		await expectChecked(s.app, 'language-fr')
	})

	test('The Properties selector and the menu agree', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await chooseMenuItem(s.app, 'language-fr')
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		await openProperties(s.page)
		await expect(propertiesLanguage(s.page)).toHaveValue('fr')
		await propertiesLanguage(s.page).selectOption('en')
		await propertiesApply(s.page).click()
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('en')
		await expectChecked(s.app, 'language-en')
	})

	test('macOS: the language items are disabled with no window', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		const s = await start()
		await closeWindow(s.app, s.page)
		await expect.poll(() => s.app.windows()).toHaveLength(0)
		await expect
			.poll(async () => (await languageMenu(s.app)).items.map((i) => i.enabled))
			.toEqual([false, false])
	})
})

test.describe('A menu command with no key reaches the page through a typed command channel', () => {
	test('A valid command is applied', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await sendRaw(s.app, { name: 'setLanguage', language: 'fr' })
		await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')
		await expect(s.page.locator('html')).toHaveAttribute('lang', 'fr')
	})

	test('A valid step-page command is applied', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, {
			nextId: 1,
			shapes: [],
			pages: [
				{ id: 'p1', name: 'Page 1', shapes: [] },
				{ id: 'p2', name: 'Page 2', shapes: [] },
			],
		})
		const history = await readHistory(s.page)
		await sendRaw(s.app, { name: 'stepPage', direction: 'next' })
		await expect.poll(() => s.page.evaluate(() => window.__e2e?.pages().current)).toBe('p2')
		expect(await readHistory(s.page)).toEqual(history)
	})

	test('An unknown command is ignored', async ({ start }) => {
		const s = await start({ lang: 'en' })
		// A reload would erase this marker.
		await s.page.evaluate(() => {
			;(window as unknown as { __marker: number }).__marker = 1
		})
		const document = await readDocument(s.page)
		const history = await readHistory(s.page)
		await sendRaw(s.app, { name: 'reload' })
		await sendRaw(s.app, { name: 'setLanguage', language: 'de' })
		await sendRaw(s.app, { name: 'setLanguage', language: 'fr', path: '/etc/passwd' })
		await sendRaw(s.app, 'setLanguage')
		await sendRaw(s.app, { name: 'stepPage', direction: 'up' })
		await sendRaw(s.app, { name: 'stepPage', direction: 1 })
		await sendRaw(s.app, { name: 'stepPage' })
		await sendRaw(s.app, { name: 'stepPage', direction: 'next', extra: true })
		await settle(s.page)
		expect(await readDocument(s.page)).toEqual(document)
		expect(await readHistory(s.page)).toEqual(history)
		await expect(s.page.locator('html')).toHaveAttribute('lang', 'en')
		expect(await s.page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(
			1,
		)
	})

	test('The channel reaches the focused window only', async ({ start }) => {
		const s = await start({ lang: 'en' })
		const other = await writeDoc(s.dialogs.dir, 'other.ttufx', { document: { shapes: [] } })
		const second = await openThrough(s, s.page, other)
		await recordCommands(s.page)
		await recordCommands(second)
		await focusWindow(s.app, second)
		await chooseMenuItem(s.app, 'language-fr')
		await expect.poll(() => commandsOf(second)).toHaveLength(1)
		await settle(s.page)
		expect(await commandsOf(s.page)).toEqual([])
		expect((await readDocument(s.page)).language).toBeUndefined()
		expect((await readDocument(second)).language).toBe('fr')
	})

	test('The preload still exposes only the host adapter', async ({ start }) => {
		const s = await start()
		const shape = await s.page.evaluate(() => {
			const api = window.ttufx as unknown as Record<string, unknown>
			return {
				keys: Object.keys(api).sort(),
				frozen: Object.isFrozen(api),
				functions: Object.values(api).every((v) => typeof v === 'function'),
			}
		})
		expect(shape.keys).toContain('onCommand')
		expect(shape.frozen).toBe(true)
		expect(shape.functions).toBe(true)
	})

	test('A command carries no path', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await recordCommands(s.page)
		await chooseMenuItem(s.app, 'language-fr')
		await chooseMenuItem(s.app, 'nextPage')
		await expect.poll(() => commandsOf(s.page)).toHaveLength(2)
		expect(await commandsOf(s.page)).toEqual([
			{ name: 'setLanguage', language: 'fr' },
			{ name: 'stepPage', direction: 'next' },
		])
		for (const command of await commandsOf(s.page)) {
			expect(Object.keys(command as object)).toHaveLength(2)
			expect(JSON.stringify(command)).not.toMatch(/[\\/]/)
		}
	})

	test('The commands with a key still press it', async ({ start }) => {
		const s = await start()
		await seed(s.page, WORLD)
		await recordCommands(s.page)
		await s.page.evaluate(() => {
			const keys: string[] = []
			;(window as unknown as { __keys: string[] }).__keys = keys
			window.addEventListener('keydown', (event) => keys.push(event.key.toLowerCase()))
		})
		await chooseMenuItem(s.app, 'undo')
		await expect
			.poll(() => s.page.evaluate(() => (window as unknown as { __keys: string[] }).__keys))
			.toContain('z')
		expect(await commandsOf(s.page)).toEqual([])
	})
})

test.describe('The language entries are named in both languages', () => {
	test('The View menu and its submenu are named in both languages', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		await expect.poll(async () => (await languageMenu(s.app)).view).toBe('View')
		expect((await languageMenu(s.app)).language).toBe('Language')
		await chooseMenuItem(s.app, 'language-fr')
		await expect.poll(async () => (await languageMenu(s.app)).view).toBe('Affichage')
		expect((await languageMenu(s.app)).language).toBe('Langue')
	})

	test('The items carry their own names in both languages', async ({ start }) => {
		const s = await start({ lang: 'fr' })
		const names = async () => (await languageMenu(s.app)).items.map((i) => i.label)
		expect(await names()).toEqual(['English', 'Français'])
		await openProperties(s.page)
		await expect(propertiesLanguage(s.page).locator('option')).toHaveText(['English', 'Français'])
		await s.page.keyboard.press('Escape')
		await chooseMenuItem(s.app, 'language-fr')
		await expect.poll(async () => (await languageMenu(s.app)).view).toBe('Affichage')
		expect(await names()).toEqual(['English', 'Français'])
		await openProperties(s.page)
		await expect(propertiesLanguage(s.page).locator('option')).toHaveText(['English', 'Français'])
	})
})
