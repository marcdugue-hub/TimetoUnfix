import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
	agentConfig,
	agentSocketPath,
	newToken,
	parseAgentRequest,
	readAgentAccess,
	tokenMatches,
	writeAgentAccess,
} from './agent'

const TOKEN = 'a'.repeat(64)

describe('The app refuses a request with a wrong token', () => {
	it('tokenMatches accepts the same token', () => {
		expect(tokenMatches(TOKEN, TOKEN)).toBe(true)
	})

	it('tokenMatches refuses a different token, one of another length, or none', () => {
		expect(tokenMatches('b'.repeat(64), TOKEN)).toBe(false)
		expect(tokenMatches('a'.repeat(63), TOKEN)).toBe(false)
		expect(tokenMatches(`${TOKEN}a`, TOKEN)).toBe(false)
		expect(tokenMatches('', TOKEN)).toBe(false)
		expect(tokenMatches(undefined, TOKEN)).toBe(false)
		expect(tokenMatches(42, TOKEN)).toBe(false)
		expect(tokenMatches(TOKEN, null)).toBe(false)
	})
})

describe('Turning the live mode on gives a token and a configuration', () => {
	it('newToken gives 64 lowercase hexadecimal characters, new each time', () => {
		const first = newToken()
		const second = newToken()
		expect(first).toMatch(/^[0-9a-f]{64}$/)
		expect(second).toMatch(/^[0-9a-f]{64}$/)
		expect(second).not.toBe(first)
	})

	it('agentConfig is the MCP configuration with the paths written literally', () => {
		const ttufx = 'C:\\Program Files\\TimeToUnfix\\resources\\bin\\ttufx.exe'
		const socket = '\\\\.\\pipe\\timetounfix-agent-0123456789abcdef'
		const text = agentConfig(ttufx, TOKEN, socket)
		expect(JSON.parse(text)).toEqual({
			mcpServers: {
				timetounfix: {
					command: ttufx,
					args: ['mcp'],
					env: { TTUFX_TOKEN: TOKEN, TTUFX_SOCKET: socket },
				},
			},
		})
		const spaced = agentConfig(
			'/Applications/Time To Unfix.app/bin/ttufx',
			TOKEN,
			'/a b/agent.sock',
		)
		const parsed = JSON.parse(spaced) as {
			mcpServers: { timetounfix: { command: string; env: Record<string, string> } }
		}
		expect(parsed.mcpServers.timetounfix.command).toBe('/Applications/Time To Unfix.app/bin/ttufx')
		expect(parsed.mcpServers.timetounfix.env.TTUFX_SOCKET).toBe('/a b/agent.sock')
	})
})

describe('The app listens for agents on a local socket only', () => {
	const hex = (text: string, n: number) =>
		createHash('sha256').update(text).digest('hex').slice(0, n)

	it('agentSocketPath is agent/agent.sock in the user data folder on macOS and Linux', () => {
		const userData = '/Users/me/Library/Application Support/TimeToUnfix'
		expect(agentSocketPath(userData, 'darwin', '/tmp')).toBe(
			posix.join(userData, 'agent', 'agent.sock'),
		)
		expect(agentSocketPath('/home/me/.config/TimeToUnfix', 'linux', '/tmp')).toBe(
			'/home/me/.config/TimeToUnfix/agent/agent.sock',
		)
	})

	it('agentSocketPath falls back to the temporary folder for a path over 100 bytes', () => {
		const userData = `/home/me/${'x'.repeat(100)}`
		expect(agentSocketPath(userData, 'linux', '/tmp')).toBe(
			`/tmp/ttufx-agent-${hex(userData, 12)}/agent.sock`,
		)
	})

	it('agentSocketPath is a named pipe derived from the user data folder on Windows', () => {
		const userData = 'C:\\Users\\me\\AppData\\Roaming\\TimeToUnfix'
		expect(agentSocketPath(userData, 'win32', 'C:\\Temp')).toBe(
			`\\\\.\\pipe\\timetounfix-agent-${hex(userData, 16)}`,
		)
		expect(agentSocketPath(`${userData}2`, 'win32', 'C:\\Temp')).not.toBe(
			agentSocketPath(userData, 'win32', 'C:\\Temp'),
		)
	})
})

