import type { Language } from '../i18n'
import {
	type AgentLiveState,
	type AgentPageReply,
	type AgentPageRequest,
	type ClipboardRead,
	type ExportSetResult,
	type HostAdapter,
	type HostFile,
	type HostImage,
	type PdfPage,
	parseHostCommand,
	type RenderJob,
	type RenderResult,
	type SavedFile,
	type SaveMode,
	type SkillDestination,
	type SkillInstall,
} from './index'

/**
 * What the desktop shell's preload hands the page as `window.ttufx` (apps/desktop/preload.ts): exactly
 * the functions of the host adapter, frozen. The shape is repeated here, not imported, because the
 * page and the shell share nothing (`apps/editor/src/layering.test.ts`); the desktop smoke pins the list of
 * names from the page's side.
 */
export interface TtufxApi {
	openFile(): Promise<HostFile | null>
	openImages(): Promise<HostImage[] | null>
	saveFile(file: Pick<HostFile, 'name' | 'bytes'>, mode: SaveMode): Promise<SavedFile | null>
	saveExport(
		file: Pick<HostFile, 'name' | 'bytes'>,
		format: 'svg' | 'png',
	): Promise<SavedFile | null>
	saveExports(
		files: Pick<HostFile, 'name' | 'bytes'>[],
		format: 'svg' | 'png',
	): Promise<ExportSetResult | null>
	openInNewWindow(file: HostFile): Promise<'opened' | 'blocked'>
	newWindow(): Promise<'opened' | 'blocked'>
	initialFile(): Promise<HostFile | null>
	openExternal(url: string): void
	setDocumentTitle(title: string | null): void
	setDocumentModified(modified: boolean): void
	setDocumentLanguage(language: Language | null): void
	onCommand(listener: (payload: unknown) => void): () => void
	setFullScreen(on: boolean): Promise<boolean>
	onFullScreenLeft(listener: (...args: unknown[]) => void): () => void
	exportPdf(pages: PdfPage[], name: string): Promise<SavedFile | null>
	/** The render functions (change `agent-render`); a shell without them has no render window. */
	renderJob?(): Promise<RenderJob | null>
	finishRender?(result: RenderResult): Promise<unknown>
	/** The install of the agent skill (change `agent-skill`); the shell answers a path or null. */
	installSkill?(destination: SkillDestination): Promise<unknown>
	/** The live mode of the agents (change `agent-mcp`); the shell answers its state. */
	agentLive?(): Promise<unknown>
	setAgentLive?(enabled: boolean): Promise<unknown>
	regenerateAgentToken?(): Promise<unknown>
	disconnectAgents?(): Promise<unknown>
	copyAgentText?(what: 'token' | 'config'): Promise<unknown>
	onAgentLive?(listener: (state: unknown) => void): () => void
	/** The clipboard of the system (change `board-context-menu`); the shell answers what it holds. */
	readClipboard?(): Promise<unknown>
	writeClipboardText?(text: string): Promise<unknown>
	onAgentRequest?(handler: (request: AgentPageRequest) => Promise<AgentPageReply>): () => void
}

/** The state of the live mode the shell answered, checked; anything else rejects. */
function checkedLive(answer: unknown): AgentLiveState {
	if (typeof answer === 'object' && answer !== null && !Array.isArray(answer)) {
		const { enabled, token, config, sessions } = answer as Record<string, unknown>
		if (
			typeof enabled === 'boolean' &&
			(token === null || typeof token === 'string') &&
			(config === null || typeof config === 'string') &&
			Array.isArray(sessions) &&
			sessions.every((name) => typeof name === 'string')
		) {
			return { enabled, token, config, sessions: [...sessions] }
		}
	}
	throw new Error('The shell answered the live mode with something else than its state')
}

/** The answer of an install, checked: a path written, or `null`; anything else rejects. */
function checkedInstall(answer: unknown): SkillInstall | null {
	if (answer === null) return null
	if (
		typeof answer === 'object' &&
		!Array.isArray(answer) &&
		typeof (answer as { path?: unknown }).path === 'string'
	) {
		return { path: (answer as { path: string }).path }
	}
	throw new Error('The shell answered an install with something else than a path')
}

declare global {
	interface Window {
		/** The preload's API; absent in a plain browser, where the web host is used. */
		ttufx?: TtufxApi
	}
}

