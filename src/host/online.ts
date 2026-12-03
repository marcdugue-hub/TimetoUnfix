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

/** Opens links to an online board. */
export interface BoardTransport {
	open(address: string, events: BoardLinkEvents): BoardLink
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
}
