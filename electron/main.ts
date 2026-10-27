import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow, protocol, screen, session, type WebContents } from 'electron'
import { CSP } from './csp'
import { registerIpc } from './handlers'
import { APP_ORIGIN, hookAllowed, startUrl } from './hook'
import { localeTag } from './labels'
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
	// The page's own <title> must not rename a window that is named for its file.
	win.on('page-title-updated', (event) => event.preventDefault())
	// A closed window releases its file, so that the file opens again in a new window (spec
	// `desktop-shell`, "A file is open in at most one window").
	const contents = win.webContents
	win.on('closed', () => windows.forget(contents))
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

app.on('window-all-closed', () => app.quit())
