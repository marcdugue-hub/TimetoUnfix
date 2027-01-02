import { spawnSync } from 'node:child_process'
import {
	chmodSync,
	existsSync,
	lstatSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { shipCommands } from './ship-server-image.ts'

/**
 * The packaging of the online server (spec `server-packaging`): the image workflow, the ship
 * script, the deployment examples and the README. The files are read as text, like
 * `tooling/scripts/packaging.test.ts`, so that the test adds no YAML dependency and needs no Docker; the
 * real tools run at the gate (design D8).
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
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
		const match = /^(\s*)(- )?run:(.*)$/.exec(line)
		if (!match) return
		// The column of the `run` key: the body of a block goes on while it is indented deeper.
		const column = (match[1] ?? '').length + (match[2] ?? '').length
		const body = [match[3] ?? '']
		for (const next of lines.slice(i + 1)) {
			if (next.trim() !== '' && next.length - next.trimStart().length <= column) break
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

/** The script of the step named `name`, without its `run: |` line and dedented. */
function stepScript(workflow: string, name: string): string {
	const lines = (steps(workflow).find((text) => text.includes(`name: ${name}`)) ?? '').split('\n')
	const start = lines.findIndex((line) => /^ +run: \|$/.test(line))
	if (start === -1) return ''
	const runIndent = (lines[start] ?? '').length - (lines[start] ?? '').trimStart().length
	const rest = lines.slice(start + 1)
	const end = rest.findIndex(
		(line) => line.trim() !== '' && line.length - line.trimStart().length <= runIndent,
	)
	const body = end === -1 ? rest : rest.slice(0, end)
	const indent = Math.min(
		...body.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length),
	)
	return body.map((line) => line.slice(indent)).join('\n')
}

const CHECKED = 'ghcr.io/your-account/ttufx-board-server:1.2.3'

