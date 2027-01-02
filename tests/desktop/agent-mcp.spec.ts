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
import {
	createShape,
	dragShapeBy,
	editingId,
	PNG_SIGNATURE,
	pngSize,
	postIt,
	readDocument,
	readHistory,
	redo,
	seed,
	toScreen,
	undo,
} from '../e2e/helpers'
import { buildCli } from '../e2e/helpers/cli'
import { windowOpenedBy } from './helpers/app'
import { Agent, errorCode, errorMessage, stopAgents } from './helpers/mcp'
import { chooseMenuLanguage, focusWindow } from './helpers/menu'
import { cliDocument, ROOT } from './helpers/render'
import {
	test as desktop,
	openThrough,
	press,
	type Session,
	titleOf,
	writeDoc,
} from './helpers/session'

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
			// The file appears (renamed into place, whole) before the page reports the document saved:
			// quitting a window still marked modified asks Save / Don't Save, which nobody answers here.
			await expect.poll(() => titleOf(s.app, s.page)).toBe('plan.ttufx - TimeToUnfix')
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
			// The switch follows the click at once; the shell removes the socket once its server closed.
			if (process.platform !== 'win32') await expect.poll(() => existsSync(socket)).toBe(false)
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
	const agent = createRequire(import.meta.url)('../../apps/desktop/dist/agent.js') as {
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
		expect((answer.json?.windows as unknown[] | undefined)?.length).toBe(1)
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

/** The Base "Acme" holding a Platform Crew (`docs/business_needs/unfix/03-crews.md`). */
const ACME_WITH_CREW = {
	op: 'create',
	kind: 'base',
	label: 'Acme',
	children: [{ kind: 'crewPlatform', label: 'Platform' }],
}

/** The shapes of the document of a page. */
async function shapes(page: Page) {
	return (await readDocument(page)).shapes
}

/** What describing or rendering must leave as it was. */
async function boardState(page: Page) {
	return page.evaluate(() => ({
		history: window.__e2e?.readHistory(),
		selection: window.__e2e?.readSelection(),
	}))
}

desktop.describe('Apply commands drives a window of the app', () => {
	desktop('Desktop: an agent creates a Base in the front window', async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		const answer = await agent.call('apply_commands', { commands: [ACME_WITH_CREW] })
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		const results = answer.json?.results as { created: string[] }[] | undefined
		expect(results?.length).toBe(1)
		const created = results?.[0]?.created ?? []
		expect(created.length).toBe(2)
		const all = await shapes(s.page)
		const base = all.find((shape) => shape.id === created[0])
		const crew = all.find((shape) => shape.id === created[1])
		expect(base?.kind).toBe('base')
		expect(crew?.kind).toBe('crewPlatform')
		expect(crew?.parent).toBe(base?.id)
		await expect(s.page.locator(`[data-shape-id="${created[0]}"]`)).toHaveCount(1)
		await expect.poll(() => titleOf(s.app, s.page)).toMatch(/^• /)
	})

	desktop('Desktop: a window is chosen by its id', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		const second = await windowOpenedBy(s.app, () => s.page.getByTestId('new-button').click())
		await focusWindow(s.app, second)
		const agent = await agentOf(s, live)
		const listed = await agent.call('list_windows')
		const windows = listed.json?.windows as { id: string; front: boolean }[] | undefined
		const behind = windows?.find((w) => !w.front)
		expect(behind).toBeDefined()
		const answer = await agent.call('apply_commands', { window: behind?.id, commands: [ACME] })
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		expect(await bases(s.page)).toBe(1)
		expect(await bases(second)).toBe(0)
	})

	desktop(
		'Desktop: a failing command stops the run and keeps the commands before it',
		async ({ start }) => {
			const s = await start()
			const agent = await agentOf(s, await liveOn(s.page))
			const answer = await agent.call('apply_commands', {
				commands: [
					{ op: 'create', kind: 'postIt', text: 'Note' },
					{ op: 'create', kind: 'crewPlatform', label: 'Payments', in: 'Note' },
					{ op: 'create', kind: 'base', label: 'Other' },
				],
			})
			expect(answer.isError).toBe(true)
			const results = answer.json?.results as unknown[] | undefined
			expect(results?.length, JSON.stringify(answer.json)).toBe(1)
			const failed = answer.json?.failed as { index: number; error: { code: string } } | undefined
			expect(failed?.index).toBe(1)
			expect(failed?.error.code).toBe('notAContainer')
			const all = await shapes(s.page)
			expect(all.filter((shape) => shape.kind === 'postIt').length).toBe(1)
			expect(all.filter((shape) => shape.kind === 'base').length).toBe(0)
			expect(all.filter((shape) => shape.kind === 'crewPlatform').length).toBe(0)
		},
	)

	desktop('Desktop: an unknown window is refused', async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		const answer = await agent.call('apply_commands', { window: 'nowhere', commands: [ACME] })
		expect(answer.isError).toBe(true)
		expect(errorCode(answer)).toBe('unknownWindow')
		const candidates = (
			answer.json?.error as { candidates?: { id: string; title: string }[] } | undefined
		)?.candidates
		expect(candidates?.length, JSON.stringify(answer.json)).toBe(1)
		expect(candidates?.[0]?.id).toMatch(/^w\d+$/)
		expect(candidates?.[0]?.title).toContain('TimeToUnfix')
		expect(await bases(s.page)).toBe(0)
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 0 })
	})

	desktop('Desktop: a command waits for no open text', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		await seed(s.page, { shapes: [postIt('P', 500, 200, 200, 200, 'Plan')] })
		const at = await toScreen(s.page, { x: 600, y: 300 })
		await s.page.mouse.dblclick(at.x, at.y)
		expect(await editingId(s.page)).toBe('P')
		const agent = await agentOf(s, live)
		const answer = await agent.call('apply_commands', { commands: [ACME] })
		expect(answer.isError).toBe(true)
		const failed = answer.json?.failed as { index: number; error: { code: string } } | undefined
		expect(failed?.error.code, JSON.stringify(answer.json)).toBe('busy')
		expect(await editingId(s.page)).toBe('P')
		expect(await bases(s.page)).toBe(0)
	})
})

