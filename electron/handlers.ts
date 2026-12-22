import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, lstat, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import {
	app,
	BrowserWindow,
	clipboard,
	dialog,
	type IpcMainInvokeEvent,
	ipcMain,
	type Session,
	session,
	shell,
	type WebContents,
} from 'electron'
import type { AgentLive } from './agent-live'
import { externalAddress } from './external'
import { EXTENSION, withExportExtension, withExtension, writeAtomic } from './files'
import { IMAGE_EXTENSIONS, readImages } from './images'
import {
	type AgentReply,
	applyFullScreen,
	CHANNELS,
	isOwnPage,
	MAX_FILE_BYTES,
	parseAgentCopy,
	parseAgentLiveSwitch,
	parseAgentReply,
	parseClipboardText,
	parseExport,
	parseExports,
	parseFile,
	parseLanguage,
	parseMode,
	parseModified,
	parsePdfExport,
	parseRenderResult,
	parseSkillDestination,
	parseTitle,
	parseUrl,
} from './ipc'
import { LABELS, menuLanguage } from './labels'
import { PRINT_OPTIONS, type PrintPage, printHtml } from './pdf'
import type { Tokens, Windows } from './registry'
import type { RenderJobs } from './render'
import { claudeSkillsFolder, fillSkill, skillPaths } from './skill'
import { bringToFront } from './window'

/** What the shell needs from the rest of the process: the windows' memory and how to open one. */
export interface Shell {
	windows: Windows
	tokens: Tokens
	/** The render windows and their jobs (change `agent-render`); empty in a normal start. */
	renders: RenderJobs<WebContents>
	/** Opens a window for a document; the page of that window pulls it. No document: a blank one. */
	openWindow(document?: { name: string; bytes: Uint8Array }, path?: string): void
	/**
	 * Names the window after the title of its document and its file (title, and on macOS the proxy
	 * icon). A file or a path may be absent: a window without a file.
	 */
	nameWindow(contents: WebContents, fileName: string | undefined, path: string | undefined): void
	/**
	 * Rebuilds the application menu in the language of the document of the focused window (spec
	 * `desktop-shell`), after a change of that language.
	 */
	refreshMenu(): void
	/**
	 * Puts the path of a file the application opened or wrote at the top of the recent files (spec
	 * `document-file`, "The host remembers the recent files").
	 */
	recordRecent(path: string): void
	/** The live mode of the agents (change `agent-mcp`); absent in the render mode. */
	agent?: AgentLive
	/** The answer of a page to a request of an agent; one to no request is dropped. */
	agentReply?(sender: WebContents, id: number, reply: AgentReply): void
}

const FILTERS = [{ name: 'TimeToUnfix', extensions: [EXTENSION.slice(1)] }]

/** A call that is not from the application's own page, or whose arguments are wrong, is refused. */
function refuse(): never {
	throw new Error('The call was refused')
}

/**
 * The window this process holds for a path, when it is alive and is not `except` (the caller): a
 * window the shell could focus, or nothing. A dead entry of the index is never used (design D4).
 */
function liveHolder(
	windows: Windows,
	path: string,
	except: WebContents,
): BrowserWindow | undefined {
	const holder = windows.windowForPath(path)
	if (!holder || holder === except) return undefined
	const win = BrowserWindow.fromWebContents(holder as WebContents)
	return win && !win.isDestroyed() ? win : undefined
}

/** The in-memory session of the print windows: never `persist:`, shared with no window of the app. */
const PRINT_PARTITION = 'ttufx-print'
/** The origin the print documents are served from, by the print session alone. */
const PRINT_ORIGIN = 'app://print/'

/** The documents being printed, by their one-time name, served from memory. */
const printDocuments = new Map<string, string>()
let printSession: Session | undefined

/**
 * The session of the print windows, set up once: its own `app` handler answers the documents being
 * printed and nothing else (a `data:` URL is limited to 2 MB, and a temporary file would make the
 * window read a file), and every request that is not one of them or a `data:` address is canceled.
 */