/** Runs the existing-version step with a fake `docker` that prints `output` and exits `status`. */
function versionCheck(output: string, status: number) {
	const script = stepScript(read(WORKFLOW), 'Refuse a version that already exists')
	expect(script).toContain('docker buildx imagetools inspect')
	const dir = mkdtempSync(join(tmpdir(), 'inspect-fake-'))
	writeFileSync(join(dir, 'output.txt'), output)
	const docker = join(dir, 'docker')
	writeFileSync(docker, `#!/bin/sh\ncat "${join(dir, 'output.txt')}" >&2\nexit ${status}\n`)
	chmodSync(docker, 0o755)
	const run = spawnSync('bash', ['-e', '-c', script], {
		encoding: 'utf8',
		env: { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH ?? ''}`, IMAGE: CHECKED },
	})
	return { status: run.status, output: `${run.stdout}${run.stderr}` }
}

describe('The server image is published only by hand or by a server tag', () => {
	it('The version check lets the push go on only after a not-found answer', () => {
		const existing = versionCheck(`Name: ${CHECKED}\nDigest: sha256:0\n`, 0)
		expect(existing.status).toBe(1)
		expect(existing.output).toContain('already exists')
		for (const answer of [
			`ERROR: ${CHECKED}: not found`,
			`ERROR: ${CHECKED}: MANIFEST_UNKNOWN: manifest unknown`,
		]) {
			expect(versionCheck(answer, 1).status, answer).toBe(0)
		}
	})
})

describe('The server image is published only by hand or by a server tag', () => {
	it('The version check stops the workflow when the registry cannot answer', () => {
		for (const answer of [
			'ERROR: failed to do request: Head "https://ghcr.io/v2/": dial tcp: lookup ghcr.io: no such host',
			'ERROR: unexpected status from HEAD request: 401 Unauthorized: unauthorized: authentication required',
			'ERROR: unexpected status from HEAD request: 429 Too Many Requests: toomanyrequests: retry later',
		]) {
			const check = versionCheck(answer, 1)
			expect(check.status, answer).not.toBe(0)
			expect(check.output, answer).toContain('could not check whether')
			expect(check.output, answer).toContain(answer)
		}
	})
})

const SHIP = ['tooling/scripts/ship-server-image.ts']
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

/**
 * A directory of fake `docker`, `ssh` and `npm` that append their name to the file `$SHIP_LOG`,
 * and the environment that puts it first on the path with its log.
 */
function fakes(): { env: Record<string, string>; log: () => string[]; dir: string } {
	const dir = mkdtempSync(join(tmpdir(), 'ship-fakes-'))
	for (const name of ['docker', 'ssh', 'npm']) {
		const path = join(dir, name)
		writeFileSync(path, `#!/bin/sh\necho ${name} >> "$SHIP_LOG"\n`)
		chmodSync(path, 0o755)
	}
	const logPath = join(dir, 'calls.log')
	return {
		dir,
		env: { PATH: `${dir}${delimiter}${process.env.PATH ?? ''}`, SHIP_LOG: logPath },
		log: () =>
			existsSync(logPath) ? readFileSync(logPath, 'utf8').split('\n').filter(Boolean) : [],
	}
}

describe('The owner ships the image from a Mac without GitHub', () => {
	it('A dry run runs nothing', () => {
		const fake = fakes()
		// The fakes record a call when one is made (a probe, in a log of its own).
		const probe = join(fake.dir, 'probe.log')
		spawnSync('docker', ['version'], { env: { ...process.env, ...fake.env, SHIP_LOG: probe } })
		expect(readFileSync(probe, 'utf8').trim()).toBe('docker')
		const run = ship(
			['--host', HOST, '--image', IMAGE, '--version', '1.2.3', '--dry-run'],
			fake.env,
		)
		expect(run.status).toBe(0)
		expect(fake.log()).toEqual([])
	})
})

describe('The owner ships the image from a Mac without GitHub', () => {
	it('The script refuses a missing host or a version that is not exact', () => {
		const valid = { '--host': HOST, '--image': IMAGE, '--version': '1.2.3' }
		const cases: [Record<string, string | undefined>, string][] = [
			[{ '--host': undefined }, '--host'],
			[{ '--host': '-oProxyCommand=x' }, '--host'],
			[{ '--image': 'Ghcr.io/x' }, '--image'],
			[{ '--image': 'a b' }, '--image'],
			[{ '--image': 'a:1' }, '--image'],
			[{ '--version': 'latest' }, '--version'],
		]
		for (const [change, named] of cases) {
			const fake = fakes()
			const args = Object.entries({ ...valid, ...change }).flatMap(([flag, value]) =>
				value === undefined ? [] : [flag, value],
			)
			const run = ship(args, fake.env)
			expect(run.status, args.join(' ')).toBe(1)
			expect(run.stderr, args.join(' ')).toContain(named)
			expect(fake.log(), args.join(' ')).toEqual([])
		}
		const fake = fakes()
		const unknown = ship(
			['--host', HOST, '--image', IMAGE, '--version', '1.2.3', '--force'],
			fake.env,
		)
		expect(unknown.status).toBe(1)
		expect(unknown.stderr).toContain('--force')
		expect(fake.log()).toEqual([])
	})
})

/** The service `board-server` of the compose example, and the whole file. */
function compose(): { file: string; service: string } {
	const file = read('deploy/compose.yml')
	return { file, service: block(block(file, 'services'), 'board-server', 2) }
}

/** The items of a list `key:` of the service, at 4 spaces, without quotes. */
function items(service: string, key: string): string[] {
	return block(service, key, 4)
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line.startsWith('- '))
		.map((line) => line.slice(2).replace(/^"(.*)"$/, '$1'))
}

describe('The compose example runs the server hardened', () => {
	it('The server is reachable only through the edge network', () => {
		const { file, service } = compose()
		expect(service).toMatch(/^ {4}image: /m)
		expect(service).not.toMatch(/^ {4}(ports|expose|network_mode):/m)
		expect(items(service, 'networks')).toEqual(['edge'])
		expect(block(block(file, 'networks'), 'edge', 2)).toMatch(/^ {4}external: true$/m)
	})

	it('The container runs with the least privileges', () => {
		const { service } = compose()
		expect(items(service, 'cap_drop')).toEqual(['ALL'])
		expect(service).not.toMatch(/^ {4}(cap_add|privileged):/m)
		expect(items(service, 'security_opt')).toEqual(['no-new-privileges:true'])
		expect(service).toMatch(/^ {4}read_only: true$/m)
		expect(items(service, 'tmpfs')).toEqual(['/tmp'])
	})

	it('The container restarts and stays within its limits', () => {
		const { file, service } = compose()
		expect(service).toMatch(/^ {4}restart: unless-stopped$/m)
		expect(service).toMatch(/^ {4}cpus: "?2(\.0)?"?$/m)
		expect(service).toMatch(/^ {4}mem_limit: "?2g"?$/m)
		expect(items(service, 'volumes')).toEqual(['ttufx-data:/data'])
		expect(keys(block(file, 'volumes'), 2)).toEqual(['ttufx-data'])
		expect(service).toMatch(/^ {4}image: \S+\/ttufx-board-server:[0-9]+\.[0-9]+\.[0-9]+$/m)
		expect(file).not.toMatch(/latest/)
	})
})