/**
 * The `HostAdapter` of the desktop shell: a thin wrapper on `window.ttufx`. The shell owns the
 * dialogs, the files and the windows; the page only ever holds a name, bytes and an opaque
 * reference.
 */
export function electronHost(api: TtufxApi | undefined = window.ttufx): HostAdapter {
	if (!api) throw new Error('The desktop shell did not provide its API')
	// The document handed to this window is pulled once per page, whoever asks (React runs an
	// effect twice in development), as the web host does.
	let initial: Promise<HostFile | null> | undefined
	return {
		openFile: () => api.openFile(),
		openImages: () => api.openImages(),
		saveFile: (file, mode) => api.saveFile(file, mode),
		saveExport: (file, format) => api.saveExport(file, format),
		saveExports: (files, format) => api.saveExports(files, format),
		exportPdf: (pages, name) => api.exportPdf(pages, name),
		openInNewWindow: (file) => api.openInNewWindow(file),
		newWindow: () => api.newWindow(),
		initialFile: () => {
			initial ??= api.initialFile()
			return initial
		},
		openExternal: (url) => {
			api.openExternal(url)
		},
		setDocumentTitle: (title) => {
			api.setDocumentTitle(title)
		},
		setDocumentModified: (modified) => {
			api.setDocumentModified(modified)
		},
		setDocumentLanguage: (language) => {
			api.setDocumentLanguage(language)
		},
		// The shell sends only checked commands, and the page checks again: a payload that does not
		// parse is dropped, silently.
		onCommand: (listener) =>
			api.onCommand((payload) => {
				const command = parseHostCommand(payload)
				if (command) listener(command)
			}),
		setFullScreen: async (on) => (await api.setFullScreen(on)) === true,
		// The listener hears nothing of what the shell sends: leaving is the whole message.
		onFullScreenLeft: (listener) => api.onFullScreenLeft(() => listener()),
		...(api.agentLive
			? {
					agentLive: async () => checkedLive(await api.agentLive?.()),
					setAgentLive: async (enabled: boolean) => checkedLive(await api.setAgentLive?.(enabled)),
					regenerateAgentToken: async () => checkedLive(await api.regenerateAgentToken?.()),
					disconnectAgents: async () => checkedLive(await api.disconnectAgents?.()),
					copyAgentText: async (what: 'token' | 'config') => {
						await api.copyAgentText?.(what)
					},
					onAgentLive: (listener: (state: AgentLiveState) => void) =>
						api.onAgentLive?.((state) => {
							// A state of the wrong shape is ignored.
							try {
								listener(checkedLive(state))
							} catch {
								// nothing to show
							}
						}) ?? (() => undefined),
					onAgentRequest: (handler: (request: AgentPageRequest) => Promise<AgentPageReply>) =>
						api.onAgentRequest?.(handler) ?? (() => undefined),
				}
			: {}),
		...(api.installSkill
			? {
					installSkill: async (destination: SkillDestination) =>
						checkedInstall(await api.installSkill?.(destination)),
				}
			: {}),
		// The shell reads and writes the clipboard of the system (change `board-context-menu`, design
		// D5): the page has no clipboard permission, and the read asks the user nothing.
		readClipboard: async () => checkedRead(await api.readClipboard?.()),
		writeClipboardText: async (text) => (await api.writeClipboardText?.(text)) === true,
		peeksClipboard: true,
		renderJob: async () => (await api.renderJob?.()) ?? null,
		finishRender: async (result) => {
			await api.finishRender?.(result)
		},
	}
}

/** A read of the clipboard as the shell answers it, checked; a wrong shape reads as refused. */
function checkedRead(answer: unknown): ClipboardRead | 'refused' {
	if (typeof answer !== 'object' || answer === null) return 'refused'
	const { text, html, pictures } = answer as Record<string, unknown>
	if (typeof text !== 'string' || typeof html !== 'string' || !Array.isArray(pictures))
		return 'refused'
	const checked: ClipboardRead = { text, html, pictures: [] }
	for (const picture of pictures) {
		const { name, type, bytes } = (picture ?? {}) as Record<string, unknown>
		if (typeof name !== 'string' || typeof type !== 'string' || !(bytes instanceof Uint8Array))
			return 'refused'
		checked.pictures.push({ name, type, bytes })
	}
	return checked
}
