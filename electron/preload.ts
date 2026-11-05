import { contextBridge, ipcRenderer } from 'electron'

// A sandboxed preload cannot load other files of the shell, so the channel names are repeated from
// ipc.ts on purpose; ipc.test.ts checks that the two lists are equal.
const CHANNELS = {
	openFile: 'ttufx:open-file',
	openImages: 'ttufx:open-images',
	saveFile: 'ttufx:save-file',
	saveExport: 'ttufx:save-export',
	openInNewWindow: 'ttufx:open-in-new-window',
	newWindow: 'ttufx:new-window',
	initialFile: 'ttufx:initial-file',
	openExternal: 'ttufx:open-external',
	setDocumentTitle: 'ttufx:set-document-title',
	setDocumentModified: 'ttufx:set-document-modified',
	setDocumentLanguage: 'ttufx:set-document-language',
	command: 'ttufx:command',
}

// Main passes the locale of the host to each window as a launch argument (validated there).
const LOCALE_ARGUMENT = '--ttufx-locale='
const locale =
	process.argv.find((a) => a.startsWith(LOCALE_ARGUMENT))?.slice(LOCALE_ARGUMENT.length) ?? 'en'

/**
 * What the page may call (`window.ttufx`): the functions of its host adapter (`src/host/index.ts`)
 * and nothing else, frozen. The page never receives `ipcRenderer` or an IPC event, and never a
 * path: the shell checks every call (sender and arguments) and answers a file with a name, bytes
 * and an opaque reference. A menu command reaches the page as a key press, not through here.
 */
contextBridge.exposeInMainWorld(
	'ttufx',
	Object.freeze({
		locale: (): string => locale,
		openFile: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.openFile),
		// The arguments are forwarded as they come, so that the shell can refuse a call that has any.
		openImages: (...args: unknown[]): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.openImages, ...args),
		saveFile: (file: unknown, mode: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.saveFile, file, mode),
		saveExport: (file: unknown, format: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.saveExport, file, format),
		openInNewWindow: (file: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.openInNewWindow, file),
		newWindow: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.newWindow),
		initialFile: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.initialFile),
		openExternal: (url: unknown): void => {
			// Nothing comes back: a refused or failed address is the shell's business, not the page's.
			ipcRenderer.invoke(CHANNELS.openExternal, url).catch(() => undefined)
		},
		// The title of the document, or nothing when it has none. A refused value changes nothing.
		setDocumentTitle: (title: unknown): void => {
			ipcRenderer.invoke(CHANNELS.setDocumentTitle, title).catch(() => undefined)
		},
		// The document is modified since its last Save or Open (the shell shows the dot and, on
		// macOS, the edited state of the window). A refused value changes nothing.
		setDocumentModified: (modified: unknown): void => {
			ipcRenderer.invoke(CHANNELS.setDocumentModified, modified).catch(() => undefined)
		},
		// The language of the document, or nothing when it records none (the shell falls back to
		// the locale of the host). A refused value changes nothing.
		setDocumentLanguage: (language: unknown): void => {
			ipcRenderer.invoke(CHANNELS.setDocumentLanguage, language).catch(() => undefined)
		},
	}),
)