/** The body of the site block `name { ... }` of the Caddy example, or '' when there is none. */
function site(name: string): string {
	const lines = read('deploy/Caddyfile').split('\n')
	const start = lines.indexOf(`${name} {`)
	if (start === -1) return ''
	const end = lines.findIndex((line, i) => i > start && line === '}')
	return lines.slice(start + 1, end).join('\n')
}

/** The lines of a Caddy block that are directives, without comments and blank lines. */
const directives = (body: string) =>
	body
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line.length > 0 && !line.startsWith('#'))

describe('The Caddy example proxies the server', () => {
	it('The main site proxies the server and its WebSockets', () => {
		const main = directives(site('timetounfix.example.org'))
		expect(main.filter((line) => line.startsWith('reverse_proxy'))).toEqual([
			'reverse_proxy board-server:7171',
		])
		expect(main.filter((line) => /^(handle|handle_path|route|@)/.test(line))).toEqual([])
	})

	it('The short name redirects to the main site', () => {
		expect(directives(site('ttufx.example.org'))).toEqual([
			'redir https://timetounfix.example.org{uri} permanent',
		])
	})
})

/** The fields of `struct Config` in the server's configuration reader. */
function configFields(): string[] {
	const source = read('crates/board-server/src/config.rs')
	const body = source.slice(source.indexOf('pub struct Config {'))
	return body
		.slice(0, body.indexOf('\n}'))
		.split('\n')
		.map((line) => /^ {4}pub (\w+):/.exec(line)?.[1])
		.filter((field): field is string => field !== undefined)
}

describe('The example configuration documents every guard', () => {
	it('Every field of the configuration is documented', () => {
		const lines = read('deploy/board-server.toml').split('\n')
		const fields = configFields()
		expect(fields.length).toBeGreaterThan(30)
		const tables: Record<string, string[]> = {
			owners: ['[[owners]]'],
			providers: ['[providers.google]', '[providers.microsoft]'],
		}
		const documented = (pattern: (line: string) => boolean) => {
			const index = lines.findIndex(pattern)
			return index > 0 && (lines[index - 1] ?? '').startsWith('#')
		}
		const missing = fields.filter((field) => {
			const wanted = tables[field]
			if (wanted)
				return !wanted.every((table) =>
					documented((line) => line === table || line === `# ${table}`),
				)
			return !documented((line) => line.startsWith(`${field} =`) || line.startsWith(`# ${field} =`))
		})
		expect(missing).toEqual([])
	})
})

/** The files of the deployment that must hold placeholders only. */
const DEPLOYMENT_FILES = [
	'deploy/compose.yml',
	'deploy/Caddyfile',
	'deploy/board-server.toml',
	WORKFLOW,
	'tooling/scripts/ship-server-image.ts',
]
/** The public addresses of the registry and of the providers, the only real hosts allowed. */
const PUBLIC_HOSTS = ['ghcr.io', 'accounts.google.com', 'login.microsoftonline.com']
const EXAMPLE_DOMAIN = /(^|\.)example\.(org|com|test)$/
/** Documentation, loopback and unspecified addresses (RFC 5737, RFC 1122). */
const ALLOWED_IP = /^(127\.0\.0\.1|0\.0\.0\.0|192\.0\.2\.\d+|198\.51\.100\.\d+|203\.0\.113\.\d+)$/

describe('The deployment files hold no personal data and no secret', () => {
	it('Only placeholders in the deployment files', () => {
		const wrong: string[] = []
		for (const path of DEPLOYMENT_FILES) {
			const text = read(path)
			for (const [, domain = ''] of text.matchAll(/[\w.+-]+@((?:[\w-]+\.)+[a-z]{2,})/g)) {
				if (!EXAMPLE_DOMAIN.test(domain)) wrong.push(`${path}: e-mail domain ${domain}`)
			}
			for (const [host] of text.matchAll(
				/\b(?:[a-z0-9-]+\.)+(?:org|com|net|io|fr|de|eu|dev|app|cloud|info|me)\b/gi,
			)) {
				const lower = host.toLowerCase()
				if (!EXAMPLE_DOMAIN.test(lower) && !PUBLIC_HOSTS.includes(lower))
					wrong.push(`${path}: host ${host}`)
			}
			for (const [ip] of text.matchAll(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g)) {
				if (!ALLOWED_IP.test(ip)) wrong.push(`${path}: IP address ${ip}`)
			}
			for (const [, key, value = ''] of text.matchAll(
				/(client_id|client_secret)\s*=\s*"([^"]*)"/g,
			)) {
				if (!/^<[^<>]+>$/.test(value)) wrong.push(`${path}: ${key} ${value}`)
			}
		}
		expect(wrong).toEqual([])
		// The scan sees the providers' secrets (both providers are in the example configuration).
		expect(read('deploy/board-server.toml').match(/client_secret = "</g)).toHaveLength(2)
	})
})

