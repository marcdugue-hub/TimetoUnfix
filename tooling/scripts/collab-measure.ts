// The measure of the collaboration spike (collab-spike, design D9): builds the Docker images of
// board-server and board-load, runs the server under the caps of decision 0101 (2 vCPU, 2 GB,
// read-only file system), samples its `docker stats` (about twice a second), and runs three
// phases: idle, one board with one participant, and 20 participants moving post-its. board-load
// runs in its own container on the network of the server's, so that the port proxy of Docker
// Desktop is not part of the latency. Prints the mean and the peak
// CPU and RAM of each phase, and what board-load printed. One-off: deleted with decision 0102
// unless it asks to keep it.
//   node tooling/scripts/collab-measure.ts [--no-build] [--idle 30] [--one 30] [--load 180]
//     [--clients 20] [--rate 20] [--delay-ms 0]
import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const IMAGE = 'ttufx-board-server:spike'
const LOAD_IMAGE = 'ttufx-board-load:spike'

function option(name: string, fallback: number): number {
	const i = process.argv.indexOf(`--${name}`)
	return i >= 0 ? Number(process.argv[i + 1]) : fallback
}

const idle = option('idle', 30)
const one = option('one', 30)
const load = option('load', 180)
const clients = option('clients', 20)
const rate = option('rate', 20)
const delayMs = option('delay-ms', 0)
const name = `ttufx-measure-${process.pid}`

interface Sample {
	phase: string
	cpu: number
	mib: number
}

const samples: Sample[] = []
let phase = 'start'

/** Mebibytes of a `docker stats` memory figure such as `3.2MiB` or `1.1GiB`. */
function mebibytes(text: string): number {
	const m = /([\d.]+)\s*([KMG]i?B|B)/.exec(text)
	if (!m) return Number.NaN
	const value = Number(m[1])
	const unit = m[2] ?? 'B'
	const factor = unit.startsWith('G')
		? 1024
		: unit.startsWith('M')
			? 1
			: unit.startsWith('K')
				? 1 / 1024
				: 1 / 1048576
	return value * factor
}

function sampler(): ChildProcess {
	const stats = spawn('docker', ['stats', '--format', '{{.CPUPerc}};{{.MemUsage}}', name])
	let rest = ''
	stats.stdout.on('data', (chunk: Buffer) => {
		rest += chunk.toString()
		const lines = rest.split('\n')
		rest = lines.pop() ?? ''
		for (const raw of lines) {
			// biome-ignore lint/suspicious/noControlCharactersInRegex: docker clears the screen
			const line = raw.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '').trim()
			const [cpu, mem] = line.split(';')
			if (!cpu || !mem) continue
			const sample = { phase, cpu: Number.parseFloat(cpu), mib: mebibytes(mem) }
			if (Number.isFinite(sample.cpu) && Number.isFinite(sample.mib)) samples.push(sample)
		}
	})
	return stats
}

function sleep(seconds: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, seconds * 1000))
}

/** Waits until the server logs that it listens. */
async function listening(): Promise<void> {
	for (let i = 0; i < 50; i++) {
		const logs = execFileSync('docker', ['logs', name], { encoding: 'utf8' })
		if (logs.includes('"event":"start"')) return
		await sleep(0.2)
	}
	throw new Error('board-server did not start')
}

/** Runs board-load in its own container on the network of the server's container. */
function boardLoad(args: string[]): Promise<string> {
	return new Promise((resolve, reject) => {
		const run = spawn('docker', [
			'run',
			'--rm',
			'--network',
			`container:${name}`,
			LOAD_IMAGE,
			...args,
			'--delay-ms',
			String(delayMs),
		])
		let out = ''
		run.stdout.on('data', (chunk: Buffer) => {
			out += chunk.toString()
		})
		run.stderr.on('data', (chunk: Buffer) => process.stderr.write(chunk))
		run.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(`board-load ${code}`))))
	})
}

function summary(of: string): string {
	const list = samples.filter((s) => s.phase === of)
	if (list.length === 0) return `${of}: no sample`
	const mean = (f: (s: Sample) => number) => list.reduce((a, s) => a + f(s), 0) / list.length
	const peak = (f: (s: Sample) => number) => Math.max(...list.map(f))
	return `${of}: ${list.length} samples, CPU mean ${mean((s) => s.cpu).toFixed(1)} % peak ${peak((s) => s.cpu).toFixed(1)} % (100 % = 1 vCPU), RAM mean ${mean((s) => s.mib).toFixed(1)} MiB peak ${peak((s) => s.mib).toFixed(1)} MiB`
}

/** The token of the guest link of `board`, made in the running container by `board-server link`. */
function guestLink(board: string): string {
	return execFileSync(
		'docker',
		['exec', name, 'board-server', 'link', '--config', '/data/board-server.toml', board, 'guest'],
		{ encoding: 'utf8' },
	).trim()
}

async function main(): Promise<void> {
	if (!process.argv.includes('--no-build')) {
		for (const [file, tag] of [
			['crates/board-server/Dockerfile', IMAGE],
			['crates/board-load/Dockerfile', LOAD_IMAGE],
		] as const)
			execFileSync('docker', ['build', '-f', file, '-t', tag, '.'], { cwd: root, stdio: 'inherit' })
	}
	execFileSync('docker', [
		'run',
		'-d',
		'--rm',
		'--read-only',
		'--cpus',
		'2',
		'--memory',
		'2g',
		'--name',
		name,
		IMAGE,
	])
	const stats = sampler()
	try {
		await listening()
		// The load joins as guests of a link: the image does not trust the address roles, and the
		// operator's command prints the token of a board's guest link (change guest-links, D7b).
		const url = 'ws://127.0.0.1:7171/board'
		const oneLink = guestLink('one')
		const loadLink = guestLink('load')
		phase = 'idle'
		await sleep(idle)
		phase = 'one board, 1 participant'
		const single = await boardLoad([
			'--url',
			`${url}/one?link=${oneLink}&name=load`,
			'--clients',
			'1',
			'--rate',
			String(rate),
			'--duration',
			String(one),
		])
		phase = `${clients} participants`
		const many = await boardLoad([
			'--url',
			`${url}/load?link=${loadLink}&name=load`,
			'--clients',
			String(clients),
			'--rate',
			String(rate),
			'--duration',
			String(load),
		])
		phase = 'end'
		console.log(`\nimage ${IMAGE}, caps --cpus 2 --memory 2g --read-only`)
		for (const p of ['idle', 'one board, 1 participant', `${clients} participants`])
			console.log(summary(p))
		console.log(`\nboard-load, one board, 1 participant:\n${single}`)
		console.log(`board-load, ${clients} participants:\n${many}`)
	} finally {
		stats.kill()
		execFileSync('docker', ['stop', name], { stdio: 'ignore' })
	}
}

await main()
