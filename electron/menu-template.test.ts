import { describe, expect, it } from 'vitest'
import { LABELS } from './labels'
import { type MenuItem, menuTemplate } from './menu-template'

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

describe('The application menu', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: 'unFIX board',
			send: () => {},
			...o,
		})

	it('has File, Edit, View, Window and Help on Linux and Windows', () => {
		expect(topLabels(build())).toEqual(['File', 'Edit', 'View', 'Window', 'Help'])
	})

	it('adds the application menu first on macOS', () => {
		expect(topLabels(build({ platform: 'darwin' }))[0]).toBe('unFIX board')
		expect(topLabels(build({ platform: 'darwin' })).slice(1)).toEqual([
			'File',
			'Edit',
			'View',
			'Window',
			'Help',
		])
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
		expect(topLabels(build({ packaged: true }))).not.toContain('View')
	})
})

describe('The File menu starts a new document', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: 'unFIX board',
			send: () => {},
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
			appName: 'unFIX board',
			send: () => {},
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

describe('The Help menu opens the Help dialog', () => {
	const build = (o: Partial<Parameters<typeof menuTemplate>[0]> = {}) =>
		menuTemplate({
			labels: LABELS.en,
			platform: 'linux',
			packaged: false,
			appName: 'unFIX board',
			send: () => {},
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
