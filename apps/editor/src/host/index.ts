import type { Language } from '../i18n'
import type { BoardTransport } from './online'

/**
 * A file as the host moves it: a name and bytes. The host never knows the format. `ref` is an
 * opaque token that only the host which read the file understands (the desktop shell uses it to
 * remember where the file is, without the page ever learning a path); the web host never sets it.
 */
export interface HostFile {
	name: string
	bytes: Uint8Array
	ref?: string
}

/**
 * An image file as the host moves it (spec `image-import`): a file name alone and its bytes, or no
 * bytes and the reason: the file is over the limit and was not read, or it could not be read. The
 * page never learns a path.
 */
export interface HostImage {
	name: string
	bytes: Uint8Array | null
	reason?: 'tooLarge' | 'unreadable'
}

/**
 * The largest image file taken in, 20 MiB. The core refuses a larger one too; the host checks
 * first so that a huge file is never read into the page. The core and the shell hold the same
 * number, and `apps/editor/src/limits.test.ts` pins the three.
 */
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024

/**
 * Save writes into the file of the window when the host has one (the desktop shell) and asks where
 * otherwise; Save As always asks. The web host cannot write in place and downloads in both modes.
 */
export type SaveMode = 'save' | 'saveAs'

/** What a save reports: the name of the file that was written. */
export interface SavedFile {
	name: string
}

/**
 * What an export of all pages reports (change `pages-export`, design D3): the names of the files
 * written, in order, and the name of the file whose write failed (the writing stopped there), or
 * `null` when every file was written. Names only, never a path.
 */
/** A page of a PDF export: an SVG document as text and its size in points. */
export interface PdfPage {
	svg: string
	width: number
	height: number
}

/** What an install of the agent skill reports: the folder written, to show to the user. */
export interface SkillInstall {
	path: string
}

/** Where the agent skill is installed: the skills of Claude Code, or a folder the user chooses. */
export type SkillDestination = 'claudeCode' | 'folder'

/**
 * The state of the live mode of the agents (change `agent-mcp`, design D6): the preference, the
 * token and the MCP configuration while it is on, and the client names of the open sessions
 * (`''` for a client that gave none).
 */
export interface AgentLiveState {
	enabled: boolean
	token: string | null
	config: string | null
	sessions: string[]
}

/** A request of an agent to the page of its window (design D4): no id, no token. */
export type AgentPageRequest =
	| { method: 'apply'; params: { commands: unknown[] } }
	| { method: 'describe'; params: Record<string, never> }
	| {
			method: 'render'
			params: {
				target: { type: 'page'; pageId: string } | { type: 'frame'; frameId: string }
				scale?: 1 | 2 | 3 | 4
			}
	  }

/** The answer of the page to a request of an agent. */
export type AgentPageReply =
	| { ok: true; result: unknown }
	| { ok: false; error: { code: string; message: string; candidates?: unknown[] } }

export interface ExportSetResult {
	written: string[]
	failed: string | null
}

/**
 * A menu command that has no key, as the shell sends it (spec `desktop-shell`, "A menu command with
 * no key reaches the page through a typed command channel"). A closed union: a new command is one
 * more member, and the compiler lists the places to handle it. The shell repeats the type
 * (`apps/desktop/ipc.ts`) because the page and the shell share nothing.
 */
export type HostCommand =
	| { name: 'setLanguage'; language: Language }
	| { name: 'stepPage'; direction: 'previous' | 'next' }
	| { name: 'present'; from: 'first' | 'here' }

/**
 * A command checked: a name of the closed list with exactly its keys and an argument of the
 * expected kind, or `undefined` for anything else, which the caller drops without a message.
 */
export function parseHostCommand(value: unknown): HostCommand | undefined {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
	const keys = Object.keys(value)
	const { name, language, direction, from } = value as Record<string, unknown>
	if (name === 'setLanguage' && keys.length === 2 && keys.includes('language')) {
		return language === 'en' || language === 'fr' ? { name, language } : undefined
	}
	if (name === 'stepPage' && keys.length === 2 && keys.includes('direction')) {
		return direction === 'previous' || direction === 'next' ? { name, direction } : undefined
	}
	if (name === 'present' && keys.length === 2 && keys.includes('from')) {
		return from === 'first' || from === 'here' ? { name, from } : undefined
	}
	return undefined
}

/** The target of a render, by the ids of the document (change `agent-render`, design D5). */
export type RenderTarget =
	| { type: 'page'; pageId: string }
	| { type: 'frame'; frameId: string }
	| { type: 'selection'; ids: string[] }
	| { type: 'presentation' }

