import { isOpenedForFile, receiveFile, serveFile } from './handover'
import type {
	ClipboardPicture,
	ClipboardRead,
	ExportSetResult,
	HostAdapter,
	HostFile,
	HostImage,
	SavedFile,
} from './index'
import { webBoardTransport } from './online'
import { readImageFiles } from './read-images'

/** The name of the application: the title of a page whose document has no title. */
export const APP_TITLE = 'TimeToUnfix'

/** The `HostAdapter` of a plain web page: a file chooser, a download, `navigator.language`. */
export function webHost(): HostAdapter {
	// What the page title is composed from (spec `undo-redo`, design D11): the title the document
	// gave and the modified state the gateway reports. One `applyTitle` writes it, so the dot and
	// the title never overwrite each other.
	let title: string | null = null
	let modified = false
	const applyTitle = () => {
		const base = title ? `${title} - ${APP_TITLE}` : APP_TITLE
		document.title = modified ? `• ${base}` : base
	}
	return {
		openFile,
		openImages,
		saveFile,
		saveExport,
		saveExports,
		openInNewWindow,
		newWindow,
		initialFile,
		boardTransport: webBoardTransport,
		openExternal: (url) => {
			// `noopener` and `noreferrer`: the page that opens is not given to the one that opens.
			window.open(url, '_blank', 'noopener,noreferrer')
		},
		// A page without a title keeps the title of `index.html` (spec `document-properties`).
		setDocumentTitle: (next) => {
			title = next
			applyTitle()
		},
		setDocumentModified: (next) => {
			modified = next
			applyTitle()
		},
		// A browser has no application menu, and `BoardPage` already sets the `lang` attribute of
		// the page: there is nothing for this host to do (design D4).
		setDocumentLanguage: () => {},
		// A browser has no application menu: no command ever comes.
		onCommand: () => () => {},
		setFullScreen,
		onFullScreenLeft: (listener) => {
			const change = () => {
				if (document.fullscreenElement === null) listener()
			}
			document.addEventListener('fullscreenchange', change)
			return () => document.removeEventListener('fullscreenchange', change)
		},
		// A browser tab is never a render window (change `agent-render`).
		renderJob: async () => null,
		finishRender: async () => {},
		readClipboard,
		writeClipboardText,
		// Reading the clipboard asks the user (a prompt or a Paste button): never on opening a menu.
		peeksClipboard: false,
	}
}

/**
 * The Fullscreen API, best effort (change `presentation-mode`, design D11): the browser may refuse
 * (no user activation, a policy, a frame), and the refusal is swallowed, with no message.
 */
async function setFullScreen(on: boolean): Promise<boolean> {
	const was = document.fullscreenElement !== null
	try {
		if (on) await document.documentElement.requestFullscreen()
		else if (was) await document.exitFullscreen()
	} catch {
		// Refused: the presentation runs in the window.
	}
	return was
}

/**
 * A new browser tab on this page, marked `#open`, to which the document is handed by message once
 * the tab asks for it. A browser may refuse the tab (it opens windows only shortly after a click),
 * and then the answer is `blocked`.
 */
async function openInNewWindow(file: HostFile): Promise<'opened' | 'blocked'> {
	const address = `${location.origin}${location.pathname}${location.search}#open`
	const child = window.open(address, '_blank')
	if (!child) return 'blocked'
	serveFile(window, child, file, location.origin)
	return 'opened'
}

/**
 * A new browser tab on this page for a blank document. `starter=1` asks the test hook to run the
 * production start, which is what New promises and what a test can then observe through the UI;
 * without the hook the flag is inert (`starter-board`). There is no `#open` mark: the child pulls
 * no file. A browser may refuse the tab, and then the answer is `blocked`.
 */
async function newWindow(): Promise<'opened' | 'blocked'> {
	const { origin, pathname, search } = location
	const address = `${origin}${pathname}${search}${search ? '&' : '?'}starter=1`
	const child = window.open(address, '_blank')
	return child ? 'opened' : 'blocked'
}

/**
 * The document handed over by the window that opened this one, or nothing for a window that was
 * not opened for a file (or whose opener does not answer in time). The mark is removed from the
 * address, so that a reload starts blank. The answer is asked for once per page, whoever asks
 * (React runs an effect twice in development).
 */
let initial: Promise<HostFile | null> | undefined

function initialFile(): Promise<HostFile | null> {
	initial ??= (() => {
		if (!isOpenedForFile(location.hash, window.opener)) return Promise.resolve(null)
		history.replaceState(null, '', `${location.pathname}${location.search}`)
		return receiveFile(window, window.opener as Window, location.origin)
	})()
	return initial
}

