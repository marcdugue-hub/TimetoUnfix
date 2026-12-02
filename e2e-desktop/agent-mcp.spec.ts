// The MCP server of `ttufx mcp` in the desktop app (change `agent-mcp`): the render file tool,
// the live mode in the Agent skill dialog, the socket, the token, the live tools, the undo of an
// agent's commands, the badge and the disconnection.
import { existsSync } from 'node:fs'
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { unzipSync } from 'fflate'
import { createShape, readDocument, readHistory, redo, undo } from '../e2e/helpers'
import { buildCli } from '../e2e/helpers/cli'
import { windowOpenedBy } from './helpers/app'
import { Agent, errorCode, errorMessage, stopAgents } from './helpers/mcp'
import { chooseMenuLanguage, focusWindow } from './helpers/menu'
import { cliDocument, ROOT } from './helpers/render'
import { test as desktop, openThrough, press, type Session, writeDoc } from './helpers/session'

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

/** The Agent skill dialog of a page, opened from its button. */
async function openSkill(page: Page): Promise<void> {
	await page.getByTestId('agent-skill-button').click()
	await expect(page.getByTestId('agent-skill-dialog')).toBeVisible()
}

/** Closes the Agent skill dialog of a page. */
async function closeSkill(page: Page): Promise<void> {
	await page.getByTestId('agent-skill-close').click()
	await expect(page.getByTestId('agent-skill-dialog')).toHaveCount(0)
}

/** The switch of the live mode. */
const liveSwitch = (page: Page) => page.getByTestId('agent-live-switch')

/** Turns the live mode on (or off) in the open dialog and waits for the section to follow. */
async function setLive(page: Page, on: boolean): Promise<void> {
	if (on) await liveSwitch(page).check()
	else await liveSwitch(page).uncheck()
	await expect(page.getByTestId('agent-live-token')).toHaveCount(on ? 1 : 0)
}

/** The token and the configuration the open dialog shows. */
async function shown(page: Page): Promise<{ token: string; config: string }> {
	return {
		token: await page.getByTestId('agent-live-token').inputValue(),
		config: await page.getByTestId('agent-live-config').inputValue(),
	}
}

/** The configuration of the dialog, parsed. */
function parsedConfig(config: string): {
	command: string
	args: string[]
	env: Record<string, string>
} {
	const value = JSON.parse(config) as {
		mcpServers: { timetounfix: { command: string; args: string[]; env: Record<string, string> } }
	}
	return value.mcpServers.timetounfix
}

/** The `ttufx` of this checkout, as the Agent skill names it (spec `agent-skill`). */
function checkoutTtufx(): string {
	const os = process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux'
	const binary = process.platform === 'win32' ? 'ttufx.exe' : 'ttufx'
	const built = join(ROOT, 'target', 'cli', `${os}-${process.arch}`, binary)
	const release = join(ROOT, 'target', 'release', binary)
	return [built, release].find((p) => existsSync(p)) ?? built
}

/** The elements that only an open live mode shows. */
const ON_ONLY = [
	'agent-live-token',
	'agent-live-copy-token',
	'agent-live-regenerate',
	'agent-live-config',
	'agent-live-copy-config',
]

