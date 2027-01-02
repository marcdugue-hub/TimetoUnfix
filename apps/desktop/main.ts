import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { app, BrowserWindow, dialog, protocol, screen, session, type WebContents } from 'electron'
import type { AgentRequest } from './agent'
import { agentSocketPath } from './agent'
import { AgentLive } from './agent-live'
import { AgentRelay } from './agent-relay'
import type { AgentAnswer } from './agent-server'
import { AgentWindows } from './agent-windows'
import { fileFromArgs, PendingOpens } from './arguments'
import { CSP } from './csp'
import { registerIpc } from './handlers'
import { APP_ORIGIN, hookAllowed, startUrl } from './hook'
import { applyDockIcon, windowIcon } from './icon'
import { CHANNELS, MAX_FILE_BYTES } from './ipc'
import { keyFor } from './keys'
import { LABELS, type MenuLabels, menuLanguage } from './labels'
import { installMenu, type RecentMenu, refreshMenu } from './menu'
import { fileForPath, mimeOf } from './paths'
import { pushRecent, readRecent, withoutRecent, writeRecent } from './recent'
import { type HandedFile, Tokens, Windows } from './registry'
import { RenderJobs, renderArgument } from './render'
import { runRender } from './render-main'
import { skillPaths } from './skill'
import { APP_TITLE, bringToFront, cascade, relayFullScreenLeft, titleFor } from './window'

/** The build of the page (`npm run build`), next to the compiled shell: apps/desktop/dist/../../../temp/dist. */
const PAGE_ROOT = join(__dirname, '..', '..', '..', 'temp', 'dist')

const windows = new Windows()
const tokens = new Tokens()

// The product name, before anything reads the name of the application or its user data folder
// (spec `desktop-shell`, "The application is called TimeToUnfix", design D2). It must stay above
// the lock of the single instance, the registration of the scheme and the ready event.
app.setName(APP_TITLE)

/** True once the application is ready; a path handed before that waits in `pending`. */
let ready = false
/** The files the system handed before the application was ready, each once (design D6). */
const pending = new PendingOpens()

// The render mode (change `agent-render`, design D4): a launch with `--render=<request>` is an
// instance of its own, which takes no lock and none of the normal start below.
const renderRequest = renderArgument(process.argv)

// One instance of the application (spec `desktop-shell`, design D6): a second launch hands its
// files to the running one and ends without a window, so that one document never gets two copies.
const primaryInstance = renderRequest === undefined && app.requestSingleInstanceLock()

// Must run before the app is ready. `standard` and `secure` give the scheme an origin and let the
// page load the core; `supportFetchAPI` lets it `fetch` its own files. Not `bypassCSP`.
protocol.registerSchemesAsPrivileged([
	{
		scheme: 'app',
		privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
	},
])

function serveApp(): void {
	protocol.handle('app', async (request) => {
		const url = new URL(request.url)
		const file = url.host === 'ttufx' ? fileForPath(PAGE_ROOT, url.pathname) : null
		if (!file) return new Response('Not found', { status: 404 })
		try {
			const body = await readFile(file)
			return new Response(body, {
				headers: {
					'content-type': mimeOf(file),
					'content-security-policy': CSP,
					'x-content-type-options': 'nosniff',
				},
			})
		} catch {
			return new Response('Not found', { status: 404 })
		}
	})
}

/** The window can show nothing but the application, open nothing else, and ask for nothing. */
function lockDown(): void {
	app.on('web-contents-created', (_event, contents) => {
		contents.setWindowOpenHandler(() => ({ action: 'deny' }))
		const onlyApp = (event: { preventDefault(): void }, url: string) => {
			if (!url.startsWith(`${APP_ORIGIN}/`)) event.preventDefault()
		}
		contents.on('will-navigate', onlyApp)
		contents.on('will-redirect', onlyApp)
	})
}

function denyPermissions(): void {
	session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) =>
		callback(false),
	)
	session.defaultSession.setPermissionCheckHandler(() => false)
}

/**
 * The title of a window: the title of its document, else the name of its file, then the name of
 * the application, with the dot of a modified document (spec `desktop-shell`); on macOS the proxy
 * icon in the title bar follows the file, and the document-edited state of the window follows the
 * dot.
 */
