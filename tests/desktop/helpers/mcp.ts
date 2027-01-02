// An MCP agent of the desktop suite (change `agent-mcp`, design D10): it spawns the debug
// `ttufx mcp` (TTUFX of `tests/e2e/helpers/cli.ts`, not the path the configuration shows), sends
// `initialize` with a client name, then calls tools, one JSON-RPC line each way. Every agent a
// test starts is tracked, and `stopAgents` (called in `afterEach`) kills those still running.
import { type ChildProcess, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { TTUFX } from '../../e2e/helpers/cli'

/** One content of a tool answer. */
export interface Content {
	type: string
	text?: string
	data?: string
	mimeType?: string
}

/** The answer of a tool: its contents, whether it is an error, and its first text as JSON. */
export interface ToolAnswer {
	isError: boolean
	content: Content[]
	/** The first text content parsed as JSON, or null when there is none or it is not JSON. */
	json: Record<string, unknown> | null
}

export interface AgentOptions {
	/** The working folder of `ttufx mcp`. */
	cwd: string
	/** TTUFX_TOKEN; absent when undefined. */
	token?: string
	/** TTUFX_SOCKET; absent when undefined. */
	socket?: string
	/** The client name of the handshake. */
	client?: string
}

const running = new Set<Agent>()

/** How long an answer may take. */
const TIMEOUT = 60_000

export class Agent {
	private readonly child: ChildProcess
	private readonly waiting = new Map<number, (answer: Record<string, unknown>) => void>()
	private nextId = 0
	private exited: Promise<number | null>
	stderr = ''

	private constructor(opts: AgentOptions) {
		const env: NodeJS.ProcessEnv = { ...process.env }
		delete env.TTUFX_TOKEN
		delete env.TTUFX_SOCKET
		if (opts.token !== undefined) env.TTUFX_TOKEN = opts.token
		if (opts.socket !== undefined) env.TTUFX_SOCKET = opts.socket
		this.child = spawn(TTUFX, ['mcp'], { cwd: opts.cwd, env, stdio: ['pipe', 'pipe', 'pipe'] })
		this.child.stderr?.on('data', (chunk: Buffer) => {
			this.stderr += chunk.toString('utf8')
		})
		this.exited = new Promise((ended) => {
			this.child.on('exit', (code) => {
				running.delete(this)
				ended(code)
			})
		})
		const lines = createInterface({ input: this.child.stdout as NodeJS.ReadableStream })
		lines.on('line', (line) => {
			const answer = JSON.parse(line) as Record<string, unknown>
			const id = answer.id as number
			const resolve = this.waiting.get(id)
			if (resolve !== undefined) {
				this.waiting.delete(id)
				resolve(answer)
			}
		})
		running.add(this)
	}

	/** Starts `ttufx mcp` and initializes it with the client name ("test-agent" by default). */
	static async start(opts: AgentOptions): Promise<Agent> {
		const agent = new Agent(opts)
		await agent.request('initialize', {
			protocolVersion: '2025-06-18',
			capabilities: {},
			clientInfo: { name: opts.client ?? 'test-agent', version: '1.0.0' },
		})
		agent.child.stdin?.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
		return agent
	}

	/** Sends a request and waits for its answer. */
	request(method: string, params: unknown): Promise<Record<string, unknown>> {
		this.nextId += 1
		const id = this.nextId
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => {
				this.waiting.delete(id)
				reject(new Error(`no answer to ${method} within ${TIMEOUT} ms; stderr: ${this.stderr}`))
			}, TIMEOUT)
			this.waiting.set(id, (answer) => {
				clearTimeout(timer)
				resolve(answer)
			})
			this.child.stdin?.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
		})
	}

	/** Calls a tool. */
	async call(name: string, args: Record<string, unknown> = {}): Promise<ToolAnswer> {
		const answer = await this.request('tools/call', { name, arguments: args })
		const result = answer.result as { isError?: boolean; content: Content[] } | undefined
		if (result === undefined) throw new Error(`no result for ${name}: ${JSON.stringify(answer)}`)
		const text = result.content.find((c) => c.type === 'text')?.text
		let json: Record<string, unknown> | null = null
		if (text !== undefined) {
			try {
				json = JSON.parse(text) as Record<string, unknown>
			} catch {
				json = null
			}
		}
		return { isError: result.isError === true, content: result.content, json }
	}

	/** Closes the standard input and waits for the end of the process. */
	async closeInput(): Promise<number | null> {
		this.child.stdin?.end()
		return this.exited
	}

	/** Kills the process if it still runs. */
	kill(): void {
		if (this.child.exitCode === null && this.child.signalCode === null) this.child.kill()
	}
}

/** Kills every agent still running (afterEach). */
export function stopAgents(): void {
	for (const agent of running) agent.kill()
	running.clear()
}

/** The error code of a tool answer, from its JSON text. */
export function errorCode(answer: ToolAnswer): unknown {
	const error = answer.json?.error as { code?: unknown } | undefined
	return error?.code
}

/** The error message of a tool answer, from its JSON text. */
export function errorMessage(answer: ToolAnswer): string {
	const error = answer.json?.error as { message?: unknown } | undefined
	return String(error?.message ?? '')
}
