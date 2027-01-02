import { basename } from 'node:path'
import type { MenuItemConstructorOptions, WebContents } from 'electron'
import { devToolsAllowed } from './hook'
import { type Command, keyFor } from './keys'
import type { MenuLabels, MenuLanguage } from './labels'

export type MenuItem = MenuItemConstructorOptions

/**
 * The window a menu entry was chosen in, as far as the shell needs it: enough to ask the language
 * of its document and to attach a message to it. Electron hands a `BrowserWindow` there.
 */
export interface ClickedWindow {
	webContents: WebContents
}

export interface MenuOptions {
	labels: MenuLabels
	platform: NodeJS.Platform
	packaged: boolean
	/** The name of the application, the title of the first menu on macOS. */
	appName: string
	/** Does what the command's key does, in the focused window. */
	send: (command: Command) => void
	/**
	 * The recent files of the user, most recent first (spec `document-file`): data, so that the
	 * template stays pure and its shape is tested without Electron.
	 */
	recent: readonly string[]
	/** Opens the file of a recent entry, from the window the entry was chosen in. */
	openRecent: (path: string, from?: ClickedWindow) => void
	/** Empties the recent files. */
	clearRecent: () => void
	/** The language of the window that has the focus: the radio item that is checked. */
	language: MenuLanguage
	/**
	 * Changes the language of the document of a window (spec `desktop-shell`, "The View menu holds a
	 * Language submenu"): the window the item was chosen in, else the focused one.
	 */
	chooseLanguage: (language: MenuLanguage, from?: ClickedWindow) => void
	/**
	 * Steps the page of a window (spec `desktop-shell`, "The View menu changes the page"): the window
	 * the entry was chosen in, else the focused one.
	 */
	stepPage: (direction: 'previous' | 'next', from?: ClickedWindow) => void
	/**
	 * Starts the presentation in a window (spec `desktop-shell`, "The View menu starts the
	 * presentation"): the window the entry was chosen in, else the focused one.
	 */
	present?: (from: 'first' | 'here', win?: ClickedWindow) => void
	/** Does the application have a window? Without one the language and page items are disabled. */
	hasWindow: boolean
}

/** The accelerator a command shows, in Electron's notation. */
function accelerator(command: Command, platform: NodeJS.Platform): string {
	const { keyCode, modifiers } = keyFor(command, platform)
	const shift = modifiers.includes('shift') ? 'Shift+' : ''
	return `${shift}CmdOrCtrl+${keyCode}`
}

/**
 * A menu item that stands for a command of the page. Its accelerator is shown and not registered
 * (`registerAccelerator: false`): the key goes to the page, whose own handler runs, so a command
 * has one path from the keyboard and cannot run twice. The click, with the mouse, presses that key
 * in the focused window (decision 0017, M1).
 */
function command(id: Command, label: string, o: MenuOptions): MenuItem {
	return {
		id,
		label,
		accelerator: accelerator(id, o.platform),
		registerAccelerator: false,
		click: () => o.send(id),
	}
}

/**
 * A menu item that stands for a character of the page, not for a combination: it shows no
 * accelerator and registers none, because the `?` key of Help is not a shortcut (change
 * `help-dialog`, design D8). Its click still presses that character in the focused window, so the
 * entry and the key have one path.
 */
function character(id: Command, label: string, o: MenuOptions): MenuItem {
	return {
		id,
		label,
		registerAccelerator: false,
		click: () => o.send(id),
	}
}

/**
 * The **Open Recent** submenu (spec `desktop-shell`, "The File menu opens the recent files"): one
 * entry per file, most recent first, written as the name of its file (`&` doubled, so that Windows
 * reads no accelerator), then a separator and the entry that empties the list — disabled while the
 * list is empty, and the only entry when there is no file, with no separator before it.
 */
function recentMenu(o: MenuOptions): MenuItem {
	const { labels: l } = o
	const files: MenuItem[] = o.recent.map((path, index) => ({
		id: `recent-${index}`,
		label: basename(path).replaceAll('&', '&&'),
		// The click names the window it was chosen from, which is the focused one: the message of a
		// file that cannot be read speaks that window's language (design D5, D8).
		click: (_item, win) => o.openRecent(path, (win ?? undefined) as ClickedWindow | undefined),
	}))
	return {
		id: 'recent',
		label: l.openRecent,
		submenu: [
			...files,
			...(files.length > 0 ? [{ type: 'separator' as const }] : []),
			{
				id: 'clearRecent',
				label: l.clearRecent,
				enabled: files.length > 0,
				click: () => o.clearRecent(),
			},
		],
	}
}

/**
 * The two radio items of the **Language** submenu. A language is always written in its own words,
 * whatever the language of the menu, so the names are constants and not entries of the label tables.
 */
const LANGUAGE_NAMES: readonly { code: MenuLanguage; name: string }[] = [
	{ code: 'en', name: 'English' },
	{ code: 'fr', name: 'Français' },
]