function nameWindow(
	contents: WebContents,
	fileName: string | undefined,
	path: string | undefined,
): void {
	const win = BrowserWindow.fromWebContents(contents)
	if (!win || win.isDestroyed()) return
	const modified = windows.modifiedOf(contents)
	win.setTitle(titleFor(windows.titleOf(contents), fileName, modified))
	if (process.platform === 'darwin') {
		win.setDocumentEdited(modified)
		if (path) win.setRepresentedFilename(path)
	}
}

/**
 * The windows this process is closing on purpose: one that answered "Don't Save", or whose save was
 * written by the question, closes without being asked again (design D7).
 */
const closing = new WeakSet<object>()

/**
 * True once the quit was answered for every window: the close handler and `before-quit` let it go
 * without a second question (design D7).
 */
let quitting = false
/** True while the questions of a quit run, so that a second quit cannot start a second walk. */
let asking = false

/**
 * The words of the dialogs of a window (spec `i18n`, design D10): the language that the document
 * of the window records, and English when it records none. The shell never imports
 * `apps/editor/src/i18n/`.
 */
function dialogLabels(contents: WebContents): MenuLabels {
	return LABELS[menuLanguage(windows.languageOf(contents))]
}

/**
 * Asks whether to save the changes of a modified window before it closes (spec `desktop-shell`,
 * "Closing a modified window asks"), and answers whether the window may close. Save presses the
 * key of the Save command in that window and waits for the report that follows it (design D7).
 */
async function askAboutChanges(win: BrowserWindow): Promise<boolean> {
	const contents = win.webContents
	const labels = dialogLabels(contents)
	const answer = await dialog.showMessageBox(win, {
		type: 'question',
		message: labels.saveQuestion,
		detail: win.getTitle(),
		buttons: [labels.save, labels.dontSave, labels.cancel],
		defaultId: 0,
		cancelId: 2,
		noLink: true,
	})
	// Dismissing the dialog is the Cancel answer.
	if (answer.response === 1) return true
	if (answer.response !== 0) return false
	const reported = new Promise<boolean>((resolve) => windows.expectModified(contents, resolve))
	const { keyCode, modifiers } = keyFor('save', process.platform)
	contents.sendInputEvent({ type: 'keyDown', keyCode, modifiers })
	contents.sendInputEvent({ type: 'keyUp', keyCode, modifiers })
	// Written: the document is no longer modified. A canceled save, a refused target or a failed
	// write reports that it is still modified, and each already has its own message.
	return !(await reported)
}

/**
 * Quits once every modified window has been answered, in the order the windows were opened
 * (spec `desktop-shell`, "Quitting with modified windows asks for each"). A Cancel ends the walk:
 * the windows still open stay as they are and the application keeps running.
 */
async function quitAsking(): Promise<void> {
	if (asking) return
	asking = true
	try {
		for (const win of windows.inOpeningOrder(BrowserWindow.getAllWindows())) {
			if (win.isDestroyed() || !windows.modifiedOf(win.webContents)) continue
			if (!(await askAboutChanges(win))) return
			closing.add(win.webContents)
			win.close()
		}
		quitting = true
		app.quit()
	} finally {
		asking = false
	}
}

const WINDOW_SIZE = { width: 1280, height: 800 }

/** The requests of the agents relayed to the pages (change `agent-mcp`, design D4). */
const agentRelay = new AgentRelay<WebContents>(CHANNELS.agentRequest)

/**
 * A request of an agent for a window: the window it names, else the front document window; the
 * page answers it; the bytes of a render go back as base64.
 */
