import { describe, expect, it } from 'vitest'
import { LABELS } from './labels'
import { type MenuItem, menuTemplate } from './menu-template'
import { APP_TITLE } from './window'

/** Every item of the template with an id, depth first. */
function byId(items: readonly MenuItem[]): Map<string, MenuItem> {
	const found = new Map<string, MenuItem>()
	const walk = (list: readonly MenuItem[]) => {
		for (const item of list) {
			if (item.id) found.set(item.id, item)
			if (Array.isArray(item.submenu)) walk(item.submenu)
		}
	}
	walk(items)
	return found
}

const topLabels = (items: readonly MenuItem[]) => items.map((i) => i.label ?? i.role)

// The old product name, in two pieces so that no file holds it (tooling/scripts/old-name.test.ts).
const OLD_NAME = ['unFIX', 'board'].join(' ').toLowerCase()

describe('The application menu', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: APP_TITLE,
			send: () => {},
			recent: [],
			openRecent: () => {},
			clearRecent: () => {},
			language: 'en',
			chooseLanguage: () => {},
			hasWindow: true,
			...o,
		})

	it('has File, Edit, View, Window and Help on Linux and Windows', () => {
		expect(topLabels(build())).toEqual(['File', 'Edit', 'View', 'Window', 'Help'])
	})

	it('adds the application menu first on macOS', () => {
		expect(topLabels(build({ platform: 'darwin' }))[0]).toBe('TimeToUnfix')
		expect(topLabels(build({ platform: 'darwin' })).slice(1)).toEqual([
			'File',
			'Edit',
			'View',
			'Window',
			'Help',
		])
	})

	it('carries the name the application reports on macOS', () => {
		const darwin = build({ platform: 'darwin', appName: 'TimeToUnfix' })
		const first = darwin[0]
		expect(first?.label).toBe('TimeToUnfix')
		const submenu = Array.isArray(first?.submenu) ? first.submenu : []
		expect(submenu.find((i) => i.role === 'about')?.label).toBe('About TimeToUnfix')
		// No label of the whole menu names another product, in either language.
		for (const labels of [LABELS.en, LABELS.fr]) {
			const all: string[] = []
			const walk = (items: readonly MenuItem[]) => {
				for (const item of items) {
					if (item.label) all.push(item.label)
					if (Array.isArray(item.submenu)) walk(item.submenu)
				}
			}
			walk(build({ platform: 'darwin', appName: 'TimeToUnfix', labels }))
			expect(all.filter((l) => l.toLowerCase().includes(OLD_NAME))).toEqual([])
		}
	})

	it('has the commands of the page, with their shown accelerators not registered', () => {
		const items = byId(build())
		const accelerators: Record<string, string> = {
			open: 'CmdOrCtrl+O',
			save: 'CmdOrCtrl+S',
			saveAs: 'Shift+CmdOrCtrl+S',
			undo: 'CmdOrCtrl+Z',
			redo: 'CmdOrCtrl+Y',
			duplicate: 'CmdOrCtrl+D',
			group: 'CmdOrCtrl+G',
			ungroup: 'Shift+CmdOrCtrl+G',
		}
		for (const [id, accelerator] of Object.entries(accelerators)) {
			expect(items.get(id)?.accelerator, id).toBe(accelerator)
			expect(items.get(id)?.registerAccelerator, id).toBe(false)
		}
		expect(byId(build({ platform: 'darwin' })).get('redo')?.accelerator).toBe('Shift+CmdOrCtrl+Z')
	})

	it('sends the id of the command when an item is chosen', () => {
		const sent: string[] = []
		const items = byId(build({ send: (id) => sent.push(id) }))
		for (const id of ['open', 'save', 'saveAs', 'undo', 'redo', 'duplicate', 'group', 'ungroup']) {
			const click = items.get(id)?.click as (() => void) | undefined
			click?.()
		}
		expect(sent).toEqual([
			'open',
			'save',
			'saveAs',
			'undo',
			'redo',
			'duplicate',
			'group',
			'ungroup',
		])
	})

	it('puts Export just after Save As, with its accelerator shown and not registered', () => {
		const file = build().find((i) => i.label === 'File')?.submenu as MenuItem[]
		const ids = file.map((i) => i.id)
		expect(ids[ids.indexOf('saveAs') + 1]).toBe('export')
		const entry = byId(build()).get('export')
		expect(entry?.label).toBe('Export')
		expect(entry?.accelerator).toBe('Shift+CmdOrCtrl+X')
		expect(entry?.registerAccelerator).toBe(false)
	})

	it('sends the export command when Export is chosen, and writes it in French', () => {
		const sent: string[] = []
		const items = byId(build({ send: (id) => sent.push(id) }))
		;(items.get('export')?.click as (() => void) | undefined)?.()
		expect(sent).toEqual(['export'])
		expect(byId(build({ labels: LABELS.fr })).get('export')?.label).toBe('Exporter')
	})

	it('keeps Cut, Copy and Paste as native roles', () => {
		const items = byId(build())
		for (const id of ['cut', 'copy', 'paste']) expect(items.get(id)?.role, id).toBe(id)
	})

	it('writes its labels in the language it is given', () => {
		const fr = byId(build({ labels: LABELS.fr }))
		expect(fr.get('open')?.label).toBe('Ouvrir…')
		expect(fr.get('saveAs')?.label).toBe('Enregistrer sous…')
		expect(fr.get('undo')?.label).toBe('Annuler')
		expect(fr.get('group')?.label).toBe('Grouper')
		expect(fr.get('ungroup')?.label).toBe('Dégrouper')
		expect(topLabels(build({ labels: LABELS.fr }))).toEqual([
			'Fichier',
			'Édition',
			'Affichage',
			'Fenêtre',
			'Aide',
		])
	})

	it('has the developer tools entry in an unpackaged app only', () => {
		expect(byId(build({ packaged: false })).get('devtools')?.role).toBe('toggleDevTools')
		expect(byId(build({ packaged: true })).has('devtools')).toBe(false)
	})
})

