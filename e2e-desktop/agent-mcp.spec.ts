// The MCP server of `ttufx mcp` in the desktop app (change `agent-mcp`): the render file tool,
// the live mode in the Agent skill dialog, the socket, the token, the live tools, the undo of an
// agent's commands, the badge and the disconnection.
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { buildCli } from '../e2e/helpers/cli'
import { Agent, stopAgents } from './helpers/mcp'
import { cliDocument, ROOT } from './helpers/render'
import { test as desktop } from './helpers/session'

/** A temporary folder of a test (its canonical path), and a function that removes it. */
async function folder(name: string): Promise<{ dir: string; remove: () => Promise<void> }> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), `ttufx-mcp-${name}-`)))
	return { dir, remove: () => rm(dir, { recursive: true, force: true }) }
}

test.beforeAll(() => buildCli())
test.afterEach(() => stopAgents())

test.describe('The file tools behave as the subcommands of the same name', () => {
	test('The render tool writes its output', async () => {
		test.setTimeout(120_000)
		const { dir, remove } = await folder('render-tool')
		try {
			cliDocument(dir, [{ op: 'create', kind: 'postIt', text: 'Drawn by the agent' }])
			const agent = await Agent.start({ cwd: dir })
			const answer = await agent.call('render', {
				file: 'plan.ttufx',
				page: 1,
				format: 'svg',
				out: 'page.svg',
				app: ROOT,
			})
			expect(answer.isError, JSON.stringify(answer)).toBe(false)
			expect(JSON.stringify(answer.json)).toContain('page.svg')
			const svg = await readFile(join(dir, 'page.svg'), 'utf8')
			expect(svg).toContain('<svg')
			expect(svg).toContain('Drawn by the agent')
		} finally {
			await remove()
		}
	})
})

test.describe('The host adapter carries the live mode', () => {
	desktop('A malformed live mode call is refused', async ({ start }) => {
		const s = await start()
		await s.app.evaluate(({ clipboard }) => clipboard.writeText('before'))
		const answers = await s.page.evaluate(async () => {
			const api = window.ttufx as unknown as Record<string, unknown>
			const set = api.setAgentLive as ((...args: unknown[]) => Promise<unknown>) | undefined
			const copy = api.copyAgentText as ((...args: unknown[]) => Promise<unknown>) | undefined
			if (typeof set !== 'function' || typeof copy !== 'function') return ['no live mode']
			const out: string[] = []
			const calls: [(...args: unknown[]) => Promise<unknown>, unknown[]][] = [
				[set, ['yes']],
				[set, [1]],
				[set, []],
				[set, [true, true]],
				[copy, ['secret']],
				[copy, []],
			]
			for (const [fn, args] of calls) {
				try {
					await fn(...args)
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(answers).toEqual([
			'rejected',
			'rejected',
			'rejected',
			'rejected',
			'rejected',
			'rejected',
		])
		const state = await s.page.evaluate(() =>
			(window.ttufx as unknown as { agentLive: () => Promise<{ enabled: boolean }> }).agentLive(),
		)
		expect(state.enabled).toBe(false)
		expect(await s.app.evaluate(({ clipboard }) => clipboard.readText())).toBe('before')
	})

	desktop('The sender of a live mode call is checked', async ({ start }) => {
		const s = await start()
		const answers = await s.app.evaluate(async ({ ipcMain }) => {
			const handlers = (
				ipcMain as unknown as {
					_invokeHandlers: Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>
				}
			)._invokeHandlers
			const handler = handlers.get('ttufx:agent-live-set')
			if (!handler) return ['no handler']
			const frames = [
				{ parent: null, url: 'https://evil.example/' },
				{ parent: {}, url: 'app://ttufx/index.html' },
				null,
			]
			const out: string[] = []
			for (const senderFrame of frames) {
				try {
					await handler({ senderFrame, sender: {} }, true)
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(answers).toEqual(['rejected', 'rejected', 'rejected'])
		const state = await s.page.evaluate(() =>
			(window.ttufx as unknown as { agentLive: () => Promise<{ enabled: boolean }> }).agentLive(),
		)
		expect(state.enabled).toBe(false)
	})
})
