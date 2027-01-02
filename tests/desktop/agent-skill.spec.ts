// The agent skill in the desktop app (change `agent-skill`): a recipe of the skill drawn by the
// app through `ttufx render`, and the install of the skill from the top bar.
import { existsSync } from 'node:fs'
import { chmod, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import {
	createShape,
	editingId,
	postIt,
	readDocument,
	readHistory,
	readShape,
	redo,
	seed,
	toScreen,
	undo,
} from '../e2e/helpers'
import { buildCli, ttufxOk } from '../e2e/helpers/cli'
import { chooseMenuLanguage } from './helpers/menu'
import { recentFiles } from './helpers/recent'
import { ROOT, render } from './helpers/render'
import { test as desktop, type Session, titleOf } from './helpers/session'

/** The folder of the skill in the repository. */
const SKILL = join(ROOT, 'assets', 'agent', 'skill', 'timetounfix')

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
		// Below the buttons, the section "Live mode" (change `agent-mcp`).
		const section = dialog.getByTestId('agent-live-section')
		await expect(section).toBeVisible()
		await expect(section).toContainText('Live mode')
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

/** The six recipes of the skill. */
const RECIPES = [
	'base-fully-integrated.json',
	'base-fully-segregated.json',
	'base-loosely-aligned.json',
	'base-strongly-aligned.json',
	'progressive-presentation.json',
	'workshop-board.json',
]

/** Asserts that `folder` holds an installed skill: SKILL.md, references/ and the six recipes. */
async function expectSkillIn(folder: string): Promise<void> {
	await expect.poll(() => existsSync(join(folder, 'SKILL.md'))).toBe(true)
	expect(existsSync(join(folder, 'references', 'command-files.md'))).toBe(true)
	expect((await readdir(join(folder, 'recipes'))).sort()).toEqual(RECIPES)
}

/** The status of the dialog, after an install. */
const status = (s: Session) => s.page.getByTestId('agent-skill-status')

/** Opens the Agent skill dialog and presses one of its two installs. */
async function install(s: Session, which: 'claude' | 'folder'): Promise<void> {
	if (!(await skillDialog(s).isVisible())) await skillButton(s).click()
	await expect(skillDialog(s)).toBeVisible()
	await s.page.getByTestId(`agent-skill-${which}`).click()
}

/** The `ttufx` the unpackaged app names (design D6): the output of build:cli, else release. */
function checkoutTtufx(): string {
	const os = process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux'
	const binary = process.platform === 'win32' ? 'ttufx.exe' : 'ttufx'
	const built = join(resolve(ROOT), 'temp', 'target', 'cli', `${os}-${process.arch}`, binary)
	const release = join(resolve(ROOT), 'temp', 'target', 'release', binary)
	return [built, release].find((path) => existsSync(path)) ?? built
}

desktop.describe('Copy to a folder copies the skill into the chosen folder', () => {
	desktop('Desktop: the skill is copied to a folder', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'agents')
		await mkdir(folder)
		await s.dialogs.answerOpen(folder)
		await install(s, 'folder')
		await expectSkillIn(join(folder, 'timetounfix'))
		await expect(status(s)).toHaveText(`The skill is installed in ${join(folder, 'timetounfix')}.`)
	})

	desktop('Desktop: a canceled folder chooser copies nothing', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'agents')
		await mkdir(folder)
		await s.dialogs.answerOpen(null)
		await install(s, 'folder')
		await expect.poll(async () => (await s.dialogs.openCalls()).length).toBe(1)
		expect(await readdir(folder)).toEqual([])
		await expect(skillDialog(s)).toBeVisible()
		await expect(status(s)).toHaveCount(0)
		await expect(s.page.getByTestId('agent-skill-error')).toHaveCount(0)
	})
})

desktop.describe('Install for Claude Code copies the skill into the skills of Claude Code', () => {
	desktop('Desktop: the skill is installed for Claude Code', async ({ start }) => {
		const { dir: home, remove } = await folder('home')
		try {
			const s = await start({ env: { HOME: home, USERPROFILE: home } })
			await install(s, 'claude')
			const target = join(home, '.claude', 'skills', 'timetounfix')
			await expectSkillIn(target)
			await expect(status(s)).toHaveText(`The skill is installed in ${target}.`)
			expect(await s.dialogs.openCalls()).toEqual([])
		} finally {
			await remove()
		}
	})
})