describe('The View menu holds a Language submenu', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: APP_TITLE,
			send: () => {},
			recent: [],
			openRecent: () => {},
			clearRecent: () => {},
			language: 'en',
			chooseLanguage: () => {},
			hasWindow: true,
			...o,
		})
	const viewOf = (items: readonly MenuItem[]) => {
		const view = items.find((i) => i.id === 'view')
		return Array.isArray(view?.submenu) ? view.submenu : []
	}
	const languageSubmenu = (items: readonly MenuItem[]) => {
		const entry = viewOf(items).find((i) => i.id === 'language')
		return Array.isArray(entry?.submenu) ? entry.submenu : []
	}

	it('› The View menu exists in a packaged application', () => {
		const items = build({ packaged: true })
		expect(topLabels(items)).toEqual(['File', 'Edit', 'View', 'Window', 'Help'])
		const view = viewOf(items)
		expect(view[0]?.id).toBe('language')
		expect(view[0]?.label).toBe('Language')
		expect(Array.isArray(view[0]?.submenu)).toBe(true)
		expect(view.some((i) => i.role === 'toggleDevTools')).toBe(false)
		expect(byId(items).has('devtools')).toBe(false)
		expect(view.map((i) => i.id ?? i.type)).toEqual([
			'language',
			'separator',
			'previousPage',
			'nextPage',
			'separator',
			'present',
			'presentFromHere',
		])
	})

	it('› The developer tools stay in the unpackaged View menu', () => {
		const view = viewOf(build({ packaged: false }))
		expect(view.map((i) => i.id ?? i.type)).toEqual([
			'language',
			'separator',
			'previousPage',
			'nextPage',
			'separator',
			'present',
			'presentFromHere',
			'separator',
			'devtools',
		])
		expect(view[8]?.role).toBe('toggleDevTools')
	})

	it('› The View menu holds two radio items and checks the current one', () => {
		for (const [language, other] of [
			['fr', 'en'],
			['en', 'fr'],
		] as const) {
			const submenu = languageSubmenu(build({ labels: LABELS[language], language }))
			expect(submenu.map((i) => i.id)).toEqual(['language-en', 'language-fr'])
			for (const item of submenu) expect(item.type).toBe('radio')
			const items = byId(build({ labels: LABELS[language], language }))
			expect(items.get(`language-${language}`)?.checked).toBe(true)
			expect(items.get(`language-${other}`)?.checked).toBe(false)
		}
		const french = build({ labels: LABELS.fr, language: 'fr' })
		expect(topLabels(french)).toEqual(['Fichier', 'Édition', 'Affichage', 'Fenêtre', 'Aide'])
		expect(viewOf(french)[0]?.label).toBe('Langue')
	})

	it('› The items carry their own names', () => {
		for (const labels of [LABELS.en, LABELS.fr]) {
			const items = byId(build({ labels }))
			expect(items.get('language-en')?.label).toBe('English')
			expect(items.get('language-fr')?.label).toBe('Français')
		}
	})

	it('enables the two items while a window exists and disables them otherwise', () => {
		for (const hasWindow of [true, false]) {
			const items = byId(build({ hasWindow }))
			expect(items.get('language-en')?.enabled, String(hasWindow)).toBe(hasWindow)
			expect(items.get('language-fr')?.enabled, String(hasWindow)).toBe(hasWindow)
		}
	})

	it('asks for the language of the item that was clicked, from the window of the click', () => {
		const chosen: unknown[][] = []
		const items = byId(build({ chooseLanguage: (...args) => chosen.push(args) }))
		const win = { webContents: {} }
		items.get('language-fr')?.click?.({} as never, win as never, {} as never)
		items.get('language-en')?.click?.({} as never, undefined, {} as never)
		expect(chosen).toEqual([
			['fr', win],
			['en', undefined],
		])
	})
})