function printSessionOf(): Session {
	if (printSession) return printSession
	const ses = session.fromPartition(PRINT_PARTITION)
	ses.protocol.handle('app', (request) => {
		const html = request.url.startsWith(PRINT_ORIGIN)
			? printDocuments.get(request.url.slice(PRINT_ORIGIN.length))
			: undefined
		if (html === undefined) return new Response('Not found', { status: 404 })
		return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
	})
	ses.webRequest.onBeforeRequest((details, callback) => {
		const allowed = details.url.startsWith(PRINT_ORIGIN) || details.url.startsWith('data:')
		callback({ cancel: !allowed })
	})
	ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
	ses.setPermissionCheckHandler(() => false)
	printSession = ses
	return ses
}

/**
 * Prints the pages into one PDF (design D3): a hidden window on the print session, which runs no
 * script of its document (its policy), cannot navigate or open a window, prints once its fonts are
 * loaded, and is destroyed whatever happens.
 */
export async function printPdf(pages: readonly PrintPage[]): Promise<Uint8Array> {
	const ses = printSessionOf()
	const id = `${randomBytes(16).toString('hex')}.html`
	printDocuments.set(id, printHtml(pages))
	const win = new BrowserWindow({
		show: false,
		webPreferences: {
			session: ses,
			sandbox: true,
			contextIsolation: true,
			nodeIntegration: false,
			spellcheck: false,
		},
	})
	try {
		const contents = win.webContents
		contents.setWindowOpenHandler(() => ({ action: 'deny' }))
		contents.on('will-navigate', (navigation) => navigation.preventDefault())
		await win.loadURL(`${PRINT_ORIGIN}${id}`)
		// A call of the main process, not a script of the document: the fonts of the `@font-face`
		// rules of the SVG are loaded before the print, so that every text has its own font.
		await contents.executeJavaScript('document.fonts.ready.then(() => true)')
		return new Uint8Array(await contents.printToPDF(PRINT_OPTIONS))
	} finally {
		printDocuments.delete(id)
		if (!win.isDestroyed()) win.destroy()
	}
}

function handle(
	channel: string,
	run: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown,
): void {
	ipcMain.handle(channel, (event, ...args: unknown[]) => {
		if (!isOwnPage(event.senderFrame)) refuse()
		return run(event, ...args)
	})
}

/** A counter of the temporary folders of the installs of the agent skill, unique in the process. */
let skillCopies = 0