describe('parseAgentRequest', () => {
	const base = { id: 1, token: TOKEN, client: 'test-agent' }

	it('reads each method with its exact keys', () => {
		expect(parseAgentRequest({ ...base, method: 'listWindows', params: {} })).toEqual({
			...base,
			method: 'listWindows',
			params: {},
		})
		const commands = [{ op: 'create', kind: 'base' }]
		expect(parseAgentRequest({ ...base, method: 'apply', params: { commands } })).toEqual({
			...base,
			method: 'apply',
			params: { commands },
		})
		expect(
			parseAgentRequest({ ...base, method: 'apply', params: { window: 'w2', commands } }),
		).toEqual({ ...base, method: 'apply', params: { window: 'w2', commands } })
		expect(parseAgentRequest({ ...base, method: 'describe', params: { window: 'w1' } })).toEqual({
			...base,
			method: 'describe',
			params: { window: 'w1' },
		})
		const render = { target: { type: 'frame', frameId: 'frame-0' }, scale: 2 }
		expect(parseAgentRequest({ ...base, method: 'render', params: render })).toEqual({
			...base,
			method: 'render',
			params: render,
		})
		const page = { target: { type: 'page', pageId: 'page-0' } }
		expect(parseAgentRequest({ ...base, method: 'render', params: page })?.params).toEqual(page)
	})

	it('refuses extra keys, wrong kinds, a token that is not a string and commands that are not an array', () => {
		const refused: unknown[] = [
			null,
			'listWindows',
			[],
			{ ...base, method: 'listWindows', params: {}, extra: 1 },
			{ ...base, method: 'listWindows', params: { window: 'w1' } },
			{ ...base, method: 'explode', params: {} },
			{ ...base, id: '1', method: 'listWindows', params: {} },
			{ ...base, id: -1, method: 'listWindows', params: {} },
			{ ...base, token: 42, method: 'listWindows', params: {} },
			{ ...base, client: 7, method: 'listWindows', params: {} },
			{ ...base, method: 'apply', params: { commands: 'create a base' } },
			{ ...base, method: 'apply', params: { commands: [], other: true } },
			{ ...base, method: 'apply', params: { window: 3, commands: [] } },
			{ ...base, method: 'describe', params: { window: 'w1', commands: [] } },
			{ ...base, method: 'render', params: { target: { type: 'page' } } },
			{ ...base, method: 'render', params: { target: { type: 'slide', id: 'x' } } },
			{ ...base, method: 'render', params: { target: { type: 'page', pageId: 'p' }, scale: 9 } },
		]
		for (const value of refused) expect(parseAgentRequest(value), JSON.stringify(value)).toBeNull()
	})
})

describe('The preference and the token are stored in the user data folder', () => {
	let dir = ''
	afterEach(async () => {
		if (dir !== '') await rm(dir, { recursive: true, force: true })
		dir = ''
	})

	it('reads a missing or invalid file as off, and a valid file as it is', async () => {
		dir = await mkdtemp(join(tmpdir(), 'ttufx-agent-'))
		const file = join(dir, 'agent-access.json')
		expect(await readAgentAccess(file)).toEqual({ enabled: false, token: null })
		await writeFile(file, 'not json')
		expect(await readAgentAccess(file)).toEqual({ enabled: false, token: null })
		await writeFile(file, JSON.stringify({ enabled: true, token: 'short' }))
		expect(await readAgentAccess(file)).toEqual({ enabled: false, token: null })
		await writeFile(file, JSON.stringify({ enabled: true, token: TOKEN }))
		expect(await readAgentAccess(file)).toEqual({ enabled: true, token: TOKEN })
	})

	it('writes the file for its owner only', async () => {
		dir = await mkdtemp(join(tmpdir(), 'ttufx-agent-'))
		const file = join(dir, 'agent-access.json')
		await writeAgentAccess(file, { enabled: true, token: TOKEN })
		expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ enabled: true, token: TOKEN })
		if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600)
		await writeAgentAccess(file, { enabled: false, token: null })
		expect(await readAgentAccess(file)).toEqual({ enabled: false, token: null })
	})
})