describe('The README explains the deployment', () => {
	it('The README covers setup, upgrade and rollback', () => {
		const readme = read('README.md')
		const start = readme.indexOf('\n## Deploying the online server\n')
		expect(start).toBeGreaterThanOrEqual(0)
		const rest = readme.slice(start + 1)
		const next = rest.indexOf('\n## ')
		const section = next === -1 ? rest : rest.slice(0, next)
		for (const needed of [
			'/auth/google/callback',
			'/auth/microsoft/callback',
			'deploy/compose.yml',
			'deploy/Caddyfile',
			'deploy/board-server.toml',
			'/data/board-server.toml',
		]) {
			expect(section, needed).toContain(needed)
		}
		expect(section).toMatch(/^### Upgrade$/m)
		expect(section).toMatch(/^### Rollback$/m)
	})
})

/** The lines of the final stage of the image definition (after its last `FROM`). */
function finalStage(): string[] {
	const lines = read('crates/board-server/Dockerfile').split('\n')
	const last = lines.map((line) => /^FROM\s/i.test(line)).lastIndexOf(true)
	return lines.slice(last).filter((line) => line.trim() !== '' && !line.trim().startsWith('#'))
}

/** The uncommented value of `field = "<value>"` in a TOML text, if any. */
function tomlString(text: string, field: string): string | undefined {
	const line = text.split('\n').find((l) => l.startsWith(`${field} =`))
	return line ? /=\s*"([^"]*)"/.exec(line)?.[1] : undefined
}

describe('The image carries the versioned catalogue', () => {
	it('The image definition copies the catalogue', () => {
		const stage = finalStage()
		expect(stage).toContain('COPY assets/templates /srv/templates')
		for (const line of stage.filter((l) => /^COPY\b.*\btemplates\b/.test(l))) {
			const target = line.trim().split(/\s+/).at(-1) ?? ''
			expect(target, line).toBe('/srv/templates')
		}
		const configuration = read('crates/board-server/board-server.docker.toml')
		expect(tomlString(configuration, 'templates_dir')).toBe('/srv/templates')
	})

	it('The catalogue folder holds only templates and its README', () => {
		const dir = join(ROOT, 'assets/templates')
		expect(existsSync(dir), 'assets/templates/').toBe(true)
		const names = readdirSync(dir)
		expect(names).toContain('README.md')
		const wrong = names.filter((name) => {
			if (!lstatSync(join(dir, name)).isFile()) return true
			return name !== 'README.md' && !/^[a-z0-9][a-z0-9-]{0,63}\.ttufx$/.test(name)
		})
		expect(wrong).toEqual([])
	})
})

describe('The deployment examples name the catalogue', () => {
	it("The compose example keeps the image's catalogue", () => {
		const { service } = compose()
		const volumes = items(service, 'volumes')
		expect(volumes.length).toBeGreaterThan(0)
		const over = volumes.filter((volume) => {
			const target = volume.split(':')[1] ?? volume
			return target === '/srv/templates' || target.startsWith('/srv/templates/')
		})
		expect(over).toEqual([])
	})
})

describe('The README explains how the catalogue ships', () => {
	it('The README covers the catalogue', () => {
		const readme = read('README.md')
		const start = readme.indexOf('\n## Deploying the online server\n')
		expect(start).toBeGreaterThanOrEqual(0)
		const rest = readme.slice(start + 1)
		const next = rest.indexOf('\n## ')
		const section = next === -1 ? rest : rest.slice(0, next)
		const begin = section.indexOf('\n### Page templates\n')
		expect(begin, '### Page templates').toBeGreaterThanOrEqual(0)
		const after = section.slice(begin + 1)
		const end = after.indexOf('\n### ')
		const sub = end === -1 ? after : after.slice(0, end)
		for (const needed of [
			'assets/templates/',
			'/srv/templates',
			'templates_dir',
			'template-refused',
			'one page',
			'image version',
		]) {
			expect(sub, needed).toContain(needed)
		}
		expect(sub).toMatch(/roll(s|ed)? back/i)
	})
})

describe('The server image runs on a pinned distroless base', () => {
	it('The runtime base is distroless Debian 13 pinned by digest', () => {
		const froms = read('crates/board-server/Dockerfile')
			.split('\n')
			.filter((line) => line.startsWith('FROM '))
		expect(froms.at(-1)).toMatch(
			/^FROM gcr\.io\/distroless\/cc-debian13:nonroot@sha256:[0-9a-f]{64}$/,
		)
	})
})