desktop.describe('Describe window gives the live document', () => {
	desktop('Desktop: an agent reads what the user drew', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		await createShape(s.page, 'baseStronglyAligned', { x: 400, y: 300 })
		const id = (await shapes(s.page)).find((shape) => shape.kind.startsWith('base'))?.id
		expect(id).toBeDefined()
		const before = await boardState(s.page)
		const agent = await agentOf(s, live)
		const answer = await agent.call('describe_window')
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		const pages = answer.json?.pages as {
			current: boolean
			elements: { id: string; kind: string }[]
		}[]
		const current = pages.find((p) => p.current)
		expect(current?.elements.some((e) => e.id === id && e.kind.startsWith('base'))).toBe(true)
		expect(Array.isArray(answer.json?.warnings)).toBe(true)
		expect(await boardState(s.page)).toEqual(before)
	})
})

desktop.describe('Render window returns a PNG of the live document', () => {
	desktop('Desktop: render window returns a PNG', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		await createShape(s.page, 'baseStronglyAligned', { x: 400, y: 300 })
		const before = await boardState(s.page)
		const agent = await agentOf(s, live)
		const answer = await agent.call('render_window', { scale: 1 })
		expect(answer.isError, JSON.stringify(answer.content)).toBe(false)
		const image = answer.content.find((c) => c.type === 'image')
		expect(image?.mimeType).toBe('image/png')
		const bytes = new Uint8Array(Buffer.from(image?.data ?? '', 'base64'))
		expect([...bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE)
		const size = JSON.parse(answer.content.find((c) => c.type === 'text')?.text ?? '{}') as {
			width: number
			height: number
		}
		expect({ w: size.width, h: size.height }).toEqual(pngSize(bytes))
		expect(await boardState(s.page)).toEqual(before)
	})

	desktop('Desktop: an unknown frame is refused', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		await createShape(s.page, 'baseStronglyAligned', { x: 400, y: 300 })
		const agent = await agentOf(s, live)
		const answer = await agent.call('render_window', { frame: 'Outro' })
		expect(answer.isError).toBe(true)
		expect(errorCode(answer)).toBe('unknownFrame')
	})
})

