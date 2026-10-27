import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow, dialog, protocol, screen, session, type WebContents } from 'electron'
import { CSP } from './csp'
import { registerIpc } from './handlers'
import { APP_ORIGIN, hookAllowed, startUrl } from './hook'
import { keyFor } from './keys'
import { LABELS, localeTag, type MenuLabels, menuLanguage } from './labels'
import { installMenu, refreshMenu } from './menu'
import { fileForPath, mimeOf } from './paths'
import { type HandedFile, Tokens, Windows } from './registry'
import { cascade, titleFor } from './window'

/** The build of the page (`npm run build`), next to the compiled shell: electron/dist/../../dist. */
const PAGE_ROOT = join(__dirname, '..', '..', 'dist')

const windows = new Windows()
const tokens = new Tokens()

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
 * of the window records, and the locale of the host when it records none. The shell never imports
 * `src/i18n/`.
 */
function dialogLabels(contents: WebContents): MenuLabels {
	return LABELS[menuLanguage(app.getLocale(), windows.languageOf(contents))]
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
		useContentSize: true,
		webPreferences: {
			preload: join(__dirname, 'preload.js'),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
			webSecurity: true,
			// The host's locale for the page (`locale()` in the preload); validated here, read there.
			additionalArguments: [`--ttufx-locale=${localeTag(app.getLocale())}`],
		},
	})
	// The creation order of the windows, which the quit walks (design D7).
	windows.opened(win.webContents)
	// The page's own <title> must not rename a window that is named for its file.
	win.on('page-title-updated', (event) => event.preventDefault())
	// A closed window releases its file, so that the file opens again in a new window (spec
	// `desktop-shell`, "A file is open in at most one window").
	const contents = win.webContents
	win.on('closed', () => windows.forget(contents))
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

lockDown()

app.whenReady().then(() => {
	denyPermissions()
	installMenu(windows)
	// The menu follows the window the user is looking at (spec `desktop-shell`): the focus moving
	// between two windows of two documents rebuilds it; a language change does too, from its
	// handler (see `handlers.ts`). The event names the window it is about, which is the window the
	// menu is for — no second query can disagree with it.
	app.on('browser-window-focus', (_event, win) => refreshMenu(win))
	registerIpc({ windows, tokens, openWindow, nameWindow, refreshMenu })
	serveApp()
	openWindow()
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

app.on('window-all-closed', () => app.quit())
