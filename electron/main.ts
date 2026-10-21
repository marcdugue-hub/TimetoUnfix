import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow, protocol, session } from 'electron'
import { CSP } from './csp'
import { APP_ORIGIN, hookAllowed, startUrl } from './hook'
import { installMenu } from './menu'
import { fileForPath, mimeOf } from './paths'

/** The build of the page (`npm run build`), next to the compiled shell: electron/dist/../../dist. */
const PAGE_ROOT = join(__dirname, '..', '..', 'dist')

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

function openWindow(): BrowserWindow {
	const win = new BrowserWindow({
		width: 1280,
		height: 800,
		useContentSize: true,
		webPreferences: {
			preload: join(__dirname, 'preload.js'),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
			webSecurity: true,
		},
	})
	void win.loadURL(startUrl(hookAllowed(process.env, app.isPackaged)))
	return win
}

lockDown()

app.whenReady().then(() => {
	denyPermissions()
	installMenu()
	serveApp()
	openWindow()
})

app.on('window-all-closed', () => app.quit())
