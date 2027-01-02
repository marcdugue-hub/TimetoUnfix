import type { ElectronApplication, Page } from '@playwright/test'
import { expect } from '@playwright/test'

/**
 * Gives a window the focus the way the application sees it. The window server of the machine is
 * asked first (`show`, `focus`), and the `browser-window-focus` event is then reported with that
 * window, as Electron reports it when the focus really moves: a headless or locked session, where
 * the application cannot become active, still exercises the handler the shell runs on a focus
 * change instead of reading the menu of another window.
 */
export async function focusWindow(app: ElectronApplication, page: Page): Promise<void> {
	const id = await (await app.browserWindow(page)).evaluate((w) => w.id)
	await app.evaluate(({ app, BrowserWindow }, target) => {
		const win = BrowserWindow.fromId(target)
		if (!win) throw new Error(`no window ${target}`)
		// Remembered for `chooseMenuItem`: a locked session never reports a focused window.
		const shared = globalThis as { __focusedByTest?: number }
		shared.__focusedByTest = target
		app.focus({ steal: true })
		win.show()
		win.focus()
		app.emit('browser-window-focus', {}, win)
	}, id)
	// On Linux the window server moves the focus after the call returns: wait for it, so that a
	// menu item chosen next reaches this window. A locked session reports no focused window at all
	// (change ci-online, design D6).
	await expect
		.poll(
			() =>
				app.evaluate(({ BrowserWindow }, target) => {
					const focused = BrowserWindow.getFocusedWindow()
					return focused === null || focused.id === target
				}, id),
			{ timeout: 2000 },
		)
		.toBe(true)
}

/**
 * Chooses an item of the application menu as the user does with the mouse: its `click` runs with
 * the focused window. This exercises the menu-to-page path; it does not press an accelerator (the
 * native key path is out of reach of Playwright, see decision 0017 and native-keys.spec.ts).
 */
export async function chooseMenuItem(app: ElectronApplication, id: string): Promise<void> {
	await app.evaluate(({ BrowserWindow, Menu }, itemId) => {
		const item = Menu.getApplicationMenu()?.getMenuItemById(itemId)
		if (!item) throw new Error(`no menu item ${itemId}`)
		const last = (globalThis as { __focusedByTest?: number }).__focusedByTest
		const win =
			BrowserWindow.getFocusedWindow() ??
			(last === undefined ? null : BrowserWindow.fromId(last)) ??
			BrowserWindow.getAllWindows()[0]
		// On macOS the Cut, Copy and Paste roles are native selectors: a programmatic `click` does
		// nothing there. The role runs the page's editing command, so run that (what Electron does
		// itself on Windows and Linux). The native route is checked by native-keys.spec.ts.
		const edit = { cut: 'cut', copy: 'copy', paste: 'paste' } as const
		if (process.platform === 'darwin' && itemId in edit) {
			win?.webContents[edit[itemId as keyof typeof edit]]()
			return
		}
		item.click(undefined, win, win?.webContents)
	}, id)
}

/** The ids and accelerators of every item of the application menu, depth first. */
export async function menuItems(app: ElectronApplication): Promise<
	{
		id: string
		label: string
		accelerator?: string
		registerAccelerator?: boolean
		enabled: boolean
	}[]
> {
	return app.evaluate(({ Menu }) => {
		type Item = {
			id?: string
			label: string
			accelerator?: string
			registerAccelerator?: boolean
			enabled: boolean
			submenu?: { items: Item[] }
		}
		const out: {
			id: string
			label: string
			accelerator?: string
			registerAccelerator?: boolean
			enabled: boolean
		}[] = []
		const walk = (items: Item[]) => {
			for (const i of items) {
				if (i.id)
					out.push({
						id: i.id,
						label: i.label,
						accelerator: i.accelerator,
						registerAccelerator: i.registerAccelerator,
						enabled: i.enabled,
					})
				if (i.submenu) walk(i.submenu.items)
			}
		}
		walk((Menu.getApplicationMenu()?.items ?? []) as unknown as Item[])
		return out
	})
}

/** The Open Recent submenu as the user sees it now (spec `desktop-shell`, "The File menu opens..."). */
export interface RecentMenu {
	/** The label of the submenu itself, in the language of the focused window. */
	label: string
	/** The names of its file entries, most recent first. */
	files: string[]
	/** The entry that empties it, and whether it can be chosen. */
	clear: { label: string; enabled: boolean }
	/** Where the submenu sits among the items of the menu bar, depth first. */
	rank: { afterOpen: boolean; beforeSave: boolean }
}

/** Reads the Open Recent submenu of the application menu, as the user sees it. */
export async function recentMenu(app: ElectronApplication): Promise<RecentMenu> {
	const items = await menuItems(app)
	const at = items.findIndex((i) => i.id === 'recent')
	const ids = items.map((i) => i.id)
	const files = items.filter((i) => /^recent-\d+$/.test(i.id)).map((i) => i.label)
	const clear = items.find((i) => i.id === 'clearRecent')
	return {
		label: items[at]?.label ?? '',
		files,
		clear: { label: clear?.label ?? '', enabled: clear?.enabled ?? true },
		rank: {
			afterOpen: at > ids.indexOf('open'),
			beforeSave: at !== -1 && at < ids.indexOf('save'),
		},
	}
}

/** The View menu and its Language submenu as the user sees them now (spec `desktop-shell`). */
export interface LanguageMenu {
	/** The labels of the menu bar, in order. */
	bar: string[]
	/** The label of the View menu, or `''` when the bar has none. */
	view: string
	/** The label of the Language submenu, or `''`. */
	language: string
	/** The items of the submenu, in order. */
	items: { id: string; label: string; type: string; checked: boolean; enabled: boolean }[]
}

/** Reads the View menu of the application menu with its Language submenu. */
export async function languageMenu(app: ElectronApplication): Promise<LanguageMenu> {
	return app.evaluate(({ Menu }) => {
		type Item = {
			id?: string
			label: string
			type: string
			checked: boolean
			enabled: boolean
			submenu?: { items: Item[] }
		}
		const bar = (Menu.getApplicationMenu()?.items ?? []) as unknown as Item[]
		const view = bar.find((i) => i.id === 'view')
		const language = view?.submenu?.items.find((i) => i.id === 'language')
		return {
			bar: bar.map((i) => i.label),
			view: view?.label ?? '',
			language: language?.label ?? '',
			items: (language?.submenu?.items ?? []).map((i) => ({
				id: i.id ?? '',
				label: i.label,
				type: i.type,
				checked: i.checked,
				enabled: i.enabled,
			})),
		}
	})
}

/** The id of the checked item of the Language submenu, or `null` when none is. */
export async function checkedLanguage(app: ElectronApplication): Promise<string | null> {
	return (await languageMenu(app)).items.find((i) => i.checked)?.id ?? null
}

/**
 * Chooses a language in the Language submenu of the View menu, as the user does, and waits until
 * the application menu is written in it (the menu is rebuilt once the page has told the shell the
 * language of its document). The host locale never makes a window French: a test that needs French
 * chooses it.
 */
export async function chooseMenuLanguage(
	app: ElectronApplication,
	code: 'en' | 'fr',
): Promise<void> {
	await chooseMenuItem(app, `language-${code}`)
	const open = code === 'fr' ? 'Ouvrir…' : 'Open...'
	await expect
		.poll(async () => (await menuItems(app)).find((item) => item.id === 'open')?.label)
		.toBe(open)
}
