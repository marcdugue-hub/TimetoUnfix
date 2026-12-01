// The agent skill in the desktop app (change `agent-skill`): a recipe of the skill drawn by the
// app through `ttufx render`, and the install of the skill from the top bar.
import { mkdir, mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { editingId, postIt, readShape, seed, toScreen } from '../e2e/helpers'
import { buildCli, ttufxOk } from '../e2e/helpers/cli'
import { chooseMenuLanguage } from './helpers/menu'
import { ROOT, render } from './helpers/render'
import { test as desktop, type Session } from './helpers/session'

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

/** The Agent skill button and dialog of a window. */
const skillButton = (s: Session) => s.page.getByTestId('agent-skill-button')
const skillDialog = (s: Session) => s.page.getByTestId('agent-skill-dialog')

/** What opening, installing and closing must leave as it was. */
async function boardState(s: Session) {
	return s.page.evaluate(() => ({
		document: window.__e2e?.readDocument(),
		selection: window.__e2e?.readSelection(),
		history: window.__e2e?.readHistory(),
	}))
}

desktop.describe('The Agent skill button opens the Agent skill dialog', () => {
	desktop('Desktop: the button opens the dialog', async ({ start }) => {
		const s = await start()
		const before = await boardState(s)
		await expect(skillButton(s)).not.toHaveAttribute('aria-disabled', 'true')
		await skillButton(s).click()
		await expect(skillDialog(s)).toBeVisible()
		// The focus is in the dialog.
		expect(
			await s.page.evaluate(
				() =>
					document
						.querySelector('[data-testid="agent-skill-dialog"]')
						?.contains(document.activeElement) ?? false,
			),
		).toBe(true)
		expect(await boardState(s)).toEqual(before)
	})

	desktop('Desktop: the button ends a text edit', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [postIt('P', 500, 200, 200, 200, 'Plan')] })
		const at = await toScreen(s.page, { x: 600, y: 300 })
		await s.page.mouse.dblclick(at.x, at.y)
		expect(await editingId(s.page)).toBe('P')
		await skillButton(s).click()
		await expect(skillDialog(s)).toBeVisible()
		expect(await editingId(s.page)).toBeNull()
		expect((await readShape(s.page, 'P')).text).toContain('Plan')
	})
})

desktop.describe('The Agent skill dialog says what the skill is for', () => {
	desktop('Desktop: the dialog explains and offers two installs', async ({ start }) => {
		const s = await start()
		await skillButton(s).click()
		const dialog = s.page.getByRole('dialog', { name: 'Agent skill' })
		await expect(dialog).toBeVisible()
		await expect(dialog).toHaveAttribute('aria-modal', 'true')
		const text = (await dialog.innerText()).replace(/\s+/g, ' ')
		expect(text).toMatch(/agent/i)
		expect(text).toContain('unFIX diagrams')
		expect(text).toContain('ttufx')
		await expect(dialog.getByTestId('agent-skill-claude')).toHaveText('Install for Claude Code')
		await expect(dialog.getByTestId('agent-skill-folder')).toHaveText('Copy to a folder…')
		await expect(dialog.getByTestId('agent-skill-close')).toHaveText('Close')
	})

	desktop('Desktop: Escape closes the dialog', async ({ start }) => {
		const s = await start()
		await skillButton(s).click()
		await expect(skillDialog(s)).toBeVisible()
		await s.page.keyboard.press('Escape')
		await expect(skillDialog(s)).toHaveCount(0)
		await expect(skillButton(s)).toBeFocused()
		// Close does the same.
		await skillButton(s).click()
		await s.page.getByTestId('agent-skill-close').click()
		await expect(skillDialog(s)).toHaveCount(0)
		await expect(skillButton(s)).toBeFocused()
	})
})

desktop.describe('The agent skill is named in both languages', () => {
	desktop('Desktop: the dialog follows the language', async ({ start }) => {
		const s = await start()
		await chooseMenuLanguage(s.app, 'fr')
		await skillButton(s).click()
		const french = s.page.getByRole('dialog', { name: 'Skill pour agent' })
		await expect(french).toBeVisible()
		await expect(french.getByTestId('agent-skill-claude')).toHaveText('Installer pour Claude Code')
		await expect(french.getByTestId('agent-skill-folder')).toHaveText('Copier dans un dossier…')
		await expect(french.getByTestId('agent-skill-close')).toHaveText('Fermer')
		await expect(french).toContainText('Le skill pour agent apprend à un agent IA')
		await french.getByTestId('agent-skill-close').click()
		await chooseMenuLanguage(s.app, 'en')
		await skillButton(s).click()
		const english = s.page.getByRole('dialog', { name: 'Agent skill' })
		await expect(english).toBeVisible()
		await expect(english.getByTestId('agent-skill-claude')).toHaveText('Install for Claude Code')
		await expect(english.getByTestId('agent-skill-folder')).toHaveText('Copy to a folder…')
		await expect(english.getByTestId('agent-skill-close')).toHaveText('Close')
		await expect(english).toContainText('The agent skill teaches an AI agent')
	})
})
