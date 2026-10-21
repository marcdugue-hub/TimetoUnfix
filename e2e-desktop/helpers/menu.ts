import type { ElectronApplication } from '@playwright/test'

/**
 * Chooses an item of the application menu as the user does with the mouse: its `click` runs with
 * the focused window. This exercises the menu-to-page path; it does not press an accelerator (the
 * native key path is out of reach of Playwright, see decision 0017 and native-keys.spec.ts).
 */
export async function chooseMenuItem(app: ElectronApplication, id: string): Promise<void> {
	await app.evaluate(({ BrowserWindow, Menu }, itemId) => {
		const item = Menu.getApplicationMenu()?.getMenuItemById(itemId)
		if (!item) throw new Error(`no menu item ${itemId}`)
		const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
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
export async function menuItems(
	app: ElectronApplication,
): Promise<{ id: string; label: string; accelerator?: string; registerAccelerator?: boolean }[]> {
	return app.evaluate(({ Menu }) => {
		type Item = {
			id?: string
			label: string
			accelerator?: string
			registerAccelerator?: boolean
			submenu?: { items: Item[] }
		}
		const out: {
			id: string
			label: string
			accelerator?: string
			registerAccelerator?: boolean
		}[] = []
		const walk = (items: Item[]) => {
			for (const i of items) {
				if (i.id)
					out.push({
						id: i.id,
						label: i.label,
						accelerator: i.accelerator,
						registerAccelerator: i.registerAccelerator,
					})
				if (i.submenu) walk(i.submenu.items)
			}
		}
		walk((Menu.getApplicationMenu()?.items ?? []) as unknown as Item[])
		return out
	})
}
