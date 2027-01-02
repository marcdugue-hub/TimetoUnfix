import type { HostFile } from './index'

/**
 * The hand-over of a document to the window opened for it (document-file, design D6): the new
 * window asks with a `ready` message and the window that opened it answers with the file. Nothing
 * is stored and no token travels. Everything here is pure: the windows are given, so that it is
 * tested without a browser.
 */

export const READY = 'ttufx:ready'
export const FILE = 'ttufx:file'
/** How long a new window waits for its document before it starts blank (milliseconds). */
export const WAIT_MS = 5000
/** How long the opener keeps listening for the window it opened (milliseconds). */
const SERVE_MS = 30_000

/** What a window sends and listens to. */
export interface Peer {
	postMessage(data: unknown, targetOrigin: string, transfer?: Transferable[]): void
}
export interface Listener {
	addEventListener(type: 'message', listener: (e: MessageEvent) => void): void
	removeEventListener(type: 'message', listener: (e: MessageEvent) => void): void
}

export function readyMessage(): { type: typeof READY } {
	return { type: READY }
}

export function fileMessage(file: HostFile): {
	type: typeof FILE
	name: string
	bytes: Uint8Array
} {
	return { type: FILE, name: file.name, bytes: file.bytes }
}

export function isReady(data: unknown): boolean {
	return typeof data === 'object' && data !== null && (data as { type?: unknown }).type === READY
}

/** The file a message carries, or nothing when the message is not a well-formed file message. */
export function fileOf(data: unknown): HostFile | null {
	if (typeof data !== 'object' || data === null) return null
	const m = data as { type?: unknown; name?: unknown; bytes?: unknown }
	if (m.type !== FILE || typeof m.name !== 'string' || !(m.bytes instanceof Uint8Array)) return null
	return { name: m.name, bytes: m.bytes }
}

/** A message is trusted when it comes from the expected window of the same origin. */
export function isTrusted(
	event: { origin: string; source: unknown },
	expected: { origin: string; source: unknown },
): boolean {
	return (
		event.origin === expected.origin && event.source !== null && event.source === expected.source
	)
}

/** A window was opened for a file when its address says so and it has an opener. */
export function isOpenedForFile(hash: string, opener: unknown): boolean {
	return hash === '#open' && opener !== null && opener !== undefined
}

/**
 * The new window's side: asks the opener for the file and waits for it. Resolves with nothing
 * when no trusted answer comes within `timeoutMs`, so that the window starts blank.
 */
export function receiveFile(
	me: Listener,
	opener: Peer,
	origin: string,
	timeoutMs = WAIT_MS,
): Promise<HostFile | null> {
	return new Promise((resolve) => {
		const done = (file: HostFile | null) => {
			clearTimeout(timer)
			me.removeEventListener('message', on)
			resolve(file)
		}
		const on = (e: MessageEvent) => {
			if (!isTrusted(e, { origin, source: opener })) return
			const file = fileOf(e.data)
			if (file) done(file)
		}
		const timer = setTimeout(() => done(null), timeoutMs)
		me.addEventListener('message', on)
		opener.postMessage(readyMessage(), origin)
	})
}

/**
 * The opener's side: answers the window it opened, once, when it asks. The bytes are copied
 * before they are transferred, so that the opener keeps the file (it may hand it over again).
 */
export function serveFile(
	me: Listener,
	child: Peer,
	file: HostFile,
	origin: string,
	timeoutMs = SERVE_MS,
): void {
	const stop = () => {
		clearTimeout(timer)
		me.removeEventListener('message', on)
	}
	const on = (e: MessageEvent) => {
		if (!isTrusted(e, { origin, source: child }) || !isReady(e.data)) return
		stop()
		const bytes = file.bytes.slice()
		child.postMessage(fileMessage({ name: file.name, bytes }), origin, [bytes.buffer])
	}
	const timer = setTimeout(stop, timeoutMs)
	me.addEventListener('message', on)
}