desktop.describe('The Agent skill dialog holds the live mode', () => {
	desktop('Desktop: the section shows the token only when the switch is on', async ({ start }) => {
		const s = await start()
		await openSkill(s.page)
		const section = s.page.getByTestId('agent-live-section')
		await expect(section).toBeVisible()
		await expect(section).toContainText('Live mode')
		await expect(section).toContainText('MCP')
		await expect(liveSwitch(s.page)).toHaveAttribute('role', 'switch')
		await expect(
			s.page.getByRole('switch', { name: 'Allow agents to control TimeToUnfix' }),
		).not.toBeChecked()
		for (const id of ON_ONLY) await expect(s.page.getByTestId(id)).toHaveCount(0)
		await setLive(s.page, true)
		await expect(liveSwitch(s.page)).toBeChecked()
		for (const id of ON_ONLY) await expect(s.page.getByTestId(id)).toBeVisible()
		await expect(s.page.getByTestId('agent-live-token')).toHaveAttribute('readonly', '')
		await expect(s.page.getByTestId('agent-live-config')).toHaveAttribute('readonly', '')
		await expect(s.page.getByTestId('agent-live-copy-token')).toHaveText('Copy')
		await expect(s.page.getByTestId('agent-live-regenerate')).toHaveText('Regenerate')
		await expect(s.page.getByTestId('agent-live-copy-config')).toHaveText('Copy')
		await setLive(s.page, false)
		await expect(liveSwitch(s.page)).not.toBeChecked()
		for (const id of ON_ONLY) await expect(s.page.getByTestId(id)).toHaveCount(0)
	})

	desktop('Desktop: changing the live mode is no undo step', async ({ start }) => {
		const s = await start()
		await createShape(s.page, 'postIt', { x: 300, y: 300 })
		const notes = async () =>
			(await readDocument(s.page)).shapes.filter((shape) => shape.kind === 'postIt').length
		expect(await notes()).toBe(1)
		const history = await readHistory(s.page)
		await openSkill(s.page)
		await setLive(s.page, true)
		const before = (await shown(s.page)).token
		await s.page.getByTestId('agent-live-regenerate').click()
		await expect(s.page.getByTestId('agent-live-token')).not.toHaveValue(before)
		await closeSkill(s.page)
		expect(await readHistory(s.page)).toEqual(history)
		await undo(s.page)
		expect(await notes()).toBe(0)
		await redo(s.page)
		expect(await notes()).toBe(1)
		await openSkill(s.page)
		await expect(liveSwitch(s.page)).toBeChecked()
	})

	desktop('Desktop: the switch follows every window', async ({ start }) => {
		const s = await start()
		const second = await windowOpenedBy(s.app, () => s.page.getByTestId('new-button').click())
		await openSkill(s.page)
		await setLive(s.page, true)
		const { token } = await shown(s.page)
		await closeSkill(s.page)
		await openSkill(second)
		await expect(liveSwitch(second)).toBeChecked()
		await expect(second.getByTestId('agent-live-token')).toHaveValue(token)
	})
})

desktop.describe('Turning the live mode on gives a token and a configuration', () => {
	desktop(
		'Desktop: turning the live mode on shows the token and the configuration',
		async ({ start }) => {
			const s = await start()
			await openSkill(s.page)
			await setLive(s.page, true)
			const { token, config } = await shown(s.page)
			expect(token).toMatch(/^[0-9a-f]{64}$/)
			const server = parsedConfig(config)
			expect(isAbsolute(server.command)).toBe(true)
			expect(server.command).toBe(checkoutTtufx())
			expect(server.args).toEqual(['mcp'])
			expect(server.env.TTUFX_TOKEN).toBe(token)
			const socket = server.env.TTUFX_SOCKET ?? ''
			if (process.platform !== 'win32') {
				expect(socket.endsWith(join('agent', 'agent.sock'))).toBe(true)
				await expect.poll(() => existsSync(socket)).toBe(true)
			}
		},
	)

	desktop('Desktop: the copy buttons fill the clipboard', async ({ start }) => {
		const s = await start()
		await s.app.evaluate(({ clipboard }) => clipboard.writeText('before'))
		await openSkill(s.page)
		await setLive(s.page, true)
		const { token, config } = await shown(s.page)
		const clipboard = () => s.app.evaluate(({ clipboard }) => clipboard.readText())
		await s.page.getByTestId('agent-live-copy-token').click()
		await expect.poll(clipboard).toBe(token)
		await s.page.getByTestId('agent-live-copy-config').click()
		await expect.poll(clipboard).toBe(config)
	})

	desktop(
		'Desktop: the preference outlives a restart and stays out of the document',
		async ({ start }) => {
			const s = await start()
			await createShape(s.page, 'postIt', { x: 300, y: 300 })
			await openSkill(s.page)
			await setLive(s.page, true)
			const { token } = await shown(s.page)
			await closeSkill(s.page)
			const path = join(s.dialogs.dir, 'plan.ttufx')
			await s.dialogs.answerSave(path)
			await press(s.page, 'save')
			await expect.poll(() => existsSync(path)).toBe(true)
			const bytes = new Uint8Array(await readFile(path))
			await s.app.close()
			const again = await start({ userData: s.userData })
			await openSkill(again.page)
			await expect(liveSwitch(again.page)).toBeChecked()
			await expect(again.page.getByTestId('agent-live-token')).toHaveValue(token)
			const entries = unzipSync(bytes)
			expect(Object.keys(entries).length).toBeGreaterThan(0)
			for (const [name, data] of Object.entries(entries)) {
				expect(Buffer.from(data).toString('latin1').includes(token), name).toBe(false)
			}
		},
	)

	desktop(
		'Desktop: turning the live mode off and on again changes the token',
		async ({ start }) => {
			const s = await start()
			await openSkill(s.page)
			await setLive(s.page, true)
			const first = await shown(s.page)
			const socket = parsedConfig(first.config).env.TTUFX_SOCKET ?? ''
			await setLive(s.page, false)
			if (process.platform !== 'win32') expect(existsSync(socket)).toBe(false)
			await setLive(s.page, true)
			const second = await shown(s.page)
			expect(second.token).toMatch(/^[0-9a-f]{64}$/)
			expect(second.token).not.toBe(first.token)
		},
	)
})

