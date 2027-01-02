import { contextBridge, ipcRenderer } from 'electron'

// A sandboxed preload cannot load other files of the shell, so the channel names are repeated from
// ipc.ts on purpose; ipc.test.ts checks that the two lists are equal.
const CHANNELS = {
	openFile: 'ttufx:open-file',
	openImages: 'ttufx:open-images',
	saveFile: 'ttufx:save-file',
	saveExport: 'ttufx:save-export',
	saveExports: 'ttufx:save-exports',
	openInNewWindow: 'ttufx:open-in-new-window',
	newWindow: 'ttufx:new-window',
	initialFile: 'ttufx:initial-file',
	openExternal: 'ttufx:open-external',
	setDocumentTitle: 'ttufx:set-document-title',
	setDocumentModified: 'ttufx:set-document-modified',
	setDocumentLanguage: 'ttufx:set-document-language',
	command: 'ttufx:command',
	setFullScreen: 'ttufx:set-full-screen',
	fullScreenLeft: 'ttufx:full-screen-left',
	exportPdf: 'ttufx:export-pdf',
	renderJob: 'ttufx:render-job',
	finishRender: 'ttufx:finish-render',
	installSkill: 'ttufx:install-skill',
	agentLive: 'ttufx:agent-live-state',
	setAgentLive: 'ttufx:agent-live-set',
	regenerateAgentToken: 'ttufx:agent-token-regenerate',
	disconnectAgents: 'ttufx:agent-disconnect',
	copyAgentText: 'ttufx:agent-copy',
	agentLiveChanged: 'ttufx:agent-live',
	agentRequest: 'ttufx:agent-request',
	agentReply: 'ttufx:agent-reply',
	readClipboard: 'ttufx:read-clipboard',
	writeClipboardText: 'ttufx:write-clipboard-text',
}

/**
 * What the page may call (`window.ttufx`): the functions of its host adapter (`apps/editor/src/host/index.ts`)
 * and nothing else, frozen. The page never receives `ipcRenderer` or an IPC event, and never a
 * path: the shell checks every call (sender and arguments) and answers a file with a name, bytes
 * and an opaque reference. A menu command that has a key reaches the page as a key press; one with no key arrives through `onCommand`.
 */
contextBridge.exposeInMainWorld(
	'ttufx',
	Object.freeze({
		openFile: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.openFile),
		// The arguments are forwarded as they come, so that the shell can refuse a call that has any.
		openImages: (...args: unknown[]): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.openImages, ...args),
		saveFile: (file: unknown, mode: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.saveFile, file, mode),
		saveExport: (file: unknown, format: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.saveExport, file, format),
		saveExports: (files: unknown, format: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.saveExports, files, format),
		// A PDF export (spec `desktop-shell`, "A PDF is printed by the shell from the pages the page
		// built"): the pages and the suggested name as they come; the shell checks them.
		exportPdf: (pages: unknown, name: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.exportPdf, pages, name),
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
		// English). A refused value changes nothing.
		setDocumentLanguage: (language: unknown): void => {
			ipcRenderer.invoke(CHANNELS.setDocumentLanguage, language).catch(() => undefined)
		},
		// A menu command that has no key (spec `desktop-shell`, "A menu command with no key reaches
		// the page through a typed command channel"). The page gets the payload and never the IPC
		// event, and checks it before it acts; the preload does not interpret it.
		onCommand: (listener: unknown): (() => void) => {
			if (typeof listener !== 'function') return () => undefined
			const handler = (_event: unknown, payload: unknown): void => {
				listener(payload)
			}
			ipcRenderer.on(CHANNELS.command, handler)
			return () => {
				ipcRenderer.removeListener(CHANNELS.command, handler)
			}
		},
		// Full screen for a presentation (spec `desktop-shell`, "The window goes full screen for a
		// presentation"): the shell checks the argument and answers whether the window was full screen.
		setFullScreen: (on: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.setFullScreen, on),
		// The window left full screen: the listener is called with nothing, never the IPC event.
		// The job of a render window (change `agent-render`), `null` in every other window.
		renderJob: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.renderJob),
		// The result of a render, as it comes: the shell checks the sender and the value.
		finishRender: (result: unknown): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.finishRender, result),
		// The install of the agent skill (change `agent-skill`): the arguments as they come, so that
		// the shell can refuse a call that is not exactly one destination.
		installSkill: (...args: unknown[]): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.installSkill, ...args),
		// The live mode of the agents (change `agent-mcp`): the calls go as they come; the shell
		// checks the sender and the arguments.
		agentLive: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.agentLive),
		setAgentLive: (...args: unknown[]): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.setAgentLive, ...args),
		regenerateAgentToken: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.regenerateAgentToken),
		disconnectAgents: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.disconnectAgents),
		copyAgentText: (...args: unknown[]): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.copyAgentText, ...args),
		// The clipboard of the system for the menus of the board (change `board-context-menu`): the
		// calls go as they come; the shell checks the sender and the arguments.
		readClipboard: (): Promise<unknown> => ipcRenderer.invoke(CHANNELS.readClipboard),
		writeClipboardText: (...args: unknown[]): Promise<unknown> =>
			ipcRenderer.invoke(CHANNELS.writeClipboardText, ...args),
		// The state the shell pushes on each change, without the IPC event.
		onAgentLive: (listener: unknown): (() => void) => {
			if (typeof listener !== 'function') return () => undefined
			const handler = (_event: unknown, state: unknown): void => {
				listener(state)
			}
			ipcRenderer.on(CHANNELS.agentLiveChanged, handler)
			return () => {
				ipcRenderer.removeListener(CHANNELS.agentLiveChanged, handler)
			}
		},
		// A request of an agent for this window: the page's handler gets the request, never its id,
		// and its answer goes back to the shell with the id.
		onAgentRequest: (answer: unknown): (() => void) => {
			if (typeof answer !== 'function') return () => undefined
			const handler = (_event: unknown, message: unknown): void => {
				const { id, request } = (message ?? {}) as { id?: unknown; request?: unknown }
				Promise.resolve()
					.then(() => answer(request))
					.then(
						(reply: unknown) => ipcRenderer.invoke(CHANNELS.agentReply, id, reply),
						(error: unknown) =>
							ipcRenderer.invoke(CHANNELS.agentReply, id, {
								ok: false,
								error: { code: 'failed', message: String(error) },
							}),
					)
					.catch(() => undefined)
			}
			ipcRenderer.on(CHANNELS.agentRequest, handler)
			return () => {
				ipcRenderer.removeListener(CHANNELS.agentRequest, handler)
			}
		},
		onFullScreenLeft: (listener: unknown): (() => void) => {
			if (typeof listener !== 'function') return () => undefined
			const handler = (): void => {
				listener()
			}
			ipcRenderer.on(CHANNELS.fullScreenLeft, handler)
			return () => {
				ipcRenderer.removeListener(CHANNELS.fullScreenLeft, handler)
			}
		},
	}),
)
