import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { shipCommands } from './ship-server-image.ts'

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

/** The steps of the jobs of a workflow, each as its text, in order. */
function steps(workflow: string): string[] {
	const result: string[] = []
	for (const line of block(workflow, 'jobs').split('\n')) {
		if (/^ {6}- /.test(line)) result.push(line)
		else if (result.length > 0 && (line.startsWith('        ') || line.trim() === ''))
			result[result.length - 1] += `\n${line}`
	}
	return result
}

/** The scripts of the `run:` keys of a workflow, inline or as a block. */
function runScripts(workflow: string): string[] {
	const lines = workflow.split('\n')
	const scripts: string[] = []
	lines.forEach((line, i) => {
		const match = /^(\s*)(?:- )?run:(.*)$/.exec(line)
		if (!match) return
		const indent = (match[1] ?? '').length
		const body = [match[2] ?? '']
		for (const next of lines.slice(i + 1)) {
			if (next.trim() !== '' && next.length - next.trimStart().length <= indent + 2) break
			body.push(next)
		}
		scripts.push(body.join('\n'))
	})
	return scripts
}

const VERSION_PATTERN = '^[0-9]+\\.[0-9]+\\.[0-9]+$'

describe('The server image is published only by hand or by a server tag', () => {
	it('The image is built for linux/amd64 from the existing image definition', () => {
		const all = steps(read(WORKFLOW))
		const build = all.findIndex((step) => /run: npm run build$/m.test(step))
		const push = all.findIndex((step) => step.includes('uses: docker/build-push-action@v'))
		expect(build).toBeGreaterThanOrEqual(0)
		expect(push).toBeGreaterThan(build)
		const pushStep = all[push] ?? ''
		expect(pushStep).toMatch(/^ +file: crates\/board-server\/Dockerfile$/m)
		expect(pushStep).toMatch(/^ +context: \.$/m)
		expect(pushStep).toMatch(/^ +platforms: linux\/amd64$/m)
		expect(pushStep).toMatch(/^ +push: true$/m)
		expect(pushStep).toMatch(/^ +tags: ghcr\.io\//m)
		const login = all.find((step) => step.includes('uses: docker/login-action@v')) ?? ''
		expect(login).toMatch(/^ +registry: ghcr\.io$/m)
	})

	it('The image carries its exact version only', () => {
		const workflow = read(WORKFLOW)
		const all = steps(workflow)
		const version = all.find((step) => step.includes(VERSION_PATTERN)) ?? ''
		expect(version).toMatch(/REF_NAME#server-v/)
		expect(version).toMatch(/VERSION_INPUT/)
		const push = all.findIndex((step) => step.includes('uses: docker/build-push-action@v'))
		const tags = (all[push] ?? '').split('\n').filter((line) => /^ +tags:/.test(line))
		expect(tags).toEqual([
			// biome-ignore lint/suspicious/noTemplateCurlyInString: a GitHub Actions expression
			'          tags: ghcr.io/${{ steps.version.outputs.owner }}/ttufx-board-server:${{ steps.version.outputs.version }}',
		])
		expect(workflow).not.toMatch(/:latest\b|docker\/metadata-action/)
		const exists = all.findIndex((step) => step.includes('docker buildx imagetools inspect'))
		expect(exists).toBeGreaterThanOrEqual(0)
		expect(exists).toBeLessThan(push)
		expect(all[exists]).toMatch(/exit 1/)
	})

	it('The workflow holds the least permissions and no injectable expression', () => {
		const workflow = read(WORKFLOW)
		const permissions = block(workflow, 'permissions')
		expect(
			permissions
				.split('\n')
				.map((line) => line.trim())
				.filter(Boolean),
		).toEqual(['contents: read', 'packages: write'])
		expect(workflow.match(/^ +permissions:/gm)).toBeNull()
		const checkout = steps(workflow).find((step) => step.includes('uses: actions/checkout@v')) ?? ''
		expect(checkout).toMatch(/^ +persist-credentials: false$/m)
		for (const script of runScripts(workflow)) {
			expect(script).not.toMatch(/\$\{\{[^}]*(inputs\.|github\.ref_name|github\.repository_owner)/)
		}
	})
})

const SHIP = ['scripts/ship-server-image.ts']
const HOST = 'deploy@server.example.org'
const IMAGE = 'ghcr.io/your-account/ttufx-board-server'

/** Runs the ship script with `args` from the repository root, `env` added to the environment. */
function ship(args: string[], env: Record<string, string> = {}) {
	return spawnSync(process.execPath, [...SHIP, ...args], {
		cwd: ROOT,
		encoding: 'utf8',
		env: { ...process.env, ...env },
	})
}

describe('The owner ships the image from a Mac without GitHub', () => {
	it('A dry run prints the build and the transfer', () => {
		const tag = `${IMAGE}:1.2.3`
		expect(shipCommands({ host: HOST, image: IMAGE, version: '1.2.3' })).toEqual([
			['npm', 'run', 'build'],
			[
				'docker',
				'buildx',
				'build',
				'--platform',
				'linux/amd64',
				'-f',
				'crates/board-server/Dockerfile',
				'-t',
				tag,
				'--load',
				'.',
			],
			{
				pipe: [
					['docker', 'save', tag],
					['ssh', '--', HOST, 'docker', 'load'],
				],
			},
		])
		const run = ship(['--host', HOST, '--image', IMAGE, '--version', '1.2.3', '--dry-run'])
		expect(run.status).toBe(0)
		const printed = run.stdout.split('\n').filter((line) => line.trim().length > 0)
		expect(printed.slice(0, 3)).toEqual([
			'npm run build',
			`docker buildx build --platform linux/amd64 -f crates/board-server/Dockerfile -t ${tag} --load .`,
			`docker save ${tag} | ssh -- ${HOST} docker load`,
		])
	})
})
