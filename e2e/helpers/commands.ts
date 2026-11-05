import type { Page } from '@playwright/test'

/**
 * Gives the page a host that can receive the menu commands of the desktop shell (change
 * `language-menu`, spec `desktop-shell`), in the web build: a minimal `window.ttufx`, installed
 * before the page loads, whose `onCommand` keeps the listener of the page. A test then delivers a
 * command the way the shell does, with something open (a text, a palette, a menu) that the modal
 * Properties dialog would close. Call it before `openEditor`. The files and windows of this host
 * do nothing: use it for tests that need no file.
 */
export async function installHostCommands(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const noop = () => undefined
		const w = window as unknown as {
			ttufx?: unknown
			__deliverCommand?: (payload: unknown) => void
		}
		w.ttufx = Object.freeze({
			locale: () => navigator.language,
			openFile: async () => null,
			openImages: async () => null,
			saveFile: async () => null,
			saveExport: async () => null,
			openInNewWindow: async () => 'blocked',
			newWindow: async () => 'blocked',
			initialFile: async () => null,
			openExternal: noop,
			setDocumentTitle: noop,
			setDocumentModified: noop,
			setDocumentLanguage: noop,
			onCommand: (listener: (payload: unknown) => void) => {
				w.__deliverCommand = listener
				return noop
			},
		})
	})
}

/** Delivers the set-language command to the page, as the View menu of the shell does. */
export async function sendLanguageCommand(page: Page, language: 'en' | 'fr'): Promise<void> {
	await page.evaluate((code) => {
		const deliver = (window as unknown as { __deliverCommand?: (payload: unknown) => void })
			.__deliverCommand
		if (!deliver) throw new Error('call installHostCommands before openEditor')
		deliver({ name: 'setLanguage', language: code })
	}, language)
}