desktop.describe('The host adapter carries the live mode', () => {
	desktop('An answer to no request is ignored', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		await createShape(s.page, 'baseStronglyAligned', { x: 400, y: 300 })
		// The shell asks the page a request id it never sent through its relay: the page answers it,
		// and the shell must drop that answer.
		await s.app.evaluate(({ BrowserWindow }) => {
			for (const win of BrowserWindow.getAllWindows()) {
				win.webContents.send('ttufx:agent-request', {
					id: 987654,
					request: { method: 'apply', params: { commands: [{ op: 'create', kind: 'postIt' }] } },
				})
			}
		})
		const agent = await agentOf(s, live)
		const answer = await agent.call('describe_window')
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		const pages = answer.json?.pages as { elements: { kind: string }[] }[]
		expect(pages[0]?.elements.some((e) => e.kind.startsWith('base'))).toBe(true)
		expect(s.problems).toEqual([])
	})
})

/** The ids of the shapes of the document of a page. */
async function ids(page: Page): Promise<string[]> {
	return (await shapes(page)).map((shape) => shape.id).sort()
}

desktop.describe('A command of an agent is one undo step in its window', () => {
	desktop("Desktop: undo removes the agent's Base in one step", async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		const answer = await agent.call('apply_commands', {
			commands: [
				{
					op: 'create',
					kind: 'base',
					label: 'Acme',
					children: [
						{ kind: 'crewPlatform', label: 'Platform' },
						{ kind: 'crewBar', label: 'Checkout' },
					],
				},
			],
		})
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		const created = (answer.json?.results as { created: string[] }[] | undefined)?.[0]?.created
		expect(created?.length).toBe(3)
		const drawn = await ids(s.page)
		await undo(s.page)
		expect(await ids(s.page)).toEqual([])
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 1 })
		await redo(s.page)
		expect(await ids(s.page)).toEqual(drawn)
		expect(drawn).toEqual([...(created ?? [])].sort())
	})

	desktop("Desktop: the agent's commands and the user's gestures interleave", async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		await createShape(s.page, 'postIt', { x: 300, y: 300 })
		// A new Post-it opens its text: Escape ends the edit, as the user does.
		await s.page.keyboard.press('Escape')
		await expect.poll(() => editingId(s.page)).toBeNull()
		const note = (await shapes(s.page)).find((shape) => shape.kind === 'postIt')
		expect(note).toBeDefined()
		const placed = { x: note?.x, y: note?.y }
		const answer = await agent.call('apply_commands', { commands: [ACME] })
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		await dragShapeBy(s.page, note?.id ?? '', { x: 120, y: 0 })
		const moved = (await shapes(s.page)).find((shape) => shape.id === note?.id)
		expect(moved?.x).not.toBe(placed.x)
		const noteAt = async () => {
			const found = (await shapes(s.page)).find((shape) => shape.id === note?.id)
			return found ? { x: found.x, y: found.y } : null
		}
		await undo(s.page)
		expect(await noteAt()).toEqual(placed)
		expect(await bases(s.page)).toBe(1)
		await undo(s.page)
		expect(await bases(s.page)).toBe(0)
		expect(await noteAt()).toEqual(placed)
		await undo(s.page)
		expect(await noteAt()).toBeNull()
		await redo(s.page)
		expect(await noteAt()).toEqual(placed)
		expect(await bases(s.page)).toBe(0)
		await redo(s.page)
		expect(await bases(s.page)).toBe(1)
		expect(await noteAt()).toEqual(placed)
		await redo(s.page)
		expect(await noteAt()).toEqual({ x: moved?.x, y: moved?.y })
	})

	desktop('Desktop: a run of two commands is two steps', async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		const answer = await agent.call('apply_commands', {
			commands: [ACME, { op: 'create', kind: 'postIt', text: 'Later' }],
		})
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		expect(await readHistory(s.page)).toEqual({ undo: 2, redo: 0 })
		await undo(s.page)
		const left = await shapes(s.page)
		expect(left.filter((shape) => shape.kind === 'postIt').length).toBe(0)
		expect(left.filter((shape) => shape.kind === 'base').length).toBe(1)
	})

	desktop("Desktop: an agent's command clears the redo stack", async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		await createShape(s.page, 'postIt', { x: 300, y: 300 })
		await s.page.keyboard.press('Escape')
		await expect.poll(() => editingId(s.page)).toBeNull()
		await undo(s.page)
		expect(await readHistory(s.page)).toEqual({ undo: 0, redo: 1 })
		const answer = await agent.call('apply_commands', { commands: [ACME] })
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		expect(await readHistory(s.page)).toEqual({ undo: 1, redo: 0 })
		await redo(s.page)
		const all = await shapes(s.page)
		expect(all.filter((shape) => shape.kind === 'postIt').length).toBe(0)
		expect(all.filter((shape) => shape.kind === 'base').length).toBe(1)
	})
})