describe('The File menu starts a new document', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: APP_TITLE,
			send: () => {},
			recent: [],
			openRecent: () => {},
			clearRecent: () => {},
			...o,
		})

	it('The File menu shows the accelerator of New', () => {
		const items = byId(build())
		expect(items.get('new')?.accelerator).toBe('CmdOrCtrl+N')
		expect(items.get('new')?.registerAccelerator).toBe(false)
		const file = build().find((item) => item.label === 'File')
		const submenu = Array.isArray(file?.submenu) ? file.submenu : []
		expect(submenu[0]?.id).toBe('new')
		const sent: string[] = []
		const clicked = byId(build({ send: (id) => sent.push(id) }))
		const click = clicked.get('new')?.click as (() => void) | undefined
		click?.()
		expect(sent).toEqual(['new'])
	})
})

describe('Select All reaches the board from the Edit menu', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: APP_TITLE,
			send: () => {},
			recent: [],
			openRecent: () => {},
			clearRecent: () => {},
			...o,
		})

	it('the Edit menu shows the accelerator of Select All', () => {
		const items = byId(build())
		expect(items.get('selectAll')?.accelerator).toBe('CmdOrCtrl+A')
		expect(items.get('selectAll')?.registerAccelerator).toBe(false)
		const ids = [...items.keys()]
		expect(ids.indexOf('selectAll')).toBe(ids.indexOf('paste') + 1)
	})

	it('sends the Select All command when it is chosen', () => {
		const sent: string[] = []
		const items = byId(build({ send: (id) => sent.push(id) }))
		const click = items.get('selectAll')?.click as (() => void) | undefined
		click?.()
		expect(sent).toEqual(['selectAll'])
	})

	it('writes the entry in the language it is given', () => {
		expect(byId(build()).get('selectAll')?.label).toBe('Select All')
		expect(byId(build({ labels: LABELS.fr })).get('selectAll')?.label).toBe('Tout sélectionner')
	})
})