desktop.describe('The live mode is named in both languages', () => {
	desktop('Desktop: the live mode section follows the language', async ({ start }) => {
		const s = await start()
		await chooseMenuLanguage(s.app, 'fr')
		await openSkill(s.page)
		const section = s.page.getByTestId('agent-live-section')
		await expect(section).toContainText('Mode en direct')
		await expect(
			s.page.getByRole('switch', { name: 'Autoriser les agents à piloter TimeToUnfix' }),
		).toBeVisible()
		await setLive(s.page, true)
		await expect(s.page.getByTestId('agent-live-copy-token')).toHaveText('Copier')
		await expect(s.page.getByTestId('agent-live-regenerate')).toHaveText('Régénérer')
		await expect(s.page.getByTestId('agent-live-copy-config')).toHaveText('Copier')
		await expect(section).toContainText('Jeton')
		const { token } = await shown(s.page)
		await closeSkill(s.page)
		await chooseMenuLanguage(s.app, 'en')
		await openSkill(s.page)
		await expect(section).toContainText('Live mode')
		await expect(
			s.page.getByRole('switch', { name: 'Allow agents to control TimeToUnfix' }),
		).toBeVisible()
		await expect(s.page.getByTestId('agent-live-copy-token')).toHaveText('Copy')
		await expect(s.page.getByTestId('agent-live-regenerate')).toHaveText('Regenerate')
		await expect(s.page.getByTestId('agent-live-copy-config')).toHaveText('Copy')
		await expect(section).toContainText('Token')
		expect((await shown(s.page)).token).toBe(token)
	})
})

/** The address of the socket of a user data folder, by the rule of the built shell. */
function socketOf(userData: string): string {
	const agent = createRequire(import.meta.url)('../electron/dist/agent.js') as {
		agentSocketPath: (userData: string, platform: NodeJS.Platform, tmp: string) => string
	}
	return agent.agentSocketPath(userData, process.platform, tmpdir())
}

/** Turns the live mode on from the dialog of a window; answers the token and the socket shown. */
async function liveOn(page: Page): Promise<{ token: string; socket: string }> {
	await openSkill(page)
	await setLive(page, true)
	const { token, config } = await shown(page)
	await closeSkill(page)
	return { token, socket: parsedConfig(config).env.TTUFX_SOCKET ?? '' }
}

/** An agent of a session with a token and a socket. */
function agentOf(s: Session, live: { token: string; socket: string }): Promise<Agent> {
	return Agent.start({ cwd: s.dialogs.dir, token: live.token, socket: live.socket })
}

/** The command that creates the Base "Acme". */
const ACME = { op: 'create', kind: 'base', label: 'Acme' }

/** The Bases of the document of a page. */
async function bases(page: Page): Promise<number> {
	return (await readDocument(page)).shapes.filter((shape) => shape.kind === 'base').length
}

/** A token that is not the app's. */
const WRONG = 'f'.repeat(64)