async function forwardToWindow(request: AgentRequest): Promise<AgentAnswer> {
	const { window: wanted, ...params } = request.params as { window?: string } & Record<
		string,
		unknown
	>
	const win = wanted === undefined ? agentWindows.front() : agentWindows.byId(wanted)
	if (!win) {
		const candidates = agentWindows.list().map(({ id, title }) => ({ id, title }))
		return wanted === undefined
			? {
					ok: false,
					error: { code: 'noWindow', message: 'TimeToUnfix has no document window open.' },
				}
			: {
					ok: false,
					error: {
						code: 'unknownWindow',
						message: `No window has the id ${wanted}: list_windows gives the open windows.`,
						candidates,
					},
				}
	}
	const answer = await agentRelay.send(win.webContents, { method: request.method, params })
	if (answer.ok && request.method === 'render') {
		const { bytes, width, height } = answer.result as {
			bytes: Uint8Array
			width: number
			height: number
		}
		return { ok: true, result: { data: Buffer.from(bytes).toString('base64'), width, height } }
	}
	return answer
}

/** The document windows as the live mode names them (change `agent-mcp`, design D4). */
const agentWindows = new AgentWindows<BrowserWindow>({
	alive: (win) => !win.isDestroyed(),
	title: (win) => win.getTitle(),
	modified: (win) => windows.modifiedOf(win.webContents) === true,
})

/** The `icon` option of a window, or nothing where a window has no icon (macOS). */
function iconOption(): { icon?: string } {
	const icon = windowIcon(process.platform, app.isPackaged, process.resourcesPath, __dirname)
	return icon ? { icon } : {}
}

/**
 * A window on the editor. `document` is the document it is opened for, which its page pulls once
 * (`initialFile`); `path` is the file it came from, into which Save writes. A window with neither
 * starts blank.
 */
function openWindow(document?: HandedFile, path?: string): BrowserWindow {
	// A new window cascades from the one that asked: the focused one, or the last one when the
	// application is not active (a command of the page from a window the window server did not
	// focus), so that it never lands exactly on top of that window.
	const reference = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows().at(-1)
	const from = reference?.getBounds()
	const work = screen.getDisplayMatching(from ?? screen.getPrimaryDisplay().bounds).workArea
	const win = new BrowserWindow({
		...WINDOW_SIZE,
		...cascade(from, WINDOW_SIZE, work),
		title: titleFor(undefined, document?.name),
		// The icon of the window on Linux and Windows; a macOS window has none (spec
		// `desktop-packaging`, "The icon is shown where the application shows one").
		...iconOption(),
		useContentSize: true,
		webPreferences: {
			preload: join(__dirname, 'preload.js'),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
			webSecurity: true,
		},
	})
	// The creation order of the windows, which the quit walks (design D7).
	windows.opened(win.webContents)
	// The id the live mode gives the window for its life (change `agent-mcp`, design D4).
	agentWindows.opened(win)
	// The page's own <title> must not rename a window that is named for its file.
	win.on('page-title-updated', (event) => event.preventDefault())
	// A window that leaves full screen tells its page, which ends a running presentation.
	relayFullScreenLeft(win)
	// A closed window releases its file, so that the file opens again in a new window (spec
	// `desktop-shell`, "A file is open in at most one window"). With no window left, the menu falls
	// back to English (design D7).
	const contents = win.webContents
	win.on('closed', () => {
		windows.forget(contents)
		refreshMenu()
	})
	// A modified document is never thrown away without a question (spec `desktop-shell`, "Closing a
	// modified window asks"). An unmodified one, and one this process is closing on purpose,
	// closes at once.
	win.on('close', (event) => {
		if (quitting || closing.has(contents) || !windows.modifiedOf(contents)) return
		event.preventDefault()
		void askAboutChanges(win).then((close) => {
			if (!close || win.isDestroyed()) return
			closing.add(contents)
			win.close()
		})
	})
	if (document) windows.prepare(win.webContents, document, path)
	if (document) nameWindow(win.webContents, document.name, path)
	void win.loadURL(startUrl(hookAllowed(process.env, app.isPackaged)))
	return win
}

// The recent files of the user (spec `document-file`, design D4): the shell's own list, in the
// user data folder, never in the document. `recentPath` is set at ready.
let recentPath = ''
let recentFiles: string[] = []
/** The writes of the list, one after the other, so that the file always ends on the latest list. */
let recentWrite: Promise<void> = Promise.resolve()

/**
 * Replaces the list, writes it and rebuilds the menu (design D5). A failed write costs one entry,
 * never an error to the user.
 */