export function registerIpc(shellState: Shell): void {
	const { windows, tokens } = shellState

	// Open: the native dialog, attached to the window that asked. The file is read here and only
	// its name, bytes and an opaque token go to the page: the path stays in the shell.
	handle(CHANNELS.openFile, async (event) => {
		const win = BrowserWindow.fromWebContents(event.sender)
		const options = { filters: FILTERS, properties: ['openFile' as const] }
		const answer = win
			? await dialog.showOpenDialog(win, options)
			: await dialog.showOpenDialog(options)
		const path = answer.filePaths[0]
		if (answer.canceled || !path) return null
		// A file that an open window already holds opens no second window (spec `desktop-shell`, "A
		// file is open in at most one window"): that window comes to the front, and the page that
		// asked gets nothing, exactly as a canceled dialog gives it (design D5).
		const holder = liveHolder(windows, path, event.sender)
		if (holder) {
			bringToFront(holder)
			return null
		}
		if ((await stat(path)).size > MAX_FILE_BYTES) throw new Error('The file is too large')
		const bytes = new Uint8Array(await readFile(path))
		return { name: basename(path), bytes, ref: tokens.issue(path) }
	})

	// Import image: the native dialog, attached to the window that asked, with several files and
	// the extensions of the three types. The files are read here: the page gets each one's name
	// and bytes (or the reason there are none) and never a path (spec `desktop-shell`). The call
	// takes no argument, and one that has some is refused before any dialog.
	handle(CHANNELS.openImages, async (event, ...args) => {
		if (args.length > 0) refuse()
		const win = BrowserWindow.fromWebContents(event.sender)
		const labels = LABELS[menuLanguage(windows.languageOf(event.sender))]
		const options = {
			title: labels.importImage,
			filters: [{ name: labels.images, extensions: IMAGE_EXTENSIONS }],
			properties: ['openFile' as const, 'multiSelections' as const],
		}
		const answer = win
			? await dialog.showOpenDialog(win, options)
			: await dialog.showOpenDialog(options)
		if (answer.canceled || answer.filePaths.length === 0) return null
		return readImages(answer.filePaths)
	})

	// Save writes in place when the window has a file and the mode says so; Save As, and a window
	// with no file yet, ask where. The window's file changes only after a successful write.
	handle(CHANNELS.saveFile, async (event, rawFile, rawMode) => {
		const file = parseFile(rawFile)
		const mode = parseMode(rawMode)
		if (!file || !mode) refuse()
		const current = windows.pathOf(event.sender)
		let target = mode === 'save' ? current : undefined
		if (!target) {
			const win = BrowserWindow.fromWebContents(event.sender)
			const options = {
				// Beside the current file when there is one, so the user need not look for the folder.
				defaultPath: current ? join(dirname(current), file.name) : file.name,
				filters: FILTERS,
			}
			const answer = win
				? await dialog.showSaveDialog(win, options)
				: await dialog.showSaveDialog(options)
			if (answer.canceled || !answer.filePath) return null
			target = withExtension(answer.filePath)
		}
		// Save As never takes over the file of another window (spec `document-file`, design D6): the
		// shell says so, attached to the window that asked, writes nothing, and answers the page's
		// "canceled", so the document stays modified and no page alert is raised.
		const held = liveHolder(windows, target, event.sender)
		if (held) {
			// The message speaks the language of the document of the window that asked (spec
			// `i18n`, design D10): the shell remembers that language for the window.
			const labels = LABELS[menuLanguage(windows.languageOf(event.sender))]
			const options = {
				type: 'warning' as const,
				message: labels.fileInUse,
				detail: basename(target),
				buttons: [labels.acknowledge],
				defaultId: 0,
				cancelId: 0,
				noLink: true,
			}
			const win = BrowserWindow.fromWebContents(event.sender)
			if (win) await dialog.showMessageBox(win, options)
			else await dialog.showMessageBox(options)
			return null
		}
		await writeAtomic(target, file.bytes)
		windows.setPath(event.sender, target)
		windows.setFileName(event.sender, basename(target))
		shellState.nameWindow(event.sender, basename(target), target)
		// The file was written: it goes to the top of the recent files. A canceled or failed write
		// returned before this line (spec `document-file`).
		shellState.recordRecent(target)
		return { name: basename(target) }
	})

	// Export: the page built the bytes of a picture of the drawing; the shell asks where to write
	// them, in the native dialog of the window that asked, and writes them as they are (spec
	// `desktop-shell`, "Export uses the native save dialog of the shell"). It is not a save: the
	// file, the path, the recent files and the title of the window are left as they are, and the
	// page gets the file name alone, never a path.
	handle(CHANNELS.saveExport, async (event, rawFile, rawFormat) => {
		const file = parseExport(rawFile, rawFormat)
		if (!file) refuse()
		const win = BrowserWindow.fromWebContents(event.sender)
		const labels = LABELS[menuLanguage(windows.languageOf(event.sender))]
		const current = windows.pathOf(event.sender)
		const options = {
			title: labels.export,
			// Beside the file of the window when there is one, as Save As does.
			defaultPath: current ? join(dirname(current), file.name) : file.name,
			filters: [
				{
					name: file.format === 'svg' ? labels.svgImage : labels.pngImage,
					extensions: [file.format],
				},
			],
		}
		const answer = win
			? await dialog.showSaveDialog(win, options)
			: await dialog.showSaveDialog(options)
		if (answer.canceled || !answer.filePath) return null
		const target = withExportExtension(answer.filePath, file.format)
		await writeAtomic(target, file.bytes)
		return { name: basename(target) }
	})

	// A PDF export (change `presentation-pdf`, design D3): the page built the SVG of every page and
	// its size; the shell asks where to write, in the native dialog of the window that asked, then
	// prints the pages in a hidden window and writes the bytes. A canceled dialog prints nothing. It
	// is not a save, and the page gets the file name alone.
	handle(CHANNELS.exportPdf, async (event, rawPages, rawName) => {
		const parsed = parsePdfExport(rawPages, rawName)
		if (!parsed) refuse()
		const win = BrowserWindow.fromWebContents(event.sender)
		const labels = LABELS[menuLanguage(windows.languageOf(event.sender))]
		const current = windows.pathOf(event.sender)
		const options = {
			title: labels.export,
			defaultPath: current ? join(dirname(current), parsed.name) : parsed.name,
			filters: [{ name: labels.pdfDocument, extensions: ['pdf'] }],
		}
		const answer = win
			? await dialog.showSaveDialog(win, options)
			: await dialog.showSaveDialog(options)
		if (answer.canceled || !answer.filePath) return null
		const target = withExportExtension(answer.filePath, 'pdf')
		const bytes = await printPdf(parsed.pages)
		await writeAtomic(target, bytes)
		return { name: basename(target) }
	})

	// The export of all pages (change `pages-export`, design D3): the folder chooser of the system,
	// attached to the window, then every file written into the chosen folder, in order, replacing a
	// file of the same name. A failed write stops there and is answered by its name. The page gets
	// names only; nothing becomes the file of the window or a recent file.
	handle(CHANNELS.saveExports, async (event, rawFiles, rawFormat) => {
		const set = parseExports(rawFiles, rawFormat)
		if (!set) refuse()
		const win = BrowserWindow.fromWebContents(event.sender)
		const labels = LABELS[menuLanguage(windows.languageOf(event.sender))]
		const current = windows.pathOf(event.sender)
		const options: Electron.OpenDialogOptions = {
			title: labels.exportAll,
			buttonLabel: labels.exportAllButton,
			properties: ['openDirectory', 'createDirectory'],
			// In the folder of the file of the window when there is one.
			...(current ? { defaultPath: dirname(current) } : {}),
		}
		const answer = win
			? await dialog.showOpenDialog(win, options)
			: await dialog.showOpenDialog(options)
		const folder = answer.filePaths[0]
		if (answer.canceled || folder === undefined) return null
		const written: string[] = []
		for (const file of set.files) {
			try {
				await writeAtomic(join(folder, file.name), file.bytes)
			} catch {
				return { written, failed: file.name }
			}
			written.push(file.name)
		}
		return { written, failed: null }
	})

	// The install of the agent skill (change `agent-skill`, design D6): exactly one destination,
	// from the page of the application.
	handle(CHANNELS.installSkill, async (event, ...args) => {
		const destination = parseSkillDestination(args)
		if (!destination) refuse()
		const paths = skillPaths({
			packaged: app.isPackaged,
			resourcesPath: process.resourcesPath,
			execPath: process.execPath,
			checkout: resolve(__dirname, '..', '..'),
			platform: process.platform,
			arch: process.arch,
			exists: existsSync,
		})
		const win = BrowserWindow.fromWebContents(event.sender)
		const labels = LABELS[menuLanguage(windows.languageOf(event.sender))]
		let parent: string
		if (destination === 'claudeCode') {
			parent = claudeSkillsFolder(homedir())
		} else {
			const options: Electron.OpenDialogOptions = {
				title: labels.skillChooser,
				buttonLabel: labels.skillChooserButton,
				properties: ['openDirectory', 'createDirectory'],
			}
			const answer = win
				? await dialog.showOpenDialog(win, options)
				: await dialog.showOpenDialog(options)
			const folder = answer.filePaths[0]
			if (answer.canceled || folder === undefined) return null
			parent = folder
		}
		const target = join(parent, 'timetounfix')
		const exists = await lstat(target).then(
			() => true,
			() => false,
		)
		if (exists) {
			// A native question attached to the window, Cancel by default (design D6 step 2).
			const CANCEL = 1
			const options: Electron.MessageBoxOptions = {
				type: 'question',
				message: labels.skillReplace,
				detail: labels.skillReplaceDetail.split('{path}').join(target),
				buttons: [labels.replace, labels.cancel],
				defaultId: CANCEL,
				cancelId: CANCEL,
				noLink: true,
			}
			const answer = win
				? await dialog.showMessageBox(win, options)
				: await dialog.showMessageBox(options)
			if (answer.response !== 0) return null
		}
		// Copied beside the target first, then swapped into place: the destination is never half
		// written, and an old skill is removed only once the new one is in its place.
		await mkdir(parent, { recursive: true })
		const n = ++skillCopies
		const temporary = join(parent, `.timetounfix-${process.pid}-${n}.tmp`)
		try {
			await cp(paths.source, temporary, { recursive: true })
			const skillFile = join(temporary, 'SKILL.md')
			await writeFile(skillFile, fillSkill(await readFile(skillFile, 'utf8'), paths))
			if (exists) {
				const old = join(parent, `.timetounfix-${process.pid}-${n}.old`)
				await rename(target, old)
				try {
					await rename(temporary, target)
				} catch (error) {
					await rename(old, target)
					throw error
				}
				await rm(old, { recursive: true, force: true })
			} else {
				await rename(temporary, target)
			}
		} catch (error) {
			// The destination stays as it was (design D6 step 5); the page shows the failure.
			await rm(temporary, { recursive: true, force: true }).catch(() => undefined)
			throw error
		}
		return { path: target }
	})

	// A new window for a document. The token, when it is one the shell issued, gives the file the
	// document came from; the window then saves in place into it.
	handle(CHANNELS.openInNewWindow, (_event, rawFile) => {
		const file = parseFile(rawFile)
		if (!file) refuse()
		const path = file.ref ? tokens.take(file.ref) : undefined
		// The page accepted the file: it goes to the top of the recent files. A refused file asks
		// for no window and so leaves no entry (spec `document-file`).
		if (path !== undefined) shellState.recordRecent(path)
		shellState.openWindow({ name: file.name, bytes: file.bytes }, path)
		return 'opened'
	})

	// A window on a new, blank document: no file, so its page runs the production start (the
	// starting board of `starter-board`). The shell never blocks a window, but the answer keeps
	// the type of `HostAdapter.newWindow` so the page needs no branch per host.
	handle(CHANNELS.newWindow, () => {
		shellState.openWindow()
		return 'opened'
	})

	// The window pulls its document once, when its page starts: nothing is sent to a page that may
	// not be listening yet, so there is no timer and no race.
	handle(CHANNELS.initialFile, (event) => windows.pull(event.sender))

	handle(CHANNELS.openExternal, async (_event, rawUrl) => {
		const url = externalAddress(parseUrl(rawUrl))
		if (url === null) return
		// The system's own handler answers the user; a failure is not the page's business.
		await shell.openExternal(url).catch(() => undefined)
	})

	// The title of the document (spec `document-properties`, design D6): the shell remembers it
	// for the window that asked and names that window again, with its file as the fallback. A
	// value that is neither null nor a text of at most 200 characters changes nothing.
	handle(CHANNELS.setDocumentTitle, (event, rawTitle) => {
		const title = parseTitle(rawTitle)
		if (title === undefined) return
		windows.setTitle(event.sender, title)
		shellState.nameWindow(
			event.sender,
			windows.fileNameOf(event.sender),
			windows.pathOf(event.sender),
		)
	})

	// The modified state of the document (spec `desktop-shell`, "A modified window shows it in its
	// title"): the shell remembers it for the window that asked and names that window again, with
	// the dot. A value that is not a boolean changes nothing.
	handle(CHANNELS.setDocumentModified, (event, rawModified) => {
		const modified = parseModified(rawModified)
		if (modified === undefined) return
		windows.setModified(event.sender, modified)
		// A close or a quit that pressed Save waits for this report (design D7).
		windows.settleModified(event.sender, modified)
		shellState.nameWindow(
			event.sender,
			windows.fileNameOf(event.sender),
			windows.pathOf(event.sender),
		)
	})

	// The language that the document of the window records (spec `desktop-shell`, "The menu
	// follows the language of the document of the focused window"): the shell remembers it for
	// the window that asked and rebuilds the menu, which follows the focused window's document.
	// A value that is neither null nor one of the two codes changes nothing.
	handle(CHANNELS.setDocumentLanguage, (event, rawLanguage) => {
		const language = parseLanguage(rawLanguage)
		if (language === undefined) return
		windows.setLanguage(event.sender, language)
		shellState.refreshMenu()
	})

	// The job of a render window (change `agent-render`, design D5): `null` for every other
	// window. The job holds no path.
	handle(CHANNELS.renderJob, (event) => shellState.renders.jobOf(event.sender))

	// The result of a render window: refused from any other window, and when it breaks the limits
	// of the export functions. The shell writes it at the output of the request.
	handle(CHANNELS.finishRender, (event, raw) => {
		if (!shellState.renders.isRender(event.sender)) refuse()
		const result = parseRenderResult(raw)
		if (!result) refuse()
		shellState.renders.finish(event.sender, result)
	})

	// The live mode of the agents (change `agent-mcp`, design D6): from the page of the
	// application only, with arguments of the expected kind.
	const agentOf = (): AgentLive => shellState.agent ?? refuse()
	handle(CHANNELS.agentLive, (_event, ...args) => {
		if (args.length !== 0) refuse()
		return agentOf().state()
	})
	handle(CHANNELS.setAgentLive, (_event, ...args) => {
		const on = parseAgentLiveSwitch(args)
		if (on === null) refuse()
		return agentOf().setEnabled(on)
	})
	handle(CHANNELS.regenerateAgentToken, (_event, ...args) => {
		if (args.length !== 0) refuse()
		return agentOf().regenerate()
	})
	handle(CHANNELS.disconnectAgents, (_event, ...args) => {
		if (args.length !== 0) refuse()
		return agentOf().disconnect()
	})
	// The shell writes the clipboard: the page has no clipboard permission (design D6).
	handle(CHANNELS.copyAgentText, (_event, ...args) => {
		const what = parseAgentCopy(args)
		if (what === null) refuse()
		const text = agentOf().text(what)
		if (text === null) refuse()
		clipboard.writeText(text)
	})

	// The clipboard of the system for the menus of the board (change `board-context-menu`, design
	// D5): read without asking the user, its text, its HTML and its picture; written as a text.
	handle(CHANNELS.readClipboard, async (_event, ...args) => {
		if (args.length !== 0) refuse()
		const read = {
			text: '',
			html: '',
			pictures: [] as { name: string; type: string; bytes: Uint8Array }[],
		}
		for (const item of await clipboard.read())
			for (const type of item.types) {
				const blob = await item.getType(type)
				if (!(blob instanceof Blob)) continue
				if (type === 'text/plain' && read.text === '') read.text = await blob.text()
				else if (type === 'text/html' && read.html === '') read.html = await blob.text()
				else if (type.toLowerCase().startsWith('image/'))
					read.pictures.push({ name: '', type, bytes: new Uint8Array(await blob.arrayBuffer()) })
			}
		return read
	})
	handle(CHANNELS.writeClipboardText, async (_event, ...args) => {
		const text = parseClipboardText(args)
		if (text === null) refuse()
		await clipboard.writeText(text)
		return true
	})

	// The answer of a page to a request of an agent (design D4): the relay keeps it only when it
	// sent that id to that window.
	handle(CHANNELS.agentReply, (event, ...args) => {
		const parsed = parseAgentReply(args)
		if (!parsed) refuse()
		shellState.agentReply?.(event.sender, parsed.id, parsed.reply)
	})

	// Full screen for a presentation (change `presentation-mode`, design D11): the window of the
	// page that asked, and only with a boolean.
	handle(CHANNELS.setFullScreen, (event, rawOn) =>
		applyFullScreen(BrowserWindow.fromWebContents(event.sender), rawOn),
	)
}