const badge = (page: Page) => page.getByTestId('agent-badge')

desktop.describe('A badge shows that an agent is connected', () => {
	desktop('Desktop: the badge appears with the client name', async ({ start }) => {
		const s = await start()
		await expect(badge(s.page)).toHaveCount(0)
		const agent = await agentOf(s, await liveOn(s.page))
		await expect(badge(s.page)).toHaveCount(0)
		const answer = await agent.call('list_windows')
		expect(answer.isError, JSON.stringify(answer.json)).toBe(false)
		await expect(badge(s.page)).toHaveText('Agent connected · test-agent')
	})

	desktop('Desktop: the badge opens the dialog', async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		await agent.call('list_windows')
		await expect(badge(s.page)).toBeVisible()
		const before = await s.page.evaluate(() => ({
			document: window.__e2e?.readDocument(),
			history: window.__e2e?.readHistory(),
		}))
		await badge(s.page).click()
		await expect(s.page.getByTestId('agent-skill-dialog')).toBeVisible()
		await expect(s.page.getByTestId('agent-live-section')).toBeVisible()
		await closeSkill(s.page)
		await expect(badge(s.page)).toBeFocused()
		expect(
			await s.page.evaluate(() => ({
				document: window.__e2e?.readDocument(),
				history: window.__e2e?.readHistory(),
			})),
		).toEqual(before)
	})

	desktop('Desktop: the badge goes when the agent leaves', async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		await agent.call('list_windows')
		await expect(badge(s.page)).toBeVisible()
		expect(await agent.closeInput()).toBe(0)
		await expect(badge(s.page)).toHaveCount(0)
	})
})

desktop.describe('The live mode is named in both languages', () => {
	desktop('Desktop: the badge follows the language', async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		await agent.call('list_windows')
		await chooseMenuLanguage(s.app, 'fr')
		await expect(badge(s.page)).toHaveText('Agent connecté · test-agent')
		await chooseMenuLanguage(s.app, 'en')
		await expect(badge(s.page)).toHaveText('Agent connected · test-agent')
	})
})

desktop.describe('The user disconnects an agent from the dialog', () => {
	desktop('Desktop: disconnecting from the dialog closes the session', async ({ start }) => {
		const s = await start()
		const agent = await agentOf(s, await liveOn(s.page))
		const first = await agent.call('apply_commands', { commands: [ACME] })
		expect(first.isError, JSON.stringify(first.json)).toBe(false)
		await expect(badge(s.page)).toBeVisible()
		await openSkill(s.page)
		await expect(s.page.getByTestId('agent-live-section')).toContainText('test-agent')
		await s.page.getByTestId('agent-live-disconnect').click()
		await expect(s.page.getByTestId('agent-live-disconnect')).toHaveCount(0)
		await closeSkill(s.page)
		await expect(badge(s.page)).toHaveCount(0)
		const second = await agent.call('apply_commands', {
			commands: [{ op: 'create', kind: 'base', label: 'Second' }],
		})
		expect(second.isError).toBe(true)
		expect(errorCode(second)).toBe('sessionClosed')
		expect(await bases(s.page)).toBe(1)
	})

	desktop('Desktop: turning the preference off closes the session', async ({ start }) => {
		const s = await start()
		const live = await liveOn(s.page)
		const agent = await agentOf(s, live)
		await agent.call('list_windows')
		await expect(badge(s.page)).toBeVisible()
		await openSkill(s.page)
		await setLive(s.page, false)
		await closeSkill(s.page)
		await expect(badge(s.page)).toHaveCount(0)
		if (process.platform !== 'win32') expect(existsSync(live.socket)).toBe(false)
		const next = await agent.call('list_windows')
		expect(next.isError).toBe(true)
	})
})