function saveRecent(files: string[]): void {
	recentFiles = files
	if (recentPath !== '') recentWrite = recentWrite.then(() => writeRecent(recentPath, files))
	refreshMenu(undefined, { rebuild: true })
}

/** A file the shell opened or wrote goes to the top of the list (spec `document-file`). */
function recordRecent(path: string): void {
	saveRecent(pushRecent(recentFiles, path))
}

/** A file the shell cannot read leaves the list (spec `desktop-shell`, "The File menu opens..."). */
function forgetRecent(path: string): void {
	saveRecent(withoutRecent(recentFiles, path))
}

/** What the menu of the shell reads and does about the recent files (design D5). */
const recents: RecentMenu = {
	files: () => recentFiles,
	open: (path, from) => void openHandedPath(path, from?.webContents),
	clear: () => saveRecent([]),
}

/**
 * A message about a file the application was handed and cannot read (spec `desktop-shell`, "A
 * path that cannot be read opens no window"; `i18n`): one native message, in the language of the
 * window it is attached to — the window the entry of the menu was chosen from, else the focused
 * one —, and no window.
 */
function reportUnreadable(path: string, missing: boolean, from?: WebContents): void {
	const sources = [
		from ? BrowserWindow.fromWebContents(from) : null,
		BrowserWindow.getFocusedWindow(),
		BrowserWindow.getAllWindows().at(0) ?? null,
	]
	const win = sources.find((candidate): candidate is BrowserWindow => {
		return candidate !== null && !candidate.isDestroyed()
	})
	const labels = LABELS[menuLanguage(win && windows.languageOf(win.webContents))]
	const options = {
		type: 'warning' as const,
		message: missing ? labels.fileMissing : labels.fileUnreadable,
		detail: basename(path),
		buttons: [labels.acknowledge],
		defaultId: 0,
		cancelId: 0,
		noLink: true,
	}
	if (win) void dialog.showMessageBox(win, options)
	else void dialog.showMessageBox(options)
}

/**
 * Opens a path the shell is handed by the system or by an entry of the recent files (spec
 * `desktop-shell`, "A file handed to the application opens in a window"; design D1). The rules are
 * the rules of Open: a window that already holds the file comes to the front, the only blank
 * untouched window takes the document instead of a second window, and every other file opens its
 * own window. The file is read here: a path that cannot be read opens nothing and is reported.
 */
async function openHandedPath(path: string, from?: WebContents): Promise<void> {
	const target = resolve(path)
	const holder = windows.windowForPath(target)
	const open = holder ? BrowserWindow.fromWebContents(holder as WebContents) : undefined
	if (open && !open.isDestroyed()) {
		bringToFront(open)
		return
	}
	let file: HandedFile
	try {
		const info = await stat(target)
		if (!info.isFile()) throw Object.assign(new Error('not a file'), { code: 'EISDIR' })
		if (info.size > MAX_FILE_BYTES) throw Object.assign(new Error('too large'), { code: 'EFBIG' })
		file = { name: basename(target), bytes: new Uint8Array(await readFile(target)) }
	} catch (error) {
		const missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
		reportUnreadable(target, missing, from)
		forgetRecent(target)
		return
	}
	recordRecent(target)
	const openFiles = BrowserWindow.getAllWindows().filter((win) => !win.isDestroyed())
	const reusable = openFiles.length === 1 ? openFiles[0] : undefined
	if (reusable && windows.isBlank(reusable.webContents)) {
		// The only window was opened for no document and nobody changed it: the document goes to
		// that same window, whose page pulls it as any window opened for a file does (design D3).
		windows.prepare(reusable.webContents, file, target)
		nameWindow(reusable.webContents, file.name, target)
		reusable.webContents.reload()
		bringToFront(reusable)
		return
	}
	openWindow(file, target)
}

/**
 * A path the system hands the application (spec `desktop-shell`, "The application receives the
 * files of the system"): it waits for the application to be ready, then opens by the rule above.
 */
function receivePath(path: string): void {
	if (!ready) {
		pending.add(path)
		return
	}
	void openHandedPath(path)
}