desktop.describe('The live mode is off by default', () => {
	desktop('Desktop: the live mode is off and a live tool is refused', async ({ start }) => {
		const s = await start()
		await openSkill(s.page)
		await expect(liveSwitch(s.page)).not.toBeChecked()
		for (const id of ON_ONLY) await expect(s.page.getByTestId(id)).toHaveCount(0)
		await closeSkill(s.page)
		const socket = socketOf(s.userData)
		expect(existsSync(socket)).toBe(false)
		const agent = await agentOf(s, { token: WRONG, socket })
		const answer = await agent.call('apply_commands', { commands: [ACME] })
		expect(answer.isError).toBe(true)
		expect(errorCode(answer)).toBe('appUnreachable')
		expect(await bases(s.page)).toBe(0)
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 0 })
	})
})

desktop.describe('The app listens for agents on a local socket only', () => {
	desktop('Desktop: the socket has owner-only permissions', async ({ start }) => {
		// The modes of a Unix socket and its folder (the spec: macOS and Linux only).
		test.skip(process.platform === 'win32', 'a named pipe on Windows')
		const s = await start()
		const { socket } = await liveOn(s.page)
		await expect.poll(() => existsSync(socket)).toBe(true)
		const folder = await stat(join(socket, '..'))
		const file = await lstat(socket)
		expect(file.isSocket()).toBe(true)
		expect(folder.mode & 0o777).toBe(0o700)
		expect(file.mode & 0o777).toBe(0o600)
		expect(folder.uid).toBe(process.getuid?.())
		expect(file.uid).toBe(process.getuid?.())
	})

	desktop('Desktop: a stale socket is replaced', async ({ start }) => {
		test.skip(process.platform === 'win32', 'a named pipe on Windows')
		const s = await start()
		const live = await liveOn(s.page)
		await s.app.close()
		await rm(live.socket, { force: true })
		await mkdir(join(live.socket, '..'), { recursive: true, mode: 0o700 })
		await writeFile(live.socket, 'left by an earlier run')
		const again = await start({ userData: s.userData })
		const agent = await agentOf(again, live)
		const answer = await agent.call('list_windows')
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		expect((answer.json?.windows as unknown[]).length).toBe(1)
	})
})

desktop.describe('The app refuses a request with a wrong token', () => {
	desktop('Desktop: a wrong token is refused', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		const agent = await agentOf(s, { ...live, token: WRONG })
		const answer = await agent.call('apply_commands', { commands: [ACME] })
		expect(answer.isError).toBe(true)
		expect(errorCode(answer)).toBe('wrongToken')
		expect(errorMessage(answer)).toContain('Agent skill')
		expect(await bases(s.page)).toBe(0)
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 0 })
		await expect(s.page.getByTestId('agent-badge')).toHaveCount(0)
	})

	desktop('Desktop: regenerating the token refuses the old one', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		const agent = await agentOf(s, live)
		const first = await agent.call('list_windows')
		expect(first.isError, JSON.stringify(first.json)).toBe(false)
		await expect(s.page.getByTestId('agent-badge')).toBeVisible()
		await openSkill(s.page)
		await s.page.getByTestId('agent-live-regenerate').click()
		await expect(s.page.getByTestId('agent-live-token')).not.toHaveValue(live.token)
		const second = await agent.call('list_windows')
		expect(second.isError).toBe(true)
		expect(errorCode(second)).toBe('wrongToken')
		await expect(s.page.getByTestId('agent-badge')).toHaveCount(0)
	})
})

desktop.describe('List windows names the open documents', () => {
	desktop('Desktop: two windows are listed with the front one', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx')
		const opened = await openThrough(s, s.page, plan)
		await focusWindow(s.app, opened)
		const agent = await agentOf(s, live)
		const answer = await agent.call('list_windows')
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		const windows = answer.json?.windows as { id: string; title: string; front: boolean }[]
		expect(windows.length).toBe(2)
		expect(new Set(windows.map((w) => w.id)).size).toBe(2)
		const front = windows.filter((w) => w.front)
		expect(front.length).toBe(1)
		expect(front[0]?.title).toContain('plan.ttufx')
		expect(windows.find((w) => !w.front)?.title).not.toContain('plan.ttufx')
	})
})
