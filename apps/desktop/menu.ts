import { app, BrowserWindow, Menu } from 'electron'
import { sendCommand } from './ipc'
import { type Command, keyFor } from './keys'
import { LABELS, type MenuLanguage, menuLanguage } from './labels'
import { type ClickedWindow, menuTemplate } from './menu-template'
import type { Windows } from './registry'

/**
 * The recent files as the menu shows them (spec `desktop-shell`, "The File menu opens the recent
 * files"): the shell holds the list and knows how to open a path and how to empty it.
 */
export interface RecentMenu {
	/** The files, most recent first. */
	files(): readonly string[]
	/** Opens a recent file, from the window the entry was chosen in. */
	open(path: string, from?: ClickedWindow): void
	/** Empties the list. */
	clear(): void
}

/**
 * A command of the menu, as the keyboard would give it: the key it stands for goes to the page of
 * the window that has the focus, which runs its own handler (see `keyFor`). With no window —
 * which macOS allows (spec `desktop-shell`, "The application outlives its windows on macOS") —
 * New opens a window, and a command that needs a page does nothing, as it does today.
 */
export function pressKeyInFocusedWindow(id: Command): void {
	const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
	if (!win) {
		if (id === 'new') openBlankWindow?.()
		return
	}
	const { keyCode, modifiers } = keyFor(id, process.platform)
	win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers })
	win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers })
}

/**
 * A language chosen in the View menu (spec `desktop-shell`, "The View menu holds a Language
 * submenu"): the command goes to the window the item was chosen in, else to the focused one, and
 * to that window only. A native radio item flips on click whatever the page does with the command
 * (a modal dialog may ignore it), so the menu is rebuilt at once from what the shell knows: it goes
 * back to the language in use, and the usual rebuild that follows `setDocumentLanguage` moves the
 * check when the page did change language (design D2).
 */
function chooseLanguage(language: MenuLanguage, from?: ClickedWindow): void {
	const win = from
		? BrowserWindow.fromWebContents(from.webContents)
		: BrowserWindow.getFocusedWindow()
	sendCommand(win, { name: 'setLanguage', language })
	refreshMenu(undefined, { rebuild: true })
}

/**
 * A page entry chosen in the View menu (change `pages-ui`, design D7): the step-page command goes to
 * the window the entry was chosen in, else to the focused one, and to that window only. Nothing is
 * shown in the menu, so nothing is rebuilt.
 */
function stepPage(direction: 'previous' | 'next', from?: ClickedWindow): void {
	const win = from
		? BrowserWindow.fromWebContents(from.webContents)
		: BrowserWindow.getFocusedWindow()
	sendCommand(win, { name: 'stepPage', direction })
}

/**
 * A presentation entry chosen in the View menu (change `presentation-mode`, design D12): the
 * present command goes to the window the entry was chosen in, else to the focused one, and to that
 * window only. The page ignores it when the document holds no frame.
 */
function present(from: 'first' | 'here', win?: ClickedWindow): void {
	const target = win
		? BrowserWindow.fromWebContents(win.webContents)
		: BrowserWindow.getFocusedWindow()
	sendCommand(target, { name: 'present', from })
}

/** The windows' memory and the recent files; set at ready. */
let windows: Windows | undefined
let recents: RecentMenu | undefined
/** A window opened for no document: what New does when the application has no window. */
let openBlankWindow: (() => void) | undefined
/** The language the installed menu is written in, so that a rebuild between two windows of one
 * language does nothing at all (design D5). */
let installed: MenuLanguage | null = null

/**
 * Installs the application menu at ready, in the language of the document of the focused window
 * (spec `desktop-shell`, "The menu follows the language of the document of the focused window").
 * Electron holds one menu per process, so the menu is the one of the window the user is looking
 * at; `refreshMenu` rebuilds it when the focus or that document's language changes, and a change
 * of the recent files forces a rebuild of its own (design D5).
 */
export function installMenu(
	registry: Windows,
	recentMenu: RecentMenu,
	openWindow: () => void,
): void {
	windows = registry
	recents = recentMenu
	openBlankWindow = openWindow
	installed = null
	refreshMenu(undefined, { rebuild: true })
}

/**
 * Rebuilds the application menu in the language of the document of `win`, of the focused window
 * when none is given, or English when that document records none (or when there is no window). Rebuilding is data: one
 * pure template and `setApplicationMenu` — no window, no document, no IPC to the page, no file. It
 * returns early when the language it would install is the one already there, so a focus change
 * between two windows of one language rebuilds nothing; `rebuild` bypasses that shortcut for a
 * change of the recent files, which changes the menu without changing its language.
 */
export function refreshMenu(win?: BrowserWindow, options: { rebuild?: boolean } = {}): void {
	if (!windows) return
	const target = win ?? BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
	const language = menuLanguage(target && windows.languageOf(target.webContents))
	if (!options.rebuild && language === installed) return
	installed = language
	Menu.setApplicationMenu(
		Menu.buildFromTemplate(
			menuTemplate({
				labels: LABELS[language],
				platform: process.platform,
				packaged: app.isPackaged,
				appName: app.name,
				send: pressKeyInFocusedWindow,
				recent: recents?.files() ?? [],
				openRecent: (path, from) => recents?.open(path, from),
				clearRecent: () => recents?.clear(),
				language,
				hasWindow: target !== undefined,
				chooseLanguage,
				stepPage,
				present,
			}),
		),
	)
}
