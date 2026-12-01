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