/**
 * The job of a render window (design D5): the target, the format, and the scale and Background
 * the run sets. No path and no file name.
 */
export interface RenderJob {
	target: RenderTarget
	format: 'png' | 'svg' | 'pdf'
	scale?: 1 | 2 | 3 | 4
	background?: boolean
}

/** What the page of a render window hands back: the files, the pages of a PDF, or why not. */
export type RenderResult =
	| { ok: true; files: { bytes: Uint8Array }[] }
	| { ok: true; pdf: PdfPage[] }
	| {
			ok: false
			code: 'invalidFile' | 'unknownTarget' | 'tooLarge' | 'nothingToExport' | 'failed'
	  }

/**
 * What depends on the shell around the page: files and windows (foundations, design D10).
 * Pointer and keyboard input, the clock and text measurement are not here: they are the same in
 * every shell. The web implementation (the test and dev bench) uses a file input and a download;
 * the desktop shell uses native dialogs behind the same interface.
 */
/** A picture of the system clipboard (change `board-context-menu`, design D5): its type and bytes. */
export interface ClipboardPicture {
	name: string
	type: string
	bytes: Uint8Array
}

/** What the system clipboard holds, as a menu reads it: its plain text, its HTML, its pictures. */
export interface ClipboardRead {
	text: string
	html: string
	pictures: ClipboardPicture[]
}