desktop.describe('The installed skill names the tools of this app', () => {
	desktop('Desktop: the copy names the ttufx of the checkout', async ({ start }) => {
		const s = await start()
		const folder = join(s.dialogs.dir, 'agents')
		await mkdir(folder)
		await s.dialogs.answerOpen(folder)
		await install(s, 'folder')
		const target = join(folder, 'timetounfix')
		await expectSkillIn(target)
		const text = await readFile(join(target, 'SKILL.md'), 'utf8')
		expect(text).toContain(`"${checkoutTtufx()}"`)
		expect(text).toContain(`--app "${resolve(ROOT)}"`)
		expect(text).not.toContain('{{')
		for (const part of ['references', 'recipes']) {
			const names = (await readdir(join(SKILL, part))).sort()
			expect((await readdir(join(target, part))).sort()).toEqual(names)
			for (const name of names) {
				const copied = await readFile(join(target, part, name))
				expect(copied.equals(await readFile(join(SKILL, part, name))), name).toBe(true)
			}
		}
	})
})

desktop.describe('The host adapter installs the agent skill', () => {
	desktop('Desktop: the folder chooser of the install', async ({ start }) => {
		const s = await start()
		await s.dialogs.answerOpen(null, null)
		await install(s, 'folder')
		await expect.poll(async () => (await s.dialogs.openCalls()).length).toBe(1)
		await s.page.getByTestId('agent-skill-close').click()
		await chooseMenuLanguage(s.app, 'fr')
		await install(s, 'folder')
		await expect.poll(async () => (await s.dialogs.openCalls()).length).toBe(2)
		const [english, french] = await s.dialogs.openCalls()
		for (const call of [english, french]) {
			expect(call?.attached).toBe(true)
			expect(call?.properties).toEqual(expect.arrayContaining(['openDirectory', 'createDirectory']))
			expect(call?.properties).not.toContain('multiSelections')
		}
		expect(english?.title).toBe('Copy the agent skill')
		expect(english?.buttonLabel).toBe('Copy')
		expect(french?.title).toBe('Copier le skill pour agent')
		expect(french?.buttonLabel).toBe('Copier')
	})

	desktop('Desktop: an install is not a save', async ({ start }) => {
		const s = await start()
		await seed(s.page, { shapes: [postIt('P', 100, 100, 200, 200, 'Plan')] })
		const plan = join(s.dialogs.dir, 'plan.ttufx')
		await s.dialogs.answerSave(plan)
		await s.page.getByTestId('save-button').click()
		await expect.poll(async () => (await readdir(s.dialogs.dir)).includes('plan.ttufx')).toBe(true)
		await expect.poll(() => titleOf(s.app, s.page)).not.toContain('•')
		const title = await titleOf(s.app, s.page)
		const recent = await recentFiles(s.userData)
		const folder = join(s.dialogs.dir, 'agents')
		await mkdir(folder)
		await s.dialogs.answerOpen(folder)
		await install(s, 'folder')
		await expectSkillIn(join(folder, 'timetounfix'))
		await expect(status(s)).toBeVisible()
		expect(await titleOf(s.app, s.page)).toBe(title)
		expect(await titleOf(s.app, s.page)).not.toContain('•')
		expect(await recentFiles(s.userData)).toEqual(recent)
	})
})

/** A folder that already holds an installed skill: `timetounfix/SKILL.md` "old" and `notes.txt`. */
async function installedBefore(s: Session): Promise<{ folder: string; target: string }> {
	const folder = join(s.dialogs.dir, 'agents')
	const target = join(folder, 'timetounfix')
	await mkdir(target, { recursive: true })
	await writeFile(join(target, 'SKILL.md'), 'old')
	await writeFile(join(target, 'notes.txt'), 'mine')
	return { folder, target }
}

/** The answers of the replacement question: Replace, then Cancel (design D6). */
const REPLACE = 0
const CANCEL = 1

desktop.describe('Replacing an installed skill asks first', () => {
	desktop('Desktop: replacing asks first', async ({ start }) => {
		const s = await start()
		const { folder, target } = await installedBefore(s)
		await s.dialogs.answerOpen(folder)
		await s.dialogs.answerMessageBox(REPLACE)
		await install(s, 'folder')
		await expect(status(s)).toHaveText(`The skill is installed in ${target}.`)
		const calls = await s.dialogs.messageCalls()
		expect(calls).toHaveLength(1)
		expect(calls[0]?.attached).toBe(true)
		expect(calls[0]?.detail).toContain(target)
		const text = await readFile(join(target, 'SKILL.md'), 'utf8')
		expect(text).toContain('name: timetounfix')
		expect(existsSync(join(target, 'notes.txt'))).toBe(false)
		await expectSkillIn(target)
		// Nothing is left beside it.
		expect(await readdir(folder)).toEqual(['timetounfix'])
	})

	desktop('Desktop: a declined replacement changes nothing', async ({ start }) => {
		const s = await start()
		const { folder, target } = await installedBefore(s)
		await s.dialogs.answerOpen(folder)
		await s.dialogs.answerMessageBox(CANCEL)
		await install(s, 'folder')
		await expect.poll(async () => (await s.dialogs.messageCalls()).length).toBe(1)
		expect(await readFile(join(target, 'SKILL.md'), 'utf8')).toBe('old')
		expect(await readFile(join(target, 'notes.txt'), 'utf8')).toBe('mine')
		expect(await readdir(folder)).toEqual(['timetounfix'])
		await expect(status(s)).toHaveCount(0)
		await expect(s.page.getByTestId('agent-skill-error')).toHaveCount(0)
	})
})