describe('The File menu opens the recent files', () => {
	const plan = '/docs/plan.ttufx'
	const other = '/docs/other.ttufx'

	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: APP_TITLE,
			send: () => {},
			recent: [plan, other],
			openRecent: () => {},
			clearRecent: () => {},
			...o,
		})

	/** The File menu and the submenu of its recent entry. */
	const fileMenu = (items: readonly MenuItem[]): MenuItem[] => {
		// The first menu of the bar that holds the Open command, whatever its language.
		const file = items.find(
			(item) => Array.isArray(item.submenu) && item.submenu.some((e) => e.id === 'open'),
		)
		return Array.isArray(file?.submenu) ? file.submenu : []
	}
	const recentMenu = (items: readonly MenuItem[]): MenuItem[] => {
		const item = fileMenu(items).find((entry) => entry.id === 'recent')
		return Array.isArray(item?.submenu) ? item.submenu : []
	}

	it('sits after Open and before Save', () => {
		const ids = fileMenu(build()).map((i) => i.id ?? i.type)
		expect(ids).toContain('recent')
		expect(ids.indexOf('recent')).toBe(ids.indexOf('open') + 1)
		expect(ids.indexOf('recent')).toBeLessThan(ids.indexOf('save'))
	})

	it('names its entries in the language it is given', () => {
		const english = fileMenu(build()).find((i) => i.id === 'recent')
		expect(english?.label).toBe('Open Recent')
		const french = fileMenu(build({ labels: LABELS.fr })).find((i) => i.id === 'recent')
		expect(french?.label).toBe('Ouvrir un fichier récent')
	})

	it('lists one entry per file, most recent first, with its name and its id', () => {
		const submenu = recentMenu(build())
		expect(submenu.map((i) => i.id)).toEqual(['recent-0', 'recent-1', undefined, 'clearRecent'])
		expect(submenu[0]?.label).toBe('plan.ttufx')
		expect(submenu[1]?.label).toBe('other.ttufx')
		// A separator stands between the files and the entry that clears them.
		expect(submenu[2]?.type).toBe('separator')
	})

	it('holds no entry and no separator, and a disabled clear entry, when the list is empty', () => {
		const submenu = recentMenu(build({ recent: [] }))
		expect(submenu.map((i) => i.id)).toEqual(['clearRecent'])
		expect(submenu[0]?.enabled).toBe(false)
		expect(submenu[0]?.label).toBe('Clear menu')
	})

	it('names the clear entry in the language it is given', () => {
		const submenu = recentMenu(build({ labels: LABELS.fr }))
		expect(submenu.at(-1)?.label).toBe('Effacer le menu')
	})

	it('doubles the & of a file name, so that Windows reads no accelerator', () => {
		const submenu = recentMenu(build({ recent: ['/docs/rock&roll.ttufx'] }))
		expect(submenu[0]?.label).toBe('rock&&roll.ttufx')
	})

	it('opens the file of an entry, with the window it was chosen from', () => {
		const opened: { path: string; win: unknown }[] = []
		const win = { tag: 'window' }
		const submenu = recentMenu(
			build({ openRecent: (path, clicked) => opened.push({ path, win: clicked }) }),
		)
		const click = submenu[1]?.click as ((item: unknown, win: unknown) => void) | undefined
		click?.(undefined, win)
		expect(opened).toEqual([{ path: other, win }])
	})

	it('clears the list when its clear entry is chosen', () => {
		let cleared = 0
		const submenu = recentMenu(build({ clearRecent: () => (cleared += 1) }))
		const click = submenu.at(-1)?.click as (() => void) | undefined
		click?.()
		expect(cleared).toBe(1)
	})
})

