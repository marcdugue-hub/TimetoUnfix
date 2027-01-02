import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * The servers that the e2e helpers spawn never outlive the process that started them, and
 * `stop()` removes the server's temporary directory (change `e2e-server-cleanup`, design D4).
 * No page: a child Node process (`tests/e2e/helpers/cleanup-child.ts`) plays the worker.
 */

let child: ChildProcess | undefined
let pids: number[] = []
let dirs: string[] = []

function alive(pid: number): boolean {
	try {
		process.kill(pid, 0)
		return true
	} catch {
		return false
	}
}

/** Starts the child, waits for `ready`, and reads the PIDs of the servers it spawned. */
async function startWorker(): Promise<{ worker: ChildProcess; servers: number[] }> {
	const worker = spawn(process.execPath, ['tests/e2e/helpers/cleanup-child.ts'], {
		stdio: ['pipe', 'pipe', 'inherit'],
	})
	child = worker
	await waitForLine(worker, 'ready')
	const servers = execFileSync('pgrep', ['-P', String(worker.pid)], { encoding: 'utf8' })
		.split('\n')
		.filter(Boolean)
		.map(Number)
	pids = servers
	expect(servers).toHaveLength(2)
	return { worker, servers }
}

function waitForLine(worker: ChildProcess, line: string): Promise<void> {
	return new Promise((resolve, reject) => {
		let output = ''
		const onData = (chunk: Buffer) => {
			output += chunk.toString()
			if (output.split('\n').includes(line)) {
				worker.stdout?.off('data', onData)
				resolve()
			}
		}
		worker.stdout?.on('data', onData)
		worker.once('exit', (code) => reject(new Error(`the worker ended (${code}) before ${line}`)))
	})
}

function ended(worker: ChildProcess): Promise<void> {
	return new Promise((resolve) => {
		if (worker.exitCode !== null || worker.signalCode !== null) return resolve()
		worker.once('exit', () => resolve())
	})
}

test.afterEach(() => {
	for (const pid of [...pids, ...(child?.pid ? [child.pid] : [])]) {
		if (alive(pid)) process.kill(pid, 'SIGKILL')
	}
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
	child = undefined
	pids = []
	dirs = []
})

test.describe('Spawned servers die with their worker', () => {
	test('A worker that exits leaves no server', async () => {
		const { worker, servers } = await startWorker()
		worker.stdin?.write('exit\n')
		await ended(worker)
		for (const pid of servers) await expect.poll(() => alive(pid), { timeout: 5_000 }).toBe(false)
	})

	test('A worker ended by an uncaught error leaves no server', async () => {
		const { worker, servers } = await startWorker()
		worker.stdin?.write('throw\n')
		await ended(worker)
		for (const pid of servers) await expect.poll(() => alive(pid), { timeout: 5_000 }).toBe(false)
	})

	test('A worker ended by SIGINT leaves no server', async () => {
		const { worker, servers } = await startWorker()
		worker.kill('SIGINT')
		await ended(worker)
		for (const pid of servers) await expect.poll(() => alive(pid), { timeout: 5_000 }).toBe(false)
	})

	test('A worker ended by SIGTERM leaves no server', async () => {
		const { worker, servers } = await startWorker()
		worker.kill('SIGTERM')
		await ended(worker)
		for (const pid of servers) await expect.poll(() => alive(pid), { timeout: 5_000 }).toBe(false)
	})
})

test.describe('Stopping a server removes its temporary directory', () => {
	test('Stop removes the server directory', async () => {
		const { worker, servers } = await startWorker()
		const serverPid = servers.find((pid) =>
			execFileSync('ps', ['-o', 'args=', '-p', String(pid)], { encoding: 'utf8' }).includes(
				'--config',
			),
		)
		expect(serverPid).toBeDefined()
		const args = execFileSync('ps', ['-o', 'args=', '-p', String(serverPid)], {
			encoding: 'utf8',
		})
		const config = args.trim().split(/\s+/).at(-1) ?? ''
		const dir = dirname(config)
		dirs = [dir]
		expect(existsSync(dir)).toBe(true)
		const stopped = waitForLine(worker, 'stopped')
		worker.stdin?.write('stop\n')
		await stopped
		expect(alive(serverPid ?? 0)).toBe(false)
		expect(existsSync(dir)).toBe(false)
	})
})
