import { mkdtempSync, rmSync } from 'node:fs'
import { mkdir, readFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { app, BrowserWindow, Menu, session, type WebContents } from 'electron'
import { writeAtomic } from './files'
import { printPdf, registerIpc } from './handlers'
import { startUrl } from './hook'
import { MAX_FILE_BYTES, type RenderResult } from './ipc'
import type { Tokens, Windows } from './registry'
import {
	parseRenderRequest,
	type RenderCause,
	RenderJobs,
	type RenderRequest,
	renderActivation,
	renderAllows,
	renderStatus,
	renderWindowOptions,
	slideNames,
} from './render'

/** What the render mode shares with the normal start of the shell. */
export interface RenderShell {
	windows: Windows
	tokens: Tokens
	/** Serves the page from `app://`, with its policy, as the normal start does. */
	serve(): void
	/** Locks the navigation of every page, as the normal start does. */
	lockDown(): void
	/** Denies every permission of the default session. */
	denyPermissions(): void
}

/** The time limit of a render, from ready (design D4). */
const TIME_LIMIT_MS = 120_000

/** The status of a failure the page reports. */
const FAILURES: Record<Extract<RenderResult, { ok: false }>['code'], RenderCause> = {
	invalidFile: 'invalidFile',
	unknownTarget: 'unknownTarget',
	tooLarge: 'tooLarge',
	nothingToExport: 'nothingToExport',
	failed: 'failed',
}

/**
 * The render mode of the app (change `agent-render`, design D4): a short-lived instance of its
 * own, started by `ttufx render` with `--render=<request>`. It takes no lock, uses a temporary
 * profile it removes at exit, shows no window, no Dock icon and no menu, loads only its document,
 * cancels every other request, writes only the output of the request, and exits with the status
 * of design D7. A request that is not valid ends the run with 64 before any window.
 */
export function runRender(raw: string, shell: RenderShell): void {
	const request = parseRenderRequest(raw)
	if (!request) {
		app.exit(renderStatus('malformed'))
		return
	}
	// A profile of its own, so that the profile, the lock and the recent files of a running app
	// are never touched.
	const profile = mkdtempSync(join(tmpdir(), 'ttufx-render-'))
	app.setPath('userData', profile)
	app.setPath('sessionData', profile)
	const policy = renderActivation(process.platform)
	if (policy && app.setActivationPolicy) app.setActivationPolicy(policy)
	let ended = false
	let win: BrowserWindow | undefined
	const end = (cause: RenderCause): void => {
		if (ended) return
		ended = true
		if (win && !win.isDestroyed()) win.destroy()
		try {
			rmSync(profile, { recursive: true, force: true })
		} catch {
			// Best effort: on Windows Chromium may still hold a file of the profile.
		}
		app.exit(renderStatus(cause))
	}
	shell.lockDown()
	app.whenReady().then(
		async () => {
			Menu.setApplicationMenu(null)
			shell.denyPermissions()
			session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
				callback({ cancel: !renderAllows(details.url) })
			})
			const renders = new RenderJobs<WebContents>()
			const none = () => undefined
			registerIpc({
				windows: shell.windows,
				tokens: shell.tokens,
				renders,
				openWindow: none,
				nameWindow: none,
				refreshMenu: none,
				recordRecent: none,
			})
			shell.serve()
			setTimeout(() => end('failed'), TIME_LIMIT_MS).unref()
			let bytes: Uint8Array
			try {
				const info = await stat(request.file)
				if (!info.isFile() || info.size > MAX_FILE_BYTES) throw new Error('not a document')
				bytes = new Uint8Array(await readFile(request.file))
			} catch {
				end('invalidFile')
				return
			}
			win = new BrowserWindow(renderWindowOptions(join(__dirname, 'preload.js')))
			const contents = win.webContents
			// The document goes to the page without a path: the window holds no file.
			shell.windows.prepare(contents, { name: basename(request.file), bytes }, undefined)
			renders.add(contents, request.job, (result) => {
				void write(request, result).then(end, () => end('unwritable'))
			})
			await win.loadURL(startUrl(false))
		},
		() => end('failed'),
	)
}

/** Writes what the page built at the output of the request, and answers the cause of the end. */
async function write(request: RenderRequest, result: RenderResult): Promise<RenderCause> {
	if (!result.ok) return FAILURES[result.code]
	// A PDF is printed as the PDF export prints it.
	if ('pdf' in result) {
		await writeAtomic(request.out, await printPdf(result.pdf))
		return 'written'
	}
	if (request.job.target.type !== 'presentation') {
		const [file] = result.files
		if (!file || result.files.length !== 1) return 'failed'
		await writeAtomic(request.out, file.bytes)
		return 'written'
	}
	// The slides go into the folder of the output, created when it is missing (its parent exists).
	await mkdir(request.out).catch((error: NodeJS.ErrnoException) => {
		if (error.code !== 'EEXIST') throw error
	})
	const names = slideNames(result.files.length, request.job.format)
	for (const [index, file] of result.files.entries()) {
		await writeAtomic(join(request.out, names[index] ?? ''), file.bytes)
	}
	return 'written'
}
