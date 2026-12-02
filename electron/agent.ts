import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { posix } from 'node:path'

/**
 * The live mode of the agents in the shell (change `agent-mcp`, design D3 and D5): the token, the
 * configuration, the address of the socket, the check of a request and the store of the
 * preference. Pure functions and file calls, tested without Electron.
 */

/** The preference and the token, as the user data folder keeps them. */
export interface AgentAccess {
	enabled: boolean
	token: string | null
}

/** A request of `ttufx mcp`, once checked. */
export interface AgentRequest {
	id: number
	token: string
	client: string
	method: 'listWindows' | 'apply' | 'describe' | 'render'
	params: Record<string, unknown>
}

const HEX_TOKEN = /^[0-9a-f]{64}$/

/**
 * True when `given` is the token `expected`: both hashed with SHA-256 and compared in constant
 * time, so that neither the content nor the length leaks; anything else is a mismatch.
 */
export function tokenMatches(given: unknown, expected: string | null): boolean {
	if (typeof given !== 'string' || expected === null) return false
	const a = createHash('sha256').update(given, 'utf8').digest()
	const b = createHash('sha256').update(expected, 'utf8').digest()
	return timingSafeEqual(a, b)
}

/** A new token: 32 random bytes as 64 lowercase hexadecimal characters. */
export function newToken(): string {
	return randomBytes(32).toString('hex')
}

/** The MCP configuration the dialog shows (design D5), the shape of Claude Code's `.mcp.json`. */
export function agentConfig(ttufx: string, token: string, socket: string): string {
	return JSON.stringify(
		{
			mcpServers: {
				timetounfix: {
					command: ttufx,
					args: ['mcp'],
					env: { TTUFX_TOKEN: token, TTUFX_SOCKET: socket },
				},
			},
		},
		null,
		2,
	)
}

/** The longest socket path kept in the user data folder (`sun_path` is 104 bytes on macOS). */
const SOCKET_PATH_LIMIT = 100

/**
 * The address the app listens on (design D3): `agent/agent.sock` in the user data folder on macOS
 * and Linux, or a folder of the temporary folder named after the user data folder when that path
 * is too long; a named pipe named after the user data folder on Windows.
 */
export function agentSocketPath(userData: string, platform: NodeJS.Platform, tmp: string): string {
	const digest = createHash('sha256').update(userData, 'utf8').digest('hex')
	if (platform === 'win32') return `\\\\.\\pipe\\timetounfix-agent-${digest.slice(0, 16)}`
	const inside = posix.join(userData, 'agent', 'agent.sock')
	if (Buffer.byteLength(inside, 'utf8') <= SOCKET_PATH_LIMIT) return inside
	return posix.join(tmp, `ttufx-agent-${digest.slice(0, 12)}`, 'agent.sock')
}

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

/** True when `value` is an object whose keys are among `allowed` and include `required`. */
function hasKeys(value: Record<string, unknown>, allowed: string[], required: string[]): boolean {
	const keys = Object.keys(value)
	return keys.every((k) => allowed.includes(k)) && required.every((k) => keys.includes(k))
}

/** The window member, when there is one, is a string. */
const windowOk = (params: Record<string, unknown>) =>
	params.window === undefined || typeof params.window === 'string'

/** The params of each method, checked with exact keys. */
function paramsOk(method: string, params: Record<string, unknown>): boolean {
	switch (method) {
		case 'listWindows':
			return hasKeys(params, [], [])
		case 'describe':
			return hasKeys(params, ['window'], []) && windowOk(params)
		case 'apply':
			return (
				hasKeys(params, ['window', 'commands'], ['commands']) &&
				windowOk(params) &&
				Array.isArray(params.commands)
			)
		case 'render': {
			if (!hasKeys(params, ['window', 'target', 'scale'], ['target']) || !windowOk(params)) {
				return false
			}
			const { target, scale } = params
			if (
				scale !== undefined &&
				!(typeof scale === 'number' && Number.isInteger(scale) && scale >= 1 && scale <= 4)
			) {
				return false
			}
			if (!isObject(target)) return false
			if (target.type === 'page') {
				return (
					hasKeys(target, ['type', 'pageId'], ['type', 'pageId']) &&
					typeof target.pageId === 'string'
				)
			}
			if (target.type === 'frame') {
				return (
					hasKeys(target, ['type', 'frameId'], ['type', 'frameId']) &&
					typeof target.frameId === 'string'
				)
			}
			return false
		}
		default:
			return false
	}
}

/** A request of `ttufx mcp` with its exact keys and kinds (design D4), or null. */
export function parseAgentRequest(value: unknown): AgentRequest | null {
	if (!isObject(value)) return null
	const keys = ['id', 'token', 'client', 'method', 'params']
	if (!hasKeys(value, keys, keys)) return null
	const { id, token, client, method, params } = value
	if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 0) return null
	if (typeof token !== 'string' || typeof client !== 'string' || typeof method !== 'string') {
		return null
	}
	if (!isObject(params) || !paramsOk(method, params)) return null
	return { id, token, client, method: method as AgentRequest['method'], params }
}

const OFF: AgentAccess = { enabled: false, token: null }

/** The preference and the token the user data folder keeps; anything unreadable is off. */
export async function readAgentAccess(path: string): Promise<AgentAccess> {
	try {
		const value: unknown = JSON.parse(await readFile(path, 'utf8'))
		if (!isObject(value)) return { ...OFF }
		const { enabled, token } = value
		if (enabled === true && typeof token === 'string' && HEX_TOKEN.test(token)) {
			return { enabled: true, token }
		}
		return { ...OFF }
	} catch {
		return { ...OFF }
	}
}

/** Writes the preference and the token for the owner only, through a temporary file. */
export async function writeAgentAccess(path: string, access: AgentAccess): Promise<void> {
	const temp = `${path}.${process.pid}.tmp`
	try {
		await writeFile(temp, `${JSON.stringify(access)}\n`, { encoding: 'utf8', mode: 0o600 })
		await rename(temp, path)
	} catch (error) {
		await rm(temp, { force: true })
		throw error
	}
}
