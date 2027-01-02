// The checks of the agent skill (change `agent-skill`, design D4): the files of the skill are read
// as an agent reads them, and the operations they name are compared with the schema of the
// language, so that the skill never teaches a stale command.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SKILL = join(ROOT, 'assets/agent/skill/timetounfix')
const SCHEMA = join(ROOT, 'crates/board-core/schema/commands.schema.json')

function read(path: string): string {
	return readFileSync(path, 'utf8')
}

function skillText(): string {
	return read(join(SKILL, 'SKILL.md'))
}

/** The files of a folder of the skill, with their paths, sorted (none when it is missing). */
function filesOf(folder: string, extension: string): string[] {
	const path = join(SKILL, folder)
	if (!existsSync(path)) return []
	return readdirSync(path)
		.filter((name) => name.endsWith(extension))
		.sort()
		.map((name) => join(path, name))
}

/** Every file of the skill, at any depth. */
function everyFile(folder: string = SKILL): string[] {
	return readdirSync(folder).flatMap((name) => {
		const path = join(folder, name)
		return statSync(path).isDirectory() ? everyFile(path) : [path]
	})
}

/** The text of the section of `SKILL.md` whose heading holds `title`, up to the next heading of the same level. */
function section(text: string, title: string): string {
	const lines = text.split('\n')
	const start = lines.findIndex((l) => /^#{2,3} /.test(l) && l.includes(title))
	if (start < 0) return ''
	const level = ((lines[start] ?? '').match(/^#+/) ?? [''])[0].length
	const end = lines.findIndex((l, i) => i > start && new RegExp(`^#{1,${level}} `).test(l))
	return lines.slice(start, end < 0 ? undefined : end).join('\n')
}

/** The operations of the language, from the schema `ttufx schema` is built from. */
function schemaOps(): string[] {
	const schema = JSON.parse(read(SCHEMA)) as {
		properties: { op: { enum: string[] } }
	}
	return schema.properties.op.enum
}

/** The operations a text names (`"op": "…"`) that `ops` does not hold, in their order, once each. */
function unknownOps(text: string, ops: readonly string[]): string[] {
	const found = [...text.matchAll(/"op"\s*:\s*"([A-Za-z]+)"/g)].map((m) => m[1] ?? '')
	return [...new Set(found)].filter((op) => !ops.includes(op))
}

describe('The skill is a folder of the repository', () => {
	it('The skill has its front matter and its parts', () => {
		expect(existsSync(join(SKILL, 'SKILL.md')), 'SKILL.md').toBe(true)
		expect(existsSync(join(SKILL, 'references')), 'references/').toBe(true)
		expect(existsSync(join(SKILL, 'recipes')), 'recipes/').toBe(true)
		const text = skillText()
		const front = text.match(/^---\n([\s\S]*?)\n---\n/)
		expect(front, 'a front matter at the top').not.toBeNull()
		const fields = front?.[1] ?? ''
		expect(fields).toMatch(/^name: timetounfix$/m)
		const description = fields.match(/^description: (.*)$/m)?.[1] ?? ''
		expect(description.trim()).not.toBe('')
	})

	it('The skill says what the app and its file are', () => {
		expect(existsSync(join(SKILL, 'SKILL.md')), 'SKILL.md').toBe(true)
		const text = skillText()
		const app = section(text, 'TimeToUnfix')
		expect(app).toContain('TimeToUnfix')
		expect(app).toContain('.ttufx')
		const calling = section(text, 'Calling ttufx')
		expect(calling).toContain('ttufx render')
		const live = section(text, 'Live mode')
		expect(live).toContain('ttufx mcp')
		expect(live).not.toMatch(/not available/i)
	})
})

describe('The skill teaches the live mode', () => {
	it('The live mode section gives both configurations', () => {
		const live = section(skillText(), 'Live mode')
		for (const word of [
			'Allow agents to control TimeToUnfix',
			'ttufx mcp',
			'TTUFX_TOKEN',
			'TTUFX_SOCKET',
			'Claude Code',
			'opencode',
			'.mcp.json',
			'opencode.json',
		]) {
			expect(live, word).toContain(word)
		}
		// Claude Code: a .mcp.json entry; opencode: an mcp entry of type local. Both run {{TTUFX}} mcp.
		expect(live).toMatch(/"command":\s*"\{\{TTUFX\}\}",\s*"args":\s*\["mcp"\]/)
		expect(live).toMatch(/"type":\s*"local",\s*"command":\s*\["\{\{TTUFX\}\}",\s*"mcp"\]/)
		// A placeholder for the token that says to paste it from the app.
		expect(live).toMatch(/<paste the token[^>]*>/)
		// When to prefer each mode.
		expect(live).toMatch(/prefer the live mode/i)
		expect(live).toMatch(/prefer the file mode/i)
		expect(live).toMatch(/undo/i)
		expect(live).toMatch(/closed/i)
	})
})

describe('The skill points to the vocabulary instead of copying it', () => {
	it('The skill names the two sources of truth', () => {
		expect(existsSync(join(SKILL, 'SKILL.md')), 'SKILL.md').toBe(true)
		const text = skillText()
		expect(text).toContain('ttufx schema')
		expect(text).toContain('ttufx kinds')
	})

	it('The skill holds no copy of the schema', () => {
		expect(existsSync(SKILL), 'the skill folder').toBe(true)
		const files = everyFile()
		expect(files.length).toBeGreaterThan(0)
		for (const file of files) {
			const text = read(file)
			for (const member of ['"$schema"', '"$defs"', '"oneOf"']) {
				expect(text.includes(member), `${file} holds ${member}`).toBe(false)
			}
		}
	})
})

describe('The skill gives a working method', () => {
	it('The method names its steps in order', () => {
		expect(existsSync(join(SKILL, 'SKILL.md')), 'SKILL.md').toBe(true)
		const method = section(skillText(), 'Working method')
		const steps = ['ttufx new', 'ttufx apply', 'ttufx describe', 'ttufx render']
		const at = steps.map((s) => method.indexOf(s))
		for (const [i, step] of steps.entries()) {
			expect(at[i], step).toBeGreaterThanOrEqual(0)
		}
		expect([...at].sort((a, b) => a - b)).toEqual(at)
		expect(method).toMatch(/fix the warnings/i)
		expect(method).toMatch(/look at the PNG/i)
	})
})

describe('The skill names only commands that exist', () => {
	it('Every operation of the skill is in the schema', () => {
		expect(existsSync(join(SKILL, 'SKILL.md')), 'SKILL.md').toBe(true)
		const ops = schemaOps()
		const files = [
			join(SKILL, 'SKILL.md'),
			...filesOf('references', '.md'),
			...filesOf('recipes', '.json'),
		]
		const text = files.map(read).join('\n')
		// The skill teaches at least the operation that makes elements.
		expect(text).toMatch(/"op"\s*:\s*"create"/)
		expect(unknownOps(text, ops)).toEqual([])
	})

	it('A stale operation is caught', () => {
		const text = '[{"op": "create", "kind": "base"}, {"op":"explode", "id": "x"}]'
		expect(unknownOps(text, schemaOps())).toEqual(['explode'])
	})
})
