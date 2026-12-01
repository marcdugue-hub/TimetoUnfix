// The agent skill in the desktop app (change `agent-skill`): a recipe of the skill drawn by the
// app through `ttufx render`, and the install of the skill from the top bar.
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { buildCli, ttufxOk } from '../e2e/helpers/cli'
import { ROOT, render } from './helpers/render'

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