function openFile(): Promise<HostFile | null> {
	return new Promise((resolve) => {
		const input = document.createElement('input')
		input.type = 'file'
		input.accept = '.ttufx'
		input.hidden = true
		// Attached while the chooser is open: a detached input may be collected before it answers.
		document.body.append(input)
		const done = (file: HostFile | null) => {
			input.remove()
			resolve(file)
		}
		input.addEventListener('change', async () => {
			const file = input.files?.[0]
			done(file ? { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) } : null)
		})
		input.addEventListener('cancel', () => done(null))
		input.click()
	})
}

/** What the chooser of Import image offers: JPEG, PNG and SVG, by media type and by extension. */
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/svg+xml,.jpg,.jpeg,.png,.svg'

/**
 * A file chooser for one or several images. A file over the limit is answered without being read;
 * a file that cannot be read is answered as unreadable and does not stop the others.
 */
function openImages(): Promise<HostImage[] | null> {
	return new Promise((resolve) => {
		const input = document.createElement('input')
		input.type = 'file'
		input.accept = IMAGE_ACCEPT
		input.multiple = true
		input.hidden = true
		// Attached while the chooser is open: a detached input may be collected before it answers.
		document.body.append(input)
		const done = (files: HostImage[] | null) => {
			input.remove()
			resolve(files)
		}
		input.addEventListener('change', async () => {
			const chosen = Array.from(input.files ?? [])
			done(chosen.length === 0 ? null : await readImageFiles(chosen))
		})
		input.addEventListener('cancel', () => done(null))
		input.click()
	})
}

/** Downloads bytes under a name: the one way the web writes a file. */
function download(file: Pick<HostFile, 'name' | 'bytes'>, type: string): SavedFile {
	const url = URL.createObjectURL(new Blob([file.bytes as BlobPart], { type }))
	const link = document.createElement('a')
	link.href = url
	link.download = file.name
	document.body.append(link)
	link.click()
	link.remove()
	setTimeout(() => URL.revokeObjectURL(url), 10_000)
	return { name: file.name }
}

/** The web cannot write in place: every save, whatever the mode, downloads a file. */
async function saveFile(file: Pick<HostFile, 'name' | 'bytes'>): Promise<SavedFile> {
	return download(file, 'application/zip')
}

/** The media type of each export format. */
const EXPORT_TYPES = { svg: 'image/svg+xml', png: 'image/png' } as const

/**
 * An export is a download under the suggested name, with the media type of its format. The page
 * cannot tell a canceled download from a finished one, so the answer is never `null`; a download
 * that cannot start rejects (spec `export`).
 */
async function saveExport(
	file: Pick<HostFile, 'name' | 'bytes'>,
	format: 'svg' | 'png',
): Promise<SavedFile> {
	return download(file, EXPORT_TYPES[format])
}

/** The pause between two downloads of a set, so that the browser neither drops nor merges them. */
const DOWNLOAD_PAUSE_MS = 100

/**
 * An export of all pages downloads the files one after the other, in the order given, with a
 * short pause between two (change `pages-export`, design D3). It never answers `null`; a download
 * that cannot start stops the set and is answered in `failed`.
 */
async function saveExports(
	files: Pick<HostFile, 'name' | 'bytes'>[],
	format: 'svg' | 'png',
): Promise<ExportSetResult> {
	const written: string[] = []
	for (const [index, file] of files.entries()) {
		if (index > 0) await new Promise((resolve) => setTimeout(resolve, DOWNLOAD_PAUSE_MS))
		try {
			download(file, EXPORT_TYPES[format])
		} catch {
			return { written, failed: file.name }
		}
		written.push(file.name)
	}
	return { written, failed: null }
}

/**
 * Reads the system clipboard with the asynchronous Clipboard API (change `board-context-menu`,
 * design D5): the plain text, the HTML and the pictures. Any refusal, or a browser with no API,
 * answers `'refused'`.
 */
async function readClipboard(): Promise<ClipboardRead | 'refused'> {
	try {
		const items = await navigator.clipboard.read()
		const read: ClipboardRead = { text: '', html: '', pictures: [] }
		for (const item of items)
			for (const type of item.types) {
				const blob = await item.getType(type)
				if (type === 'text/plain' && read.text === '') read.text = await blob.text()
				else if (type === 'text/html' && read.html === '') read.html = await blob.text()
				else if (type.toLowerCase().startsWith('image/')) {
					const picture: ClipboardPicture = {
						name: '',
						type,
						bytes: new Uint8Array(await blob.arrayBuffer()),
					}
					read.pictures.push(picture)
				}
			}
		return read
	} catch {
		return 'refused'
	}
}

/** Writes a plain text on the system clipboard; `false` on a refusal or with no API. */
async function writeClipboardText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text)
		return true
	} catch {
		return false
	}
}
