// The agent skill in the desktop app (change `agent-skill`): a recipe of the skill drawn by the
// app through `ttufx render`, and the install of the skill from the top bar.
import { mkdir, mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { buildCli, ttufxOk } from '../e2e/helpers/cli'
import { ROOT, render } from './helpers/render'
import { test as desktop } from './helpers/session'

/** The folder of the skill in the repository. */
const SKILL = join(ROOT, 'agent', 'skill', 'timetounfix')

/** A temporary folder of a test (its canonical path), and a function that removes it. */
async function folder(name: string): Promise<{ dir: string; remove: () => Promise<void> }> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), `ttufx-skill-${name}-`)))
	return { dir, remove: () => rm(dir, { recursive: true, force: true }) }
}

interface Described {
	kind: string
	label?: string
	children: Described[]
}

/** Every element of the first page of `plan.ttufx` in `dir`, at any depth. */
function firstPage(dir: string): Described[] {
	const described = JSON.parse(ttufxOk(dir, ['describe', 'plan.ttufx', '--json']).stdout) as {
		pages: { elements: Described[] }[]
	}
	const all: Described[] = []
	const walk = (elements: Described[]) => {
		for (const e of elements) {
			all.push(e)
			walk(e.children)
		}
	}
	walk(described.pages[0]?.elements ?? [])
	return all
}

test.describe('A recipe draws in the app', () => {
	test.beforeAll(() => buildCli())

	test('Desktop: a rendered recipe draws its diagram', async () => {
		test.setTimeout(120_000)
		const { dir, remove } = await folder('recipe')
		try {
			ttufxOk(dir, ['new', 'plan.ttufx'])
			ttufxOk(dir, ['apply', 'plan.ttufx', join(SKILL, 'recipes', 'base-fully-integrated.json')])
			const elements = firstPage(dir)
			const base = elements.find((e) => e.kind === 'base')
			expect(base?.label, 'the label of the Base').toBeTruthy()
			const streams = elements.filter((e) => e.kind === 'crewBar').map((e) => e.label ?? '')

			const run = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--format',
				'svg',
				'--out',
				'page.svg',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const svg = await readFile(join(dir, 'page.svg'), 'utf8')
			expect(svg).toContain(base?.label ?? '')
			expect(streams.length, 'the Value Stream Crews of the recipe').toBeGreaterThanOrEqual(3)
			for (const label of streams) expect(svg).toContain(label)
			expect(svg.toLowerCase()).toContain('#fad45a')
		} finally {
			await remove()
		}
	})
})

desktop.describe('The host adapter installs the agent skill', () => {
	desktop('A malformed install is refused', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'out')
		await mkdir(folder)
		// Were a malformed call taken for a copy to a folder, the chooser would answer this one.
		await s.dialogs.answerOpen(folder, folder, folder, folder)
		const answers = await s.page.evaluate(async () => {
			const api = window.ttufx as unknown as Record<string, unknown>
			const install = api.installSkill as ((...args: unknown[]) => Promise<unknown>) | undefined
			if (typeof install !== 'function') return ['no installSkill']
			const calls: unknown[][] = [[], ['elsewhere'], [42], ['folder', '/tmp/elsewhere']]
			const out: string[] = []
			for (const args of calls) {
				try {
					await install(...args)
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(answers).toEqual(['rejected', 'rejected', 'rejected', 'rejected'])
		expect(await s.dialogs.openCalls()).toEqual([])
		expect(await s.dialogs.messageCalls()).toEqual([])
		expect(await readdir(folder)).toEqual([])
	})

	desktop('The sender of an install is checked', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'out')
		await mkdir(folder)
		await s.dialogs.answerOpen(folder, folder, folder)
		const answers = await s.app.evaluate(async ({ ipcMain }) => {
			const handlers = (
				ipcMain as unknown as {
					_invokeHandlers: Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>
				}
			)._invokeHandlers
			const handler = handlers.get('ttufx:install-skill')
			if (!handler) return ['no handler']
			const frames = [
				{ parent: null, url: 'https://evil.example/' },
				{ parent: {}, url: 'app://ttufx/index.html' },
				null,
			]
			const out: string[] = []
			for (const senderFrame of frames) {
				try {
					await handler({ senderFrame, sender: {} }, 'folder')
					out.push('answered')
				} catch {
					out.push('rejected')
				}
			}
			return out
		})
		expect(answers).toEqual(['rejected', 'rejected', 'rejected'])
		expect(await s.dialogs.openCalls()).toEqual([])
		expect(await s.dialogs.messageCalls()).toEqual([])
		expect(await readdir(folder)).toEqual([])
	})
})