desktop.describe('The host adapter installs the agent skill', () => {
	desktop('Desktop: the replacement question', async ({ start }) => {
		const s = await start()
		const { folder, target } = await installedBefore(s)
		await s.dialogs.answerOpen(folder)
		await s.dialogs.answerMessageBox(CANCEL)
		await install(s, 'folder')
		await expect.poll(async () => (await s.dialogs.messageCalls()).length).toBe(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call).toMatchObject({
			attached: true,
			type: 'question',
			message: 'Replace the agent skill?',
			detail: `${target} already exists. Its files will be replaced.`,
			buttons: ['Replace', 'Cancel'],
			defaultId: CANCEL,
			cancelId: CANCEL,
		})
	})
})

desktop.describe('The agent skill is named in both languages', () => {
	desktop('Desktop: the replacement question follows the language', async ({ start }) => {
		const s = await start()
		await chooseMenuLanguage(s.app, 'fr')
		const { folder, target } = await installedBefore(s)
		await s.dialogs.answerOpen(folder)
		await s.dialogs.answerMessageBox(CANCEL)
		await install(s, 'folder')
		await expect.poll(async () => (await s.dialogs.messageCalls()).length).toBe(1)
		const [call] = await s.dialogs.messageCalls()
		expect(call?.message).toBe('Remplacer le skill pour agent ?')
		expect(call?.detail).toBe(`${target} existe déjà. Ses fichiers seront remplacés.`)
		expect(call?.buttons).toEqual(['Remplacer', 'Annuler'])
	})
})

/** A folder of the test that cannot be written (Linux and macOS), made writable again by `restore`. */
async function readOnlyFolder(
	s: Session,
): Promise<{ folder: string; restore: () => Promise<void> }> {
	const folder = join(s.dialogs.dir, 'locked')
	await mkdir(folder)
	await chmod(folder, 0o555)
	return { folder, restore: () => chmod(folder, 0o755) }
}

desktop.describe('An install that fails is reported', () => {
	desktop.skip(process.platform === 'win32', 'a folder mode is a Linux and macOS notion')

	desktop('Desktop: a folder that cannot be written is reported', async ({ start }) => {
		const s = await start()
		const { folder, restore } = await readOnlyFolder(s)
		try {
			await s.dialogs.answerOpen(folder)
			await install(s, 'folder')
			await expect(s.page.getByTestId('agent-skill-error')).toHaveText(
				'The skill could not be installed.',
			)
			await expect(s.page.getByTestId('agent-skill-error')).toHaveAttribute('role', 'alert')
			expect(await readdir(folder)).toEqual([])
			await expect(status(s)).toHaveCount(0)
		} finally {
			await restore()
		}
	})
})

desktop.describe('The agent skill is named in both languages', () => {
	desktop.skip(process.platform === 'win32', 'a folder mode is a Linux and macOS notion')

	desktop('Desktop: the messages of the install follow the language', async ({ start }) => {
		const s = await start()
		await chooseMenuLanguage(s.app, 'fr')
		const folder = join(s.dialogs.dir, 'agents')
		await mkdir(folder)
		const { folder: locked, restore } = await readOnlyFolder(s)
		try {
			await s.dialogs.answerOpen(folder, locked)
			await install(s, 'folder')
			await expect(status(s)).toHaveText(
				`Le skill est installé dans ${join(folder, 'timetounfix')}.`,
			)
			await install(s, 'folder')
			await expect(s.page.getByTestId('agent-skill-error')).toHaveText(
				"Le skill n'a pas pu être installé.",
			)
		} finally {
			await restore()
		}
	})
})

desktop.describe('The Agent skill dialog says what the skill is for', () => {
	desktop('Desktop: installing is no undo step', async ({ start }) => {
		const s = await start()
		await createShape(s.page, 'postIt', { x: 300, y: 300 })
		const notes = async () =>
			(await readDocument(s.page)).shapes.filter((shape) => shape.kind === 'postIt').length
		expect(await notes()).toBe(1)
		const history = await readHistory(s.page)
		const folder = join(s.dialogs.dir, 'agents')
		await mkdir(folder)
		await s.dialogs.answerOpen(folder)
		await install(s, 'folder')
		await expect(status(s)).toBeVisible()
		await s.page.getByTestId('agent-skill-close').click()
		await expect(skillDialog(s)).toHaveCount(0)
		expect(await readHistory(s.page)).toEqual(history)
		await undo(s.page)
		expect(await notes()).toBe(0)
		await redo(s.page)
		expect(await notes()).toBe(1)
		await expectSkillIn(join(folder, 'timetounfix'))
	})
})