function languageMenu(o: MenuOptions): MenuItem {
	return {
		id: 'language',
		label: o.labels.language,
		submenu: LANGUAGE_NAMES.map(({ code, name }) => ({
			id: `language-${code}`,
			type: 'radio' as const,
			label: name,
			checked: o.language === code,
			enabled: o.hasWindow,
			click: (_item, win) =>
				o.chooseLanguage(code, (win ?? undefined) as ClickedWindow | undefined),
		})),
	}
}

/**
 * The two entries that change the page (change `pages-ui`, design D7). Their accelerators, Page Up
 * and Page Down, are shown and not registered: the key goes to the page, whose own handler applies
 * it. The click goes through the typed command channel, so that the entry acts whatever has the
 * focus in the window, an open text included.
 */
function pageEntries(o: MenuOptions): MenuItem[] {
	const entry = (id: 'previousPage' | 'nextPage', direction: 'previous' | 'next'): MenuItem => ({
		id,
		label: o.labels[id],
		accelerator: direction === 'previous' ? 'PageUp' : 'PageDown',
		registerAccelerator: false,
		enabled: o.hasWindow,
		click: (_item, win) => o.stepPage(direction, (win ?? undefined) as ClickedWindow | undefined),
	})
	return [entry('previousPage', 'previous'), entry('nextPage', 'next')]
}

/**
 * The two entries that start the presentation (change `presentation-mode`, design D12). Present
 * shows the shortcut of the page, `CmdOrCtrl+Enter`, and does not register it: the key goes to the
 * page, whose own handler applies it. Present from here has no key. The click goes through the
 * typed command channel, so that the entry acts whatever has the focus in the window.
 */
function presentEntries(o: MenuOptions): MenuItem[] {
	const click =
		(from: 'first' | 'here'): MenuItem['click'] =>
		(_item, win) =>
			o.present?.(from, (win ?? undefined) as ClickedWindow | undefined)
	return [
		{
			id: 'present',
			label: o.labels.present,
			accelerator: 'CmdOrCtrl+Enter',
			registerAccelerator: false,
			enabled: o.hasWindow,
			click: click('first'),
		},
		{
			id: 'presentFromHere',
			label: o.labels.presentFromHere,
			enabled: o.hasWindow,
			click: click('here'),
		},
	]
}

/**
 * The application menu as data: the words come from `labels` (the host's language), the commands
 * from the keys of the page. Pure, so that its shape is tested without Electron.
 */
export function menuTemplate(o: MenuOptions): MenuItem[] {
	const { labels: l, platform } = o
	const isMac = platform === 'darwin'
	return [
		...(isMac
			? [
					{
						label: o.appName,
						submenu: [
							{ role: 'about', label: `${l.about} ${o.appName}` },
							{ type: 'separator' },
							{ role: 'hide', label: l.hide },
							{ role: 'hideOthers', label: l.hideOthers },
							{ role: 'unhide', label: l.showAll },
							{ type: 'separator' },
							{ role: 'quit', label: l.quit },
						],
					} satisfies MenuItem,
				]
			: []),
		{
			label: l.file,
			submenu: [
				command('new', l.new, o),
				command('open', l.open, o),
				recentMenu(o),
				{ type: 'separator' },
				command('save', l.save, o),
				command('saveAs', l.saveAs, o),
				command('export', l.export, o),
				{ type: 'separator' },
				isMac ? { role: 'close', label: l.close } : { role: 'quit', label: l.quit },
			],
		},
		{
			label: l.edit,
			submenu: [
				// No `undo` or `redo` role: those act on the page's text, not on the history of the board.
				command('undo', l.undo, o),
				command('redo', l.redo, o),
				{ type: 'separator' },
				{ id: 'cut', role: 'cut', label: l.cut },
				{ id: 'copy', role: 'copy', label: l.copy },
				{ id: 'paste', role: 'paste', label: l.paste },
				command('selectAll', l.selectAll, o),
				{ type: 'separator' },
				command('duplicate', l.duplicate, o),
				command('group', l.group, o),
				command('ungroup', l.ungroup, o),
			],
		},
		{
			id: 'view',
			label: l.view,
			submenu: [
				languageMenu(o),
				{ type: 'separator' },
				...pageEntries(o),
				{ type: 'separator' },
				...presentEntries(o),
				...(devToolsAllowed(o.packaged)
					? [
							{ type: 'separator' } as const,
							{ id: 'devtools', role: 'toggleDevTools', label: l.toggleDevTools } as const,
						]
					: []),
			],
		},
		{
			label: l.window,
			role: 'window',
			submenu: [
				{ role: 'minimize', label: l.minimize },
				{ role: 'zoom', label: l.zoom },
				...(isMac ? [{ type: 'separator' } as const, { role: 'front' } as const] : []),
				{ role: 'close', label: l.close },
			],
		},
		// The Help menu is the last one of the bar on every platform, and holds one entry today
		// (change `help-dialog`, spec `desktop-shell`).
		{
			label: l.help,
			submenu: [character('help', l.help, o)],
		},
	]
}