describe('The Help menu opens the Help dialog', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: APP_TITLE,
			send: () => {},
			recent: [],
			openRecent: () => {},
			clearRecent: () => {},
			...o,
		})

	/** The one item of the last menu of the bar. */
	const helpItem = (items: readonly MenuItem[]): MenuItem | undefined => {
		const last = items[items.length - 1]
		const submenu = Array.isArray(last?.submenu) ? last.submenu : []
		return submenu[0]
	}

	it('is the last menu of the bar on every platform', () => {
		for (const platform of ['darwin', 'win32', 'linux'] as const) {
			const top = build({ platform })
			expect(top[top.length - 1]?.label, platform).toBe('Help')
		}
	})

	it('holds one entry named Help, with the id help and no accelerator', () => {
		const top = build()
		const last = top[top.length - 1]
		const submenu = Array.isArray(last?.submenu) ? last.submenu : []
		expect(submenu).toHaveLength(1)
		const item = submenu[0]
		expect(item?.id).toBe('help')
		expect(item?.label).toBe('Help')
		// The `?` key is a character, not a combination: the menu shows and registers no accelerator.
		expect(item?.accelerator).toBeUndefined()
		expect(item?.registerAccelerator).toBe(false)
	})

	it('sends the help command when it is chosen', () => {
		const sent: string[] = []
		const click = helpItem(build({ send: (id) => sent.push(id) }))?.click as
			| (() => void)
			| undefined
		click?.()
		expect(sent).toEqual(['help'])
	})

	it('writes the menu and its entry in the language it is given', () => {
		const french = build({ labels: LABELS.fr })
		const last = french[french.length - 1]
		expect(last?.label).toBe('Aide')
		expect(helpItem(french)?.label).toBe('Aide')
	})
})

describe('The View menu changes the page', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: true,
			appName: APP_TITLE,
			send: () => {},
			recent: [],
			openRecent: () => {},
			clearRecent: () => {},
			language: 'en',
			chooseLanguage: () => {},
			stepPage: () => {},
			hasWindow: true,
			...o,
		})
	const viewOf = (items: readonly MenuItem[]) => {
		const view = items.find((i) => i.id === 'view')
		return Array.isArray(view?.submenu) ? view.submenu : []
	}

	it('› The View menu shows the page entries and their accelerators', () => {
		for (const platform of ['darwin', 'linux', 'win32'] as const) {
			const view = viewOf(build({ platform }))
			expect(
				view.slice(0, 4).map((i) => i.id ?? i.type),
				platform,
			).toEqual(['language', 'separator', 'previousPage', 'nextPage'])
			const [previous, next] = [view[2], view[3]]
			expect(previous?.label).toBe('Previous page')
			expect(next?.label).toBe('Next page')
			expect(previous?.accelerator).toBe('PageUp')
			expect(next?.accelerator).toBe('PageDown')
			expect(previous?.registerAccelerator).toBe(false)
			expect(next?.registerAccelerator).toBe(false)
		}
	})

	it('› The French View menu names the page entries', () => {
		const items = byId(build({ labels: LABELS.fr, language: 'fr' }))
		expect(items.get('previousPage')?.label).toBe('Page précédente')
		expect(items.get('nextPage')?.label).toBe('Page suivante')
	})

	it('steps the page of the window of the click, in the direction of the entry', () => {
		const stepped: unknown[][] = []
		const items = byId(build({ stepPage: (...args) => stepped.push(args) }))
		const win = { webContents: {} }
		items.get('nextPage')?.click?.({} as never, win as never, {} as never)
		items.get('previousPage')?.click?.({} as never, undefined, {} as never)
		expect(stepped).toEqual([
			['next', win],
			['previous', undefined],
		])
	})

	it('› macOS: the page entries are disabled with no window', () => {
		for (const hasWindow of [true, false]) {
			const items = byId(build({ platform: 'darwin', hasWindow }))
			expect(items.get('previousPage')?.enabled, String(hasWindow)).toBe(hasWindow)
			expect(items.get('nextPage')?.enabled, String(hasWindow)).toBe(hasWindow)
		}
	})
})

