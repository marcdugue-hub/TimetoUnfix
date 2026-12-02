import {
	type AgentAccess,
	type AgentRequest,
	agentConfig,
	newToken,
	readAgentAccess,
	writeAgentAccess,
} from './agent'
import { type AgentAnswer, AgentServer } from './agent-server'

/** The state of the live mode the page shows (change `agent-mcp`, design D6). */
export interface AgentLiveState {
	enabled: boolean
	token: string | null
	config: string | null
	sessions: string[]
}

/** Where the live mode keeps its preference, what it shows, and whom it tells about a change. */
export interface AgentLiveOptions {
	/** `agent-access.json` in the user data folder. */
	accessPath: string
	/** The socket or pipe the configuration names. */
	socketPath: string
	/** The absolute path of the `ttufx` of this app. */
	ttufx: string
	/** Pushes the state to every window. */
	broadcast(state: AgentLiveState): void
	/** The system, for the kind of socket. */
	platform: NodeJS.Platform
	/** The answer of `listWindows`. */
	listWindows(): AgentAnswer
	/** The answer of a request for a window. */
	forward(request: AgentRequest): Promise<AgentAnswer>
}

/**
 * The live mode in the main process (design D4 and D5): the preference and the token, stored in
 * the user data folder, and the state every window shows.
 */
export class AgentLive {
	private access: AgentAccess = { enabled: false, token: null }
	/** The writes of the preference, one after the other. */
	private writing: Promise<void> = Promise.resolve()

	private readonly server: AgentServer

	constructor(private readonly options: AgentLiveOptions) {
		this.server = new AgentServer(options.socketPath, options.platform, {
			token: () => (this.access.enabled ? this.access.token : null),
			listWindows: () => options.listWindows(),
			forward: (request) => options.forward(request),
			sessionsChanged: () => this.changed(),
		})
	}

	/** Reads the preference a previous session stored, and listens when it is on. */
	async load(): Promise<void> {
		this.access = await readAgentAccess(this.options.accessPath)
		if (this.access.enabled) await this.listen()
	}

	/** Starts the server; a failure to listen leaves the preference as it is, without agents. */
	private async listen(): Promise<void> {
		try {
			await this.server.start()
		} catch {
			// Nothing listens: a live tool answers appUnreachable.
		}
	}

	get enabled(): boolean {
		return this.access.enabled
	}

	get token(): string | null {
		return this.access.token
	}

	/** The client names of the open sessions. */
	protected sessions(): string[] {
		return this.server.sessions()
	}

	state(): AgentLiveState {
		const { enabled, token } = this.access
		return {
			enabled,
			token,
			config:
				enabled && token !== null
					? agentConfig(this.options.ttufx, token, this.options.socketPath)
					: null,
			sessions: this.sessions(),
		}
	}

	/** Tells every window. */
	protected changed(): void {
		this.options.broadcast(this.state())
	}

	private async store(access: AgentAccess): Promise<void> {
		this.access = access
		const write = this.writing.then(() => writeAgentAccess(this.options.accessPath, access))
		this.writing = write.catch(() => undefined)
		await write
	}

	/** Turns the live mode on (a new token) or off (the token forgotten). */
	async setEnabled(on: boolean): Promise<AgentLiveState> {
		if (on !== this.access.enabled) {
			await this.store(on ? { enabled: true, token: newToken() } : { enabled: false, token: null })
			if (on) await this.listen()
			else await this.server.stop()
			this.changed()
		}
		return this.state()
	}

	/** A new token while the live mode is on. */
	async regenerate(): Promise<AgentLiveState> {
		if (this.access.enabled) {
			await this.store({ enabled: true, token: newToken() })
			this.server.closeSessions('tokenChanged')
			this.changed()
		}
		return this.state()
	}

	/** Closes every session. */
	async disconnect(): Promise<AgentLiveState> {
		this.server.closeSessions('disconnected')
		return this.state()
	}

	/** Closes the server at quit. */
	async close(): Promise<void> {
		await this.server.stop()
	}

	/** The text a Copy button puts on the clipboard, or null while the live mode is off. */
	text(what: 'token' | 'config'): string | null {
		const state = this.state()
		return what === 'token' ? state.token : state.config
	}
}
