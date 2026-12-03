import type { Delta, Document, Input, Shape } from '../../core-pkg/board'
import { Pending } from './pending'
import type { Op, OpsMessage, ServerMessage } from './protocol'

/**
 * The rhythm at which a participant sends its own operations (collab-spike, design D6): the
 * changes of one shape within an interval are sent once, in their last state. A constant of the
 * spike client, judged by decision 0102.
 */
export const SEND_INTERVAL_MS = 50

/** What the client needs of the gateway: the only path to the core (foundations, D1). */
export interface OnlineGateway {
	seed(doc: Document): void
	send(input: Input, record?: boolean): Delta
	onDelta(listener: (delta: Delta) => void): () => void
}

/**
 * The online board address the page was opened with (`?board=<ws url>`), or `null`: a page
 * without one stays local and opens no connection (spec `live-sync`).
 */
export function onlineAddress(
	search: string,
	_page: { protocol: string; host: string } = window.location,
): string | null {
	const address = new URLSearchParams(search).get('board')
	return address ? address : null
}

/**
 * The participant of one online board (collab-spike, design D6): joins the board, seeds the page
 * from the welcome, sends the shapes its own gestures change, and applies the operations of the
 * others with no history entry.
 */
export class OnlineClient {
	private readonly pending = new Pending()
	private readonly socket: WebSocket
	private participant: string | null = null
	/** True while the client applies a remote change: the deltas it gives are not sent back. */
	private applying = false
	private readonly stopDeltas: () => void
	private readonly timer: ReturnType<typeof setInterval>

	constructor(
		private readonly gateway: OnlineGateway,
		address: string,
	) {
		this.socket = new WebSocket(address)
		this.socket.addEventListener('message', (event) => this.receive(String(event.data)))
		this.stopDeltas = gateway.onDelta((delta) => this.local(delta))
		this.timer = setInterval(() => this.flush(), SEND_INTERVAL_MS)
	}

	/** The participant id the server gave, once welcomed. */
	id(): string | null {
		return this.participant
	}

	close(): void {
		clearInterval(this.timer)
		this.stopDeltas()
		this.socket.close()
	}

	private local(delta: Delta): void {
		if (this.applying || this.participant === null || delta.reset) return
		this.pending.local(delta.changed, delta.removed)
	}

	private flush(): void {
		if (this.participant === null || this.socket.readyState !== WebSocket.OPEN) return
		const ops = this.pending.flush()
		if (ops.length === 0) return
		const message: OpsMessage = { t: 'ops', ops }
		this.socket.send(JSON.stringify(message))
	}

	private receive(text: string): void {
		const message = JSON.parse(text) as ServerMessage
		if (message.t === 'welcome') {
			this.applying = true
			try {
				this.gateway.seed({ shapes: message.shapes })
				this.gateway.send({ type: 'setAuthorSeed', seed: message.seed, t: 0 }, false)
			} finally {
				this.applying = false
			}
			this.pending.seed(message.shapes)
			this.participant = message.participant
		} else if (message.t === 'ops' && this.participant !== null) {
			this.apply(this.pending.incoming(message.from, message.ops, this.participant))
		}
	}

	/** Applies remote operations, the last one of each shape, as one input with no history. */
	private apply(ops: readonly Op[]): void {
		if (ops.length === 0) return
		const last = new Map<string, Op>()
		for (const op of ops) last.set(op.op === 'put' ? op.shape.id : op.id, op)
		const put: Shape[] = []
		const remove: string[] = []
		for (const op of last.values()) {
			if (op.op === 'put') put.push(op.shape)
			else remove.push(op.id)
		}
		this.applying = true
		try {
			this.gateway.send({ type: 'remoteShapes', put, delete: remove, t: 0 }, false)
		} finally {
			this.applying = false
		}
	}
}
