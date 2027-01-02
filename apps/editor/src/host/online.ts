/**
 * The link of an online board (change `online-client`, design D2): text frames to and from the
 * server. The page holds a `BoardTransport` from its host and never opens a socket itself.
 */
export interface BoardLinkEvents {
	opened(): void
	message(text: string): void
	closed(): void
}

/** One connection: `send` answers false when the link is not open. */
export interface BoardLink {
	send(text: string): boolean
	close(): void
}

/**
 * The answer of the server to an upload (change `online-images`, design D9): the id it stored the
 * image under, or the code of its refusal; `unreachable` when no answer came.
 */
export type UploadAnswer = { ok: true; id: string } | { ok: false; code: string }

/** Opens links to an online board, and moves the bytes of its images. */
export interface BoardTransport {
	open(address: string, events: BoardLinkEvents): BoardLink
	/** Uploads the bytes of an image with the upload key of the welcome. */
	upload(address: string, key: string, bytes: Uint8Array): Promise<UploadAnswer>
	/** The bytes of a picture, or `null` when they cannot be read. */
	download(address: string): Promise<Uint8Array | null>
}

/** The transport of a web page: a `WebSocket`. */
export const webBoardTransport: BoardTransport = {
	open(address, events) {
		const socket = new WebSocket(address)
		let ended = false
		// `error` and `close` both end the link, reported once.
		const end = () => {
			if (ended) return
			ended = true
			events.closed()
		}
		socket.addEventListener('open', () => events.opened())
		socket.addEventListener('message', (event) => events.message(String(event.data)))
		socket.addEventListener('error', end)
		socket.addEventListener('close', end)
		return {
			send(text) {
				if (socket.readyState !== WebSocket.OPEN) return false
				socket.send(text)
				return true
			},
			close() {
				socket.close()
			},
		}
	},
	async upload(address, key, bytes) {
		try {
			const answer = await fetch(address, {
				method: 'POST',
				headers: { authorization: `Bearer ${key}`, 'content-type': 'application/octet-stream' },
				body: bytes as BodyInit,
			})
			const body = (await answer.json().catch(() => ({}))) as { id?: unknown; code?: unknown }
			if (answer.ok && typeof body.id === 'string') return { ok: true, id: body.id }
			return { ok: false, code: typeof body.code === 'string' ? body.code : 'unreachable' }
		} catch {
			return { ok: false, code: 'unreachable' }
		}
	},
	async download(address) {
		try {
			const answer = await fetch(address)
			return answer.ok ? new Uint8Array(await answer.arrayBuffer()) : null
		} catch {
			return null
		}
	},
}
