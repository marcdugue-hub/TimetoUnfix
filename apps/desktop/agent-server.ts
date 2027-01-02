import { chmod, mkdir, rm } from 'node:fs/promises'
import { createServer, type Server, type Socket } from 'node:net'
import { dirname } from 'node:path'
import { type AgentRequest, parseAgentRequest, tokenMatches } from './agent'

/**
 * The server of the live mode in the main process (change `agent-mcp`, design D3 and D4): a
 * local socket (a named pipe on Windows), one JSON object per line both ways, the token checked
 * in every request, the sessions of the connections that passed it, and the events written before
 * the app closes a session. It holds no Electron: the windows are reached through `AgentRoutes`.
 */

/** The longest line a connection may send (design D3). */
export const LINE_LIMIT = 64 * 1024 * 1024

/** An error of the live mode, as `ttufx mcp` relays it to the agent. */
export interface AgentError {
	code: string
	message: string
	candidates?: unknown[]
}

/** What a request answers. */
export type AgentAnswer = { ok: true; result: unknown } | { ok: false; error: AgentError }

/** Why the app closes a session (design D3). */
export type CloseReason = 'disconnected' | 'tokenChanged' | 'liveModeOff'

/** How the server reaches the windows of the app. */
export interface AgentRoutes {
	/** The token of the app, or null while the live mode is off. */
	token(): string | null
	/** The answer of `listWindows`. */
	listWindows(): AgentAnswer
	/** The answer of a request for a window (`apply`, `describe`, `render`). */
	forward(request: AgentRequest): Promise<AgentAnswer>
	/** The open sessions changed. */
	sessionsChanged(): void
}

export const WRONG_TOKEN =
	'The token is not the one of TimeToUnfix. Copy the configuration again from the Agent skill dialog (Live mode).'

interface Session {
	client: string
	order: number
}

export class AgentServer {
	private server: Server | undefined
	private readonly connections = new Set<Socket>()
	private readonly sessionsOf = new Map<Socket, Session>()
	/** The connections the app closed: nothing they still send is read. */
	private readonly closed = new WeakSet<Socket>()
	private nextOrder = 0

	constructor(
		private readonly address: string,
		private readonly platform: NodeJS.Platform,
		private readonly routes: AgentRoutes,
	) {}

	get listening(): boolean {
		return this.server !== undefined
	}

	/** The client names of the open sessions, the last opened last. */
	sessions(): string[] {
		return [...this.sessionsOf.values()].sort((a, b) => a.order - b.order).map((s) => s.client)
	}

	/** Starts listening: the folder for the owner only, a stale socket replaced, the socket 600. */
	async start(): Promise<void> {
		if (this.server) return
		const posix = this.platform !== 'win32'
		if (posix) {
			const folder = dirname(this.address)
			await mkdir(folder, { recursive: true, mode: 0o700 })
			await chmod(folder, 0o700)
			// The single-instance lock guarantees that no other live app owns this socket.
			await rm(this.address, { force: true })
		}
		const server = createServer((socket) => this.accept(socket))
		await new Promise<void>((resolve, reject) => {
			server.once('error', reject)
			server.listen(this.address, () => {
				server.off('error', reject)
				resolve()
			})
		})
		if (posix) await chmod(this.address, 0o600)
		this.server = server
	}

	/** Closes every connection, the server and the socket; the sessions get `liveModeOff`. */
	async stop(): Promise<void> {
		const server = this.server
		if (!server) return
		this.server = undefined
		this.closeSessions('liveModeOff')
		for (const socket of this.connections) socket.destroy()
		this.connections.clear()
		await new Promise<void>((resolve) => server.close(() => resolve()))
		if (this.platform !== 'win32') await rm(this.address, { force: true })
	}

	/** Writes the event `closed` to every session, then closes it. */
	closeSessions(reason: CloseReason): void {
		const closing = [...this.sessionsOf.keys()]
		if (closing.length === 0) return
		for (const socket of closing) {
			this.sessionsOf.delete(socket)
			this.closed.add(socket)
			socket.end(`${JSON.stringify({ event: 'closed', reason })}\n`, () => socket.destroy())
		}
		this.routes.sessionsChanged()
	}

	private accept(socket: Socket): void {
		this.connections.add(socket)
		let buffer = ''
		// One request at a time per connection, in order.
		let queue: Promise<void> = Promise.resolve()
		socket.setEncoding('utf8')
		socket.on('data', (chunk: string) => {
			if (this.closed.has(socket)) return
			buffer += chunk
			let end = buffer.indexOf('\n')
			while (end >= 0) {
				const line = buffer.slice(0, end)
				buffer = buffer.slice(end + 1)
				if (line.trim() !== '') queue = queue.then(() => this.handle(socket, line))
				end = buffer.indexOf('\n')
			}
			if (buffer.length > LINE_LIMIT) {
				this.write(socket, null, {
					ok: false,
					error: { code: 'tooLarge', message: 'A request is over 64 MiB.' },
				})
				socket.end()
			}
		})
		const gone = () => {
			this.connections.delete(socket)
			if (this.sessionsOf.delete(socket)) this.routes.sessionsChanged()
		}
		socket.on('close', gone)
		socket.on('error', () => socket.destroy())
	}

	private write(socket: Socket, id: unknown, answer: AgentAnswer): void {
		if (socket.destroyed || !socket.writable) return
		socket.write(`${JSON.stringify({ id, ...answer })}\n`)
	}

	private async handle(socket: Socket, line: string): Promise<void> {
		if (this.closed.has(socket)) return
		let value: unknown
		try {
			value = JSON.parse(line)
		} catch {
			value = undefined
		}
		const request = parseAgentRequest(value)
		if (!request) {
			const id = (value as { id?: unknown } | undefined)?.id
			this.write(socket, typeof id === 'number' ? id : null, {
				ok: false,
				error: { code: 'invalidRequest', message: 'The request is not one of the live mode.' },
			})
			return
		}
		if (!tokenMatches(request.token, this.routes.token())) {
			this.write(socket, request.id, {
				ok: false,
				error: { code: 'wrongToken', message: WRONG_TOKEN },
			})
			return
		}
		if (!this.sessionsOf.has(socket)) {
			this.sessionsOf.set(socket, { client: request.client, order: this.nextOrder++ })
			this.routes.sessionsChanged()
		}
		const answer =
			request.method === 'listWindows'
				? this.routes.listWindows()
				: await this.routes.forward(request).catch(
						(error: unknown): AgentAnswer => ({
							ok: false,
							error: { code: 'failed', message: String(error) },
						}),
					)
		this.write(socket, request.id, answer)
	}
}
