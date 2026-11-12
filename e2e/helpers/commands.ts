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
			__externalOpened?: string[]
			__fullScreenCalls?: boolean[]
			__wasFullScreen?: boolean
			__leaveFullScreen?: () => void
		}
		w.__externalOpened = []
		w.__fullScreenCalls = []
		w.ttufx = Object.freeze({
			openFile: async () => null,
			openImages: async () => null,
			saveFile: async () => null,
			saveExport: async () => null,
			openInNewWindow: async () => 'blocked',
			newWindow: async () => 'blocked',
			initialFile: async () => null,
			// A spy: what the page asked the host to open outside it (`externalOpened`).
			openExternal: (url: string) => {
				w.__externalOpened?.push(url)
			},
			setDocumentTitle: noop,
			setDocumentModified: noop,
			setDocumentLanguage: noop,
			onCommand: (listener: (payload: unknown) => void) => {
				w.__deliverCommand = listener
				return noop
			},
			// Full screen for a presentation (change `presentation-mode`, design D11): a spy that
			// records each call and answers `__wasFullScreen`; `__leaveFullScreen()` tells the page
			// that the window left full screen, as the shell does.
			setFullScreen: async (on: boolean) => {
				w.__fullScreenCalls?.push(on)
				return w.__wasFullScreen ?? false
			},
			onFullScreenLeft: (listener: () => void) => {
				w.__leaveFullScreen = listener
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

/** Delivers a payload to the page as the command channel of the shell does, checked or not. */
export async function sendHostPayload(page: Page, payload: unknown): Promise<void> {
	await page.evaluate((value) => {
		const deliver = (window as unknown as { __deliverCommand?: (payload: unknown) => void })
			.__deliverCommand
		if (!deliver) throw new Error('call installHostCommands before openEditor')
		deliver(value)
	}, payload)
}

/** Delivers the step-page command, as the Previous page and Next page entries of the View menu do. */
export async function sendStepPageCommand(
	page: Page,
	direction: 'previous' | 'next',
): Promise<void> {
	await sendHostPayload(page, { name: 'stepPage', direction })
}

/** The addresses the page asked the host of `installHostCommands` to open outside it, in order. */
export async function externalOpened(page: Page): Promise<string[]> {
	return page.evaluate(
		() => (window as unknown as { __externalOpened?: string[] }).__externalOpened ?? [],
	)
}
