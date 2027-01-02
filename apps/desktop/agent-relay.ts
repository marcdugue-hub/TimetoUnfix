import type { AgentAnswer } from './agent-server'

/**
 * The relay of the requests of the agents to the page of a window (change `agent-mcp`, design
 * D4): an id of its own per request, the answer taken only from the window it was sent to and
 * with that id (any other is dropped), one request at a time per window, `windowClosed` when the
 * window goes, `appTimeout` when the page does not answer. Generic over the window's contents, so
 * that it holds no Electron.
 */

/** What the relay needs of a window's contents. */
export interface RelayTarget {
	isDestroyed(): boolean
	send(channel: string, message: unknown): void
	once(event: 'destroyed', listener: () => void): unknown
	removeListener(event: 'destroyed', listener: () => void): unknown
}

interface Pending<T> {
	target: T
	finish: (answer: AgentAnswer) => void
}

/** How long a page may take to answer. */
export const RELAY_TIMEOUT_MS = 55_000

export class AgentRelay<T extends RelayTarget> {
	private nextId = 1
	private readonly pending = new Map<number, Pending<T>>()
	private readonly queues = new Map<T, Promise<unknown>>()

	constructor(private readonly channel: string) {}

	/** The requests waiting for an answer (for the tests of the shell). */
	get waiting(): number {
		return this.pending.size
	}

	/** Sends a request to a window after the ones before it, and waits for its answer. */
	send(target: T, request: unknown): Promise<AgentAnswer> {
		const before = this.queues.get(target) ?? Promise.resolve()
		const run = before.then(() => this.exchange(target, request))
		const settled = run.catch(() => undefined)
		this.queues.set(target, settled)
		void settled.then(() => {
			if (this.queues.get(target) === settled) this.queues.delete(target)
		})
		return run
	}

	private exchange(target: T, request: unknown): Promise<AgentAnswer> {
		if (target.isDestroyed()) {
			return Promise.resolve({
				ok: false,
				error: { code: 'windowClosed', message: 'The window was closed.' },
			})
		}
		const id = this.nextId++
		return new Promise<AgentAnswer>((resolve) => {
			const closed = () =>
				finish({ ok: false, error: { code: 'windowClosed', message: 'The window was closed.' } })
			const timer = setTimeout(
				() =>
					finish({
						ok: false,
						error: { code: 'appTimeout', message: 'The window did not answer in time.' },
					}),
				RELAY_TIMEOUT_MS,
			)
			const finish = (answer: AgentAnswer) => {
				if (!this.pending.delete(id)) return
				clearTimeout(timer)
				if (!target.isDestroyed()) target.removeListener('destroyed', closed)
				resolve(answer)
			}
			this.pending.set(id, { target, finish })
			target.once('destroyed', closed)
			target.send(this.channel, { id, request })
		})
	}

	/** The answer of a page: taken only from the window the request went to, else dropped. */
	reply(sender: unknown, id: number, answer: AgentAnswer): boolean {
		const pending = this.pending.get(id)
		if (!pending || pending.target !== sender) return false
		pending.finish(answer)
		return true
	}
}
