import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The packaging of the online server (spec `server-packaging`): the image workflow, the ship
 * script, the deployment examples and the README. The files are read as text, like
 * `scripts/packaging.test.ts`, so that the test adds no YAML dependency and needs no Docker; the
 * real tools run at the gate (design D8).
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

const WORKFLOW = '.github/workflows/server-image.yml'

/** The lines of a block opened by `key:` at `indent` spaces, without the key's own line. */
function block(text: string, key: string, indent = 0): string {
	const lines = text.split('\n')
	const pad = ' '.repeat(indent)
	const start = lines.findIndex((line) => line.startsWith(`${pad}${key}:`))
	if (start === -1) return ''
	const rest = lines.slice(start + 1)
	const end = rest.findIndex(
		(line) => line.trim().length > 0 && !line.trim().startsWith('#') && !line.startsWith(`${pad} `),
	)
	return (end === -1 ? rest : rest.slice(0, end)).join('\n')
}

/** The keys directly under a block, at `indent` spaces. */
function keys(blockText: string, indent: number): string[] {
	const pad = ' '.repeat(indent)
	return blockText
		.split('\n')
		.filter((line) => line.startsWith(pad) && /^\S/.test(line.slice(indent)))
		.filter((line) => !line.trim().startsWith('#'))
		.map((line) => line.trim().replace(/:.*$/, ''))
}

describe('The server image is published only by hand or by a server tag', () => {
	it('The workflow starts only by hand or on a server tag', () => {
		const workflow = read(WORKFLOW)
		const on = block(workflow, 'on')
		expect(keys(on, 2)).toEqual(['workflow_dispatch', 'push'])
		const dispatch = block(on, 'workflow_dispatch', 2)
		expect(keys(block(dispatch, 'inputs', 4), 6)).toEqual(['version'])
		expect(block(block(dispatch, 'inputs', 4), 'version', 6)).toMatch(/^ {8}required: true$/m)
		const push = block(on, 'push', 2)
		expect(keys(push, 4)).toEqual(['tags'])
		expect(block(push, 'tags', 4).trim()).toBe('- "server-v*"')
		expect(workflow).not.toMatch(/pull_request|branches:|schedule:|workflow_run/)
	})
})