export interface HostAdapter {
	/** Asks the user for a file; `null` when they cancel. */ openFile(): Promise<HostFile | null>
	/**
	 * Asks the user for one or several image files (JPEG, PNG, SVG) and answers each with its name
	 * and bytes; `null` when they cancel. A file over `MAX_IMAGE_BYTES` is answered without bytes
	 * and with `tooLarge`, and is never read.
	 */
	openImages(): Promise<HostImage[] | null>
	/**
	 * Saves a file. Answers the name that was written, or `null` when the user canceled a dialog;
	 * rejects when the file cannot be written.
	 */
	saveFile(file: Pick<HostFile, 'name' | 'bytes'>, mode: SaveMode): Promise<SavedFile | null>
	/**
	 * Gives the host a picture of the drawing to write (spec `export`, `desktop-shell`): a suggested
	 * file name, the bytes the page built and the format (`svg` or `png`). The host only writes
	 * them. Answers the name that was written, or `null` when the user canceled a dialog; rejects
	 * when the file cannot be written. It is not a save: it changes no file of the window. The
	 * page never learns a path.
	 */
	saveExport(
		file: Pick<HostFile, 'name' | 'bytes'>,
		format: 'svg' | 'png',
	): Promise<SavedFile | null>
	/**
	 * Gives the host the files of an export of all pages to write (spec `export`, `desktop-shell`;
	 * change `pages-export`, design D3): for each, a file name alone and the bytes the page built,
	 * and the format (`svg` or `png`). The desktop shell asks for a folder and writes every file
	 * into it, in order; the web build downloads them one after the other. Answers the names
	 * written and, when a write failed, the name of that file (the writing stops there); `null`
	 * when the user canceled the folder chooser. It is not a save. The page never learns a path.
	 */
	saveExports(
		files: Pick<HostFile, 'name' | 'bytes'>[],
		format: 'svg' | 'png',
	): Promise<ExportSetResult | null>
	/**
	 * Gives the host the pages of a PDF to print and write (spec `export`, `desktop-shell`; change
	 * `presentation-pdf`, design D2): each page an SVG document as text with its size in points, and
	 * a suggested file name. Only the desktop shell has it: the web build cannot print a PDF, and the
	 * dialog disables the format where it is missing. Answers the name written, `null` when the user
	 * canceled the save dialog; rejects when the print or the write fails. It is not a save.
	 */
	exportPdf?(pages: PdfPage[], name: string): Promise<SavedFile | null>
	/**
	 * Installs the agent skill (spec `desktop-shell`, "The host adapter installs the agent skill";
	 * change `agent-skill`, design D7). Only the desktop shell has it: the web build disables the
	 * Agent skill button where it is missing. The shell chooses the folder, asks before replacing
	 * and copies; it answers the folder written (the one path the page receives, only to show it),
	 * `null` when the user canceled the chooser or the question, and rejects on a failure.
	 */
	installSkill?(destination: SkillDestination): Promise<SkillInstall | null>
	/**
	 * The live mode of the agents (spec `desktop-shell`, "The host adapter carries the live mode";
	 * change `agent-mcp`, design D6). Only the desktop shell has these: the shell holds the
	 * preference, the token, the socket and the sessions; the page shows the state, asks for
	 * changes and answers the requests of the agents for its own window.
	 */
	agentLive?(): Promise<AgentLiveState>
	setAgentLive?(enabled: boolean): Promise<AgentLiveState>
	regenerateAgentToken?(): Promise<AgentLiveState>
	disconnectAgents?(): Promise<AgentLiveState>
	/** Puts the token or the configuration on the clipboard of the system. */
	copyAgentText?(what: 'token' | 'config'): Promise<void>
	/** Follows the state of the live mode; answers the function that stops following. */
	onAgentLive?(listener: (state: AgentLiveState) => void): () => void
	/** Answers the requests of the agents for this window; answers the function that stops. */
	onAgentRequest?(handler: (request: AgentPageRequest) => Promise<AgentPageReply>): () => void
	/**
	 * Opens an address outside the page: a link of a text. The caller has checked the scheme (the
	 * core owns that rule); the host only opens what it is given, in its own way.
	 */
	openExternal(url: string): void
	/**
	 * Opens a document in a new window (document-file, "Opening a document in a new window"). The
	 * answer is `blocked` when the host refuses to open one, so that the page can offer a link that
	 * tries again from a click. In the web build the window is a new browser tab; the desktop shell
	 * gives a real window. It must open the window before it awaits anything.
	 */
	openInNewWindow(file: HostFile): Promise<'opened' | 'blocked'>
	/**
	 * Opens a window on a new, blank document (`document-file`, "Starting a new document in a new
	 * window"). The window pulls no file, so the page starts on the starting board of
	 * `starter-board`. The answer is `blocked` when the host refuses to open a window, so that the
	 * page can offer a link that tries again from a click. It must open the window before it
	 * awaits anything.
	 */
	newWindow(): Promise<'opened' | 'blocked'>
	/** The document this window was opened for, if any; `null` for a window that starts blank. */
	initialFile(): Promise<HostFile | null>
	/**
	 * Names the window after the title of its document (spec `document-properties`, design D6):
	 * the title when it has one, or `null` when it has none, so that the window keeps the title it
	 * had (the web build writes `document.title`, the shell composes the title of the window). The
	 * page never sends a path.
	 */
	setDocumentTitle(title: string | null): void
	/**
	 * The document has changed since its last Save or Open (spec `undo-redo`, `desktop-shell`):
	 * the web build writes the dot of `document.title`, the desktop shell keeps the state of the
	 * window for the dot of its title and, on macOS, for its document-edited state.
	 */
	setDocumentModified(modified: boolean): void
	/**
	 * The language that the document of this window records, or `null` when it records none (spec
	 * `desktop-shell`, "The menu follows the language of the document of the focused window"). The
	 * shell falls back to English; the page sends no label and no path.
	 */
	setDocumentLanguage(language: Language | null): void
	/**
	 * Receives the menu commands that have no key (`desktop-shell`): the listener is called with a
	 * command already checked, never with anything else, and the returned function stops the
	 * delivery. The web build has no menu and never calls it.
	 */
	onCommand(listener: (command: HostCommand) => void): () => void
	/**
	 * Puts the window full screen, or takes it out of full screen, for a presentation (spec
	 * `desktop-shell`, "The window goes full screen for a presentation"). Answers whether the window
	 * was full screen before the call, and never rejects: a browser that refuses answers too.
	 */
	setFullScreen(on: boolean): Promise<boolean>
	/**
	 * Tells the page that the window left full screen, whatever made it leave (the system, the
	 * browser or the page itself); the returned function stops the listening.
	 */
	onFullScreenLeft(listener: () => void): () => void
	/** The render job of this window, `null` outside a render window (change `agent-render`). */
	renderJob(): Promise<RenderJob | null>
	/** Hands the shell the result of a render; the web build does nothing. */
	finishRender(result: RenderResult): Promise<void>
	/**
	 * The link to an online board (change `online-client`, design D2). Only the web build has it:
	 * the desktop shell never joins a board.
	 */
	boardTransport?: BoardTransport
	/**
	 * Reads the system clipboard for a Paste chosen in a menu (change `board-context-menu`, design
	 * D5); `'refused'` when the browser does not let the page read it.
	 */
	readClipboard(): Promise<ClipboardRead | 'refused'>
	/** Writes a plain text on the system clipboard; `false` when it was refused. */
	writeClipboardText(text: string): Promise<boolean>
	/** Reading the clipboard asks the user nothing (the desktop app). */
	readonly peeksClipboard: boolean
}