describe('The View menu starts the presentation', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: true,
			appName: APP_TITLE,
			send: () => {},
			recent: [],
			openRecent: () => {},
			clearRecent: () => {},
			language: 'en',
			chooseLanguage: () => {},
			stepPage: () => {},
			present: () => {},
			hasWindow: true,
			...o,
		})
	const viewOf = (items: readonly MenuItem[]) => {
		const view = items.find((i) => i.id === 'view')
		return Array.isArray(view?.submenu) ? view.submenu : []
	}

	it('The View menu shows the presentation entries', () => {
		for (const platform of ['darwin', 'linux', 'win32'] as const) {
			const view = viewOf(build({ platform }))
			expect(
				view.slice(2, 7).map((i) => i.id ?? i.type),
				platform,
			).toEqual(['previousPage', 'nextPage', 'separator', 'present', 'presentFromHere'])
			const [present, here] = [view[5], view[6]]
			expect(present?.label).toBe('Present')
			expect(present?.accelerator).toBe('CmdOrCtrl+Enter')
			expect(present?.registerAccelerator).toBe(false)
			expect(here?.label).toBe('Present from here')
			expect(here?.accelerator).toBeUndefined()
		}
		const presented: unknown[][] = []
		const items = byId(build({ present: (...args) => presented.push(args) }))
		const win = { webContents: {} }
		items.get('present')?.click?.({} as never, win as never, {} as never)
		items.get('presentFromHere')?.click?.({} as never, undefined, {} as never)
		expect(presented).toEqual([
			['first', win],
			['here', undefined],
		])
	})

	it('The French View menu names the presentation entries', () => {
		const items = byId(build({ labels: LABELS.fr, language: 'fr' }))
		expect(items.get('present')?.label).toBe('Présenter')
		expect(items.get('presentFromHere')?.label).toBe("Présenter à partir d'ici")
	})

	it('macOS: the presentation entries are disabled with no window', () => {
		for (const hasWindow of [true, false]) {
			const items = byId(build({ platform: 'darwin', hasWindow }))
			expect(items.get('present')?.enabled, String(hasWindow)).toBe(hasWindow)
			expect(items.get('presentFromHere')?.enabled, String(hasWindow)).toBe(hasWindow)
		}
	})
})

describe('The zoom shortcuts step and reset the zoom', () => {
	it('The desktop menu holds none of the zoom keys', () => {
		// Electron applies the page-zoom keys only through the zoom roles or through an accelerator, so
		// the keys reach the page only while no entry holds one (change `zoom-shortcuts-fit`, D2).
		const zoomRoles = new Set(['zoomin', 'zoomout', 'resetzoom'])
		const zoomKeys = /(^|\+)(=|plus|-|minus|0)$/i
		const walk = (items: readonly MenuItem[], out: MenuItem[] = []): MenuItem[] => {
			for (const item of items) {
				out.push(item)
				if (Array.isArray(item.submenu)) walk(item.submenu, out)
			}
			return out
		}
		for (const platform of ['darwin', 'linux', 'win32'] as const) {
			for (const packaged of [false, true]) {
				const items = walk(
					menuTemplate({
						labels: LABELS.en,
						platform,
						packaged,
						appName: APP_TITLE,
						send: () => {},
						recent: [],
						openRecent: () => {},
						clearRecent: () => {},
						language: 'en',
						chooseLanguage: () => {},
						stepPage: () => {},
						hasWindow: true,
					}),
				)
				expect(items.length, platform).toBeGreaterThan(10)
				for (const item of items) {
					const where = `${platform} ${item.label ?? item.role ?? item.id}`
					expect(zoomRoles.has((item.role ?? '').toLowerCase()), where).toBe(false)
					expect(zoomKeys.test(String(item.accelerator ?? '')), where).toBe(false)
				}
			}
		}
	})
})
