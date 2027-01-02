/**
 * The channels between the page and the shell, one per function of the host adapter that needs
 * the main process. The sandboxed preload cannot import this file, so it repeats the list;
 * `ipc.test.ts` checks that the two are equal.
 */
export const CHANNELS = {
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

/** The largest file that crosses the bridge, either way. IPC copies it, so the limit is a bound. */
export const MAX_FILE_BYTES = 256 * 1024 * 1024
/** The largest export file the shell writes (spec `desktop-shell`): 512 MiB. */
export const MAX_EXPORT_BYTES = 512 * 1024 * 1024
/** The most files an export of all pages writes in one call (change `pages-export`). */
export const MAX_EXPORT_FILES = 1000
export const MAX_NAME_LENGTH = 255
export const MAX_URL_LENGTH = 2048
/** The longest title of a document the shell accepts (spec `document-properties`). */
export const MAX_TITLE_LENGTH = 200

const PAGE_PREFIX = 'app://ttufx/'

/** The frame that sent a message, as Electron reports it (`event.senderFrame`). */
export interface SenderFrame {
	parent: unknown
	url: string
}

/** Only the main frame of the application's own page may call the shell. */
export function isOwnPage(frame: SenderFrame | null | undefined): boolean {
	return !!frame && frame.parent === null && frame.url.startsWith(PAGE_PREFIX)
}

export type SaveMode = 'save' | 'saveAs'

export function parseMode(value: unknown): SaveMode | null {
	return value === 'save' || value === 'saveAs' ? value : null
}

/** The format of the token that `registry.ts` issues. */
export const REF_PATTERN = /^[0-9a-f]{32}$/

/** A reference token, nothing for none given, or `null` for a value that is not a token. */
export function parseRef(value: unknown): string | undefined | null {
	if (value === undefined) return undefined
	return typeof value === 'string' && REF_PATTERN.test(value) ? value : null
}

export function parseUrl(value: unknown): string | null {
	return typeof value === 'string' && value.length > 0 && value.length <= MAX_URL_LENGTH
		? value
		: null
}

/**
 * The title of a document as the page gives it (spec `document-properties`, design D6): `null`
 * for a document without a title, a text of at most 200 characters, or `undefined` for a value
 * the shell must ignore.
 */
export function parseTitle(value: unknown): string | null | undefined {
	if (value === null) return null
	return typeof value === 'string' && value.length <= MAX_TITLE_LENGTH ? value : undefined
}

/**
 * The modified state of the document of a window (spec `desktop-shell`, "A modified window shows it
 * in its title"): one of the two booleans, or `undefined` for a value the shell must ignore.
 */
export function parseModified(value: unknown): boolean | undefined {
	return typeof value === 'boolean' ? value : undefined
}

/**
 * The language that the document of a window records (spec `desktop-shell`): `null` for a document
 * without a language, one of the two codes, or `undefined` for a value the shell must ignore. The
 * codes are the page's two (`apps/editor/src/i18n/`), repeated here because the shell never imports `apps/editor/src/`.
 */
export function parseLanguage(value: unknown): 'en' | 'fr' | null | undefined {
	if (value === null) return null
	return value === 'en' || value === 'fr' ? value : undefined
}

/**
 * A menu command that has no key, as the shell sends it to the page (spec `desktop-shell`, "A menu
 * command with no key reaches the page through a typed command channel"). A closed union: one
 * member today, and a new command is one more member. The page repeats the type
 * (`apps/editor/src/host/index.ts`) because the page and the shell share nothing.
 */
export type HostCommand =
	| { name: 'setLanguage'; language: 'en' | 'fr' }
	| { name: 'stepPage'; direction: 'previous' | 'next' }
	| { name: 'present'; from: 'first' | 'here' }

/**
 * A command checked: a name of the closed list with exactly its keys and an argument of the
 * expected kind, or `undefined` for anything else, which the caller ignores.
 */
export function parseHostCommand(value: unknown): HostCommand | undefined {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
	const keys = Object.keys(value)
	const { name, language, direction, from } = value as Record<string, unknown>
	if (name === 'setLanguage' && keys.length === 2 && keys.includes('language')) {
		const code = parseLanguage(language)
		return code === 'en' || code === 'fr' ? { name, language: code } : undefined
	}
	if (name === 'stepPage' && keys.length === 2 && keys.includes('direction')) {
		return direction === 'previous' || direction === 'next' ? { name, direction } : undefined
	}
	if (name === 'present' && keys.length === 2 && keys.includes('from')) {
		return from === 'first' || from === 'here' ? { name, from } : undefined
	}
	return undefined
}

/** What `sendCommand` needs of a window: a test double is enough. */
export interface CommandTarget {
	isDestroyed(): boolean
	webContents: { send(channel: string, ...args: unknown[]): void }
}

/**
 * Sends a command to one window, and only what `parseHostCommand` accepts, rebuilt from its
 * checked fields. A missing or destroyed window gets nothing.
 */
export function sendCommand(window: CommandTarget | null | undefined, command: HostCommand): void {
	if (!window || window.isDestroyed()) return
	const checked = parseHostCommand(command)
	if (checked) window.webContents.send(CHANNELS.command, checked)
}

function isBytes(value: unknown): value is Uint8Array {
	return (
		value instanceof Uint8Array || Object.prototype.toString.call(value) === '[object Uint8Array]'
	)
}

export interface ParsedFile {
	name: string
	bytes: Uint8Array
	ref?: string
}

/**
 * A file as the page gives it, checked: a name that is a file name and not a path (it is only a
 * suggestion for a dialog, never a path to write), bytes within the limit, and a reference of the
 * token format when there is one. Anything else about the object is dropped.
 */
export function parseFile(value: unknown, maxBytes: number = MAX_FILE_BYTES): ParsedFile | null {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
	const { name, bytes, ref } = value as Record<string, unknown>
	if (typeof name !== 'string' || name.length === 0 || name.length > MAX_NAME_LENGTH) return null
	if (/[\\/\0]/.test(name)) return null
	if (!isBytes(bytes) || bytes.byteLength > maxBytes) return null
	const token = parseRef(ref)
	if (token === null) return null
	return token === undefined ? { name, bytes } : { name, bytes, ref: token }
}

export interface ParsedExport {
	name: string
	bytes: Uint8Array
	format: 'svg' | 'png'
}

/**
 * An export as the page gives it, checked (spec `desktop-shell`, "Export uses the native save
 * dialog of the shell"): a suggested name that is a file name and not a path, bytes within 512 MiB,
 * and one of the two formats. Anything else about the object is dropped.
 */
export function parseExport(
	value: unknown,
	rawFormat: unknown,
	maxBytes: number = MAX_EXPORT_BYTES,
): ParsedExport | null {
	if (rawFormat !== 'svg' && rawFormat !== 'png') return null
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
	const { name, bytes } = value as Record<string, unknown>
	if (typeof name !== 'string' || name.length === 0 || name.length > MAX_NAME_LENGTH) return null
	if (/[\\/\0]/.test(name)) return null
	if (!isBytes(bytes) || bytes.byteLength > maxBytes) return null
	return { name, bytes, format: rawFormat }
}

export interface ParsedExports {
	files: { name: string; bytes: Uint8Array }[]
	format: 'svg' | 'png'
}

/**
 * The files of an export of all pages as the page gives them, checked (spec `desktop-shell`,
 * "Exporting all pages uses the native folder chooser of the shell"): a list of 1 to 1 000 files,
 * each a file name alone that ends with the extension of the format and bytes within 512 MiB, no
 * two names equal without regard to case, and one of the two formats. Anything else about a file
 * is dropped; `null` refuses the whole call.
 */
export function parseExports(
	rawFiles: unknown,
	rawFormat: unknown,
	maxBytes: number = MAX_EXPORT_BYTES,
): ParsedExports | null {
	if (rawFormat !== 'svg' && rawFormat !== 'png') return null
	if (!Array.isArray(rawFiles) || rawFiles.length === 0 || rawFiles.length > MAX_EXPORT_FILES)
		return null
	const files: ParsedExports['files'] = []
	const names = new Set<string>()
	for (const raw of rawFiles) {
		const parsed = parseExport(raw, rawFormat, maxBytes)
		if (!parsed?.name.endsWith(`.${rawFormat}`)) return null
		const key = parsed.name.toLowerCase()
		if (names.has(key)) return null
		names.add(key)
		files.push({ name: parsed.name, bytes: parsed.bytes })
	}
	return { files, format: rawFormat }
}

/** What `applyFullScreen` needs of a window: a test double is enough. */
export interface FullScreenWindow {
	isFullScreen(): boolean
	setFullScreen(on: boolean): void
}

/**
 * The full screen call of a page (spec `desktop-shell`, "The window goes full screen for a
 * presentation"): with a boolean, answers whether the window was full screen and puts it in or out
 * of full screen; anything else, or no window, is ignored and answers `undefined`.
 */
export function applyFullScreen(
	window: FullScreenWindow | null | undefined,
	raw: unknown,
): boolean | undefined {
	if (typeof raw !== 'boolean' || !window) return undefined
	const was = window.isFullScreen()
	window.setFullScreen(raw)
	return was
}

/** A page of a PDF as the page gives it: an SVG document as text and its size in points. */
export interface PdfPage {
	svg: string
	width: number
	height: number
}

export interface ParsedPdfExport {
	pages: PdfPage[]
	name: string
}

/** The largest side of a page of a PDF, in points (spec `export`, 200 inches). */
export const MAX_PDF_POINTS = 14_400

const isPageSide = (value: unknown): value is number =>
	typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_PDF_POINTS

/**
 * A PDF export as the page gives it, checked (spec `desktop-shell`, "A PDF is printed by the shell
 * from the pages the page built"): a list of 1 to 1 000 pages, each an SVG as text with a width and
 * a height in (0, 14 400] points, the SVG texts within 512 MiB in all (UTF-8), and a suggested name
 * that is a file name alone ending with `.pdf`. Anything else about a page is dropped; `null`
 * refuses the whole call.
 */
export function parsePdfExport(
	rawPages: unknown,
	rawName: unknown,
	maxBytes: number = MAX_EXPORT_BYTES,
): ParsedPdfExport | null {
	if (typeof rawName !== 'string' || rawName.length === 0 || rawName.length > MAX_NAME_LENGTH)
		return null
	if (/[\\/\0]/.test(rawName) || !rawName.toLowerCase().endsWith('.pdf')) return null
	if (!Array.isArray(rawPages) || rawPages.length === 0 || rawPages.length > MAX_EXPORT_FILES)
		return null
	const pages: PdfPage[] = []
	let bytes = 0
	for (const raw of rawPages) {
		if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
		const { svg, width, height } = raw as Record<string, unknown>
		if (typeof svg !== 'string' || !isPageSide(width) || !isPageSide(height)) return null
		bytes += Buffer.byteLength(svg, 'utf8')
		if (bytes > maxBytes) return null
		pages.push({ svg, width, height })
	}
	return { pages, name: rawName }
}

/** What the page of a render window hands back (change `agent-render`, design D5). */
export type RenderResult =
	| { ok: true; files: { bytes: Uint8Array }[] }
	| { ok: true; pdf: PdfPage[] }
	| {
			ok: false
			code: 'invalidFile' | 'unknownTarget' | 'tooLarge' | 'nothingToExport' | 'failed'
	  }

const RENDER_FAILURES = new Set([
	'invalidFile',
	'unknownTarget',
	'tooLarge',
	'nothingToExport',
	'failed',
])

/**
 * A render result as the page gives it, checked (design D5): 1 to 1 000 files of bytes within
 * 512 MiB in all, or the pages of a PDF as `parsePdfExport` checks them, or a known failure code.
 * Anything else about the object is dropped; `null` refuses the call.
 */
export function parseRenderResult(
	value: unknown,
	maxBytes: number = MAX_EXPORT_BYTES,
): RenderResult | null {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
	const { ok, files, pdf, code } = value as Record<string, unknown>
	if (ok === false) {
		return typeof code === 'string' && RENDER_FAILURES.has(code)
			? { ok: false, code: code as Extract<RenderResult, { ok: false }>['code'] }
			: null
	}
	if (ok !== true || (files === undefined) === (pdf === undefined)) return null
	if (pdf !== undefined) {
		const parsed = parsePdfExport(pdf, 'render.pdf', maxBytes)
		return parsed ? { ok: true, pdf: parsed.pages } : null
	}
	if (!Array.isArray(files) || files.length === 0 || files.length > MAX_EXPORT_FILES) return null
	const out: { bytes: Uint8Array }[] = []
	let total = 0
	for (const file of files) {
		if (typeof file !== 'object' || file === null) return null
		const { bytes } = file as Record<string, unknown>
		if (!isBytes(bytes)) return null
		total += bytes.byteLength
		if (total > maxBytes) return null
		out.push({ bytes })
	}
	return { ok: true, files: out }
}

/** Where the agent skill is installed (change `agent-skill`, design D6). */
export type SkillDestination = 'claudeCode' | 'folder'

/**
 * The destination of an install of the agent skill: the arguments of the call must be exactly one
 * of the two destinations, else `null`.
 */
export function parseSkillDestination(args: unknown[]): SkillDestination | null {
	if (args.length !== 1) return null
	const [destination] = args
	return destination === 'claudeCode' || destination === 'folder' ? destination : null
}

/** What the copy of the live mode puts on the clipboard (change `agent-mcp`). */
export type AgentCopy = 'token' | 'config'

/** The answer of a page to a request of an agent (change `agent-mcp`, design D6). */
export type AgentReply =
	| { ok: true; result: unknown }
	| { ok: false; error: { code: string; message: string; candidates?: unknown[] } }

/** The switch of the live mode: exactly one boolean, else `null`. */
export function parseAgentLiveSwitch(args: unknown[]): boolean | null {
	if (args.length !== 1) return null
	return typeof args[0] === 'boolean' ? args[0] : null
}

/** What to copy: exactly `'token'` or `'config'`, else `null`. */
export function parseAgentCopy(args: unknown[]): AgentCopy | null {
	if (args.length !== 1) return null
	return args[0] === 'token' || args[0] === 'config' ? args[0] : null
}

/** The answer of a page to a request: exactly a request id and a reply of the right shape. */
export function parseAgentReply(args: unknown[]): { id: number; reply: AgentReply } | null {
	if (args.length !== 2) return null
	const [id, reply] = args
	if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 0) return null
	if (typeof reply !== 'object' || reply === null || Array.isArray(reply)) return null
	const { ok, result, error } = reply as Record<string, unknown>
	if (ok === true && 'result' in reply) return { id, reply: { ok: true, result } }
	if (ok !== false || typeof error !== 'object' || error === null) return null
	const { code, message, candidates } = error as Record<string, unknown>
	if (typeof code !== 'string' || typeof message !== 'string') return null
	if (candidates !== undefined && !Array.isArray(candidates)) return null
	return {
		id,
		reply: {
			ok: false,
			error: candidates === undefined ? { code, message } : { code, message, candidates },
		},
	}
}

/** The text of a write of the clipboard (change `board-context-menu`, design D5). */
export function parseClipboardText(args: unknown[]): string | null {
	if (args.length !== 1) return null
	const [text] = args
	return typeof text === 'string' && text.length <= MAX_FILE_BYTES ? text : null
}
