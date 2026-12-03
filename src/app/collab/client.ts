import type { Delta, Document, Input, Patch } from '../../core-pkg/board'
import type { BoardLink, BoardTransport } from '../../host/online'
import { Pending } from './pending'
import type { PatchMessage, ServerMessage } from './protocol'

/** What the client needs of the gateway: the only path to the core (foundations, D1). */
export interface OnlineGateway {
	seed(doc: Document): void
	send(input: Input, record?: boolean): Delta
	onDelta(listener: (delta: Delta) => void): () => void
}

/**
 * The online board address the page was opened with, or `null`: a page without one stays local
 * and opens no connection (spec `live-sync`). `?board=` holds a WebSocket address or a bare board
 * name, resolved on the host of the page; the `role` and `pages` of the page's address are passed
 * along (change `sync-server`, design D6, D10).
 */
export function onlineAddress(
	search: string,
	page: { protocol: string; host: string } = window.location,
): string | null {
	const params = new URLSearchParams(search)
	const board = params.get('board')
	if (!board) return null
	const base = /^wss?:\/\//.test(board)
		? board
		: `${page.protocol === 'https:' ? 'wss' : 'ws'}://${page.host}/board/${encodeURIComponent(board)}`
	const passed = new URLSearchParams()
	for (const name of ['role', 'pages']) {
		const value = params.get(name)
		if (value !== null) passed.set(name, value)
	}
	const query = passed.toString()
	return query ? `${base}${base.includes('?') ? '&' : '?'}${query}` : base
}

/**
 * The participant of one online board (change `sync-server`, design D10): joins the board, seeds
 * the page from the welcome, sends the patch of each step its own user records, and applies the
 * patches of the others as remote patches, with no history entry. A second welcome (after a refused
 * patch) gives the board back: the page shows the server's state.
 */
export class OnlineClient {
	private readonly pending = new Pending()
	private readonly link: BoardLink
	private participant: string | null = null
	/** True while the client applies a remote change: the deltas it gives are not sent back. */
	private applying = false
	private readonly stopDeltas: () => void

	constructor(
		private readonly gateway: OnlineGateway,
		address: string,
		transport: BoardTransport,
	) {
		this.link = transport.open(address, {
			opened: () => {},
			message: (text) => this.receive(text),
			closed: () => {},
		})
		this.stopDeltas = gateway.onDelta((delta) => this.local(delta))
	}

	/** The participant id the server gave, once welcomed. */
	id(): string | null {
		return this.participant
	}

	close(): void {
		this.stopDeltas()
		this.link.close()
	}

	private local(delta: Delta): void {
		const patch = delta.patch
		if (this.applying || this.participant === null || !patch) return
		const message: PatchMessage = { t: 'patch', patch }
		if (this.link.send(JSON.stringify(message))) this.pending.sent(patch)
	}

	private receive(text: string): void {
		const message = JSON.parse(text) as ServerMessage
		if (message.t === 'welcome') {
			this.applying = true
			try {
				this.gateway.seed(message.document)
				this.gateway.send({ type: 'setAuthorSeed', seed: message.seed, t: 0 }, false)
				// The base version of the session is the server's (design D10).
				const base: Patch = { v: 1, base: message.seq, ops: [] }
				this.gateway.send({ type: 'remotePatch', patch: base, seq: message.seq, t: 0 }, false)
			} finally {
				this.applying = false
			}
			this.pending.clear()
			this.participant = message.participant
		} else if (message.t === 'patch' && this.participant !== null) {
			const patch = this.pending.incoming(message.from, this.participant, message.patch)
			if (patch === null) return
			this.applying = true
			try {
				this.gateway.send({ type: 'remotePatch', patch, seq: message.seq, t: 0 }, false)
			} finally {
				this.applying = false
			}
		}
	}
}