if (renderRequest !== undefined) {
	runRender(renderRequest, { windows, tokens, serve: serveApp, lockDown, denyPermissions })
} else if (!primaryInstance) {
	app.quit()
} else {
	lockDown()
	// macOS hands the file of a double click through this event, also before the application is
	// ready: the path waits, and is opened once (design D6).
	app.on('open-file', (event, path) => {
		event.preventDefault()
		receivePath(path)
	})
	// A second launch: the files of its own command line, handed to this instance.
	app.on('second-instance', (_event, argv) => {
		const path = fileFromArgs(argv, __filename)
		if (path !== undefined) void openHandedPath(path)
	})
	// A path in the command line (the tests, and Windows and Linux users): read at start, on every
	// platform, because that is how the application is started with a file there.
	const fromArgs = fileFromArgs(process.argv, __filename)
	if (fromArgs !== undefined) pending.add(fromArgs)

	app.whenReady().then(async () => {
		denyPermissions()
		// The Dock icon of the development launch; a package takes the icon of its bundle.
		applyDockIcon(app.dock, process.platform, app.isPackaged, __dirname)
		recentPath = join(app.getPath('userData'), 'recent-files.json')
		recentFiles = await readRecent(recentPath)
		installMenu(windows, recents, () => {
			openWindow()
		})
		// The menu follows the window the user is looking at (spec `desktop-shell`): the focus moving
		// between two windows of two documents rebuilds it; a language change does too, from its
		// handler (see `handlers.ts`). The event names the window it is about, which is the window the
		// menu is for — no second query can disagree with it.
		app.on('browser-window-focus', (_event, win) => {
			agentWindows.focused(win)
			refreshMenu(win)
		})
		// A click on the Dock icon with no window opens a blank one (macOS, design D7).
		app.on('activate', () => {
			if (BrowserWindow.getAllWindows().length === 0) openWindow()
		})
		// The live mode of the agents (change `agent-mcp`): its preference in the user data folder,
		// its state pushed to every window.
		const userData = app.getPath('userData')
		const agent = new AgentLive({
			accessPath: join(userData, 'agent-access.json'),
			socketPath: agentSocketPath(userData, process.platform, tmpdir()),
			ttufx: skillPaths({
				packaged: app.isPackaged,
				resourcesPath: process.resourcesPath,
				execPath: process.execPath,
				checkout: resolve(__dirname, '..', '..', '..'),
				platform: process.platform,
				arch: process.arch,
				exists: existsSync,
			}).ttufx,
			broadcast: (state) => {
				for (const win of BrowserWindow.getAllWindows()) {
					if (!win.isDestroyed()) win.webContents.send(CHANNELS.agentLiveChanged, state)
				}
			},
			platform: process.platform,
			listWindows: () => ({ ok: true, result: { windows: agentWindows.list() } }),
			forward: (request) => forwardToWindow(request),
		})
		app.on('will-quit', () => {
			void agent.close()
		})
		await agent.load()
		registerIpc({
			windows,
			tokens,
			renders: new RenderJobs<WebContents>(),
			openWindow,
			nameWindow,
			refreshMenu,
			recordRecent,
			agent,
			agentReply: (sender, id, reply) => agentRelay.reply(sender, id, reply),
		})
		serveApp()
		ready = true
		const handed = pending.drain()
		for (const path of handed) await openHandedPath(path)
		// A launch with no file opens one window, as before this change.
		if (handed.length === 0) openWindow()
	})

	// Quitting asks for each modified window first (spec `desktop-shell`, "Quitting with modified
	// windows asks for each"): a quit nobody answered yet is held, and runs again once it is.
	app.on('before-quit', (event) => {
		if (quitting) return
		const modified = BrowserWindow.getAllWindows().some(
			(win) => !win.isDestroyed() && windows.modifiedOf(win.webContents),
		)
		if (!modified) return
		event.preventDefault()
		void quitAsking()
	})

	// On Windows and Linux the application ends with its last window (spec `desktop-shell`, "The
	// application outlives its windows on macOS"): on macOS it stays alive, with its menu bar.
	app.on('window-all-closed', () => {
		if (process.platform !== 'darwin') app.quit()
	})
}
