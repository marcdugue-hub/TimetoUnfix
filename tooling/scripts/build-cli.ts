// Builds the command line `ttufx` (crates/board-cli) in release for the local machine, or on
// macOS for the other architecture, and copies it where electron-builder takes it as an extra
// resource: temp/target/cli/<os>-<arch>/ttufx (ttufx.exe on Windows), <os> and <arch> as
// electron-builder names them (change `agent-cli`, design D11). `npm run package` expects it.
//   node tooling/scripts/build-cli.ts [--arch x64|arm64]
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))

/** The Rust targets of the two macOS architectures. */
const MAC_TRIPLES: Record<string, string> = {
	arm64: 'aarch64-apple-darwin',
	x64: 'x86_64-apple-darwin',
}

export interface CliBuild {
	/** The `--target` of cargo, when the architecture is not the machine's. */
	triple?: string
	/** The binary cargo writes, relative to the root. */
	from: string
	/** Where electron-builder takes it, relative to the root. */
	to: string
}

/** What to build and where to copy it, for a system, the machine's architecture and the asked one. */
export function cliBuild(platform: NodeJS.Platform, machine: string, arch = machine): CliBuild {
	const os = platform === 'darwin' ? 'mac' : platform === 'win32' ? 'win' : 'linux'
	const file = platform === 'win32' ? 'ttufx.exe' : 'ttufx'
	let triple: string | undefined
	if (arch !== machine) {
		triple = platform === 'darwin' ? MAC_TRIPLES[arch] : undefined
		if (!triple) throw new Error(`cannot build ttufx for ${arch} on ${platform} ${machine}`)
	}
	const from = join('temp', 'target', ...(triple ? [triple] : []), 'release', file)
	return { triple, from, to: join('temp', 'target', 'cli', `${os}-${arch}`, file) }
}

function main(args: string[]): void {
	const at = args.indexOf('--arch')
	const arch = at === -1 ? process.arch : args[at + 1]
	if (!arch || !['x64', 'arm64'].includes(arch))
		throw new Error('usage: build-cli.ts [--arch x64|arm64]')
	const build = cliBuild(process.platform, process.arch, arch)
	const cargo = ['tooling/scripts/cargo.sh', 'build', '--release', '-p', 'board-cli']
	if (build.triple) cargo.push('--target', build.triple)
	execFileSync('bash', cargo, { cwd: ROOT, stdio: 'inherit' })
	mkdirSync(dirname(join(ROOT, build.to)), { recursive: true })
	copyFileSync(join(ROOT, build.from), join(ROOT, build.to))
	console.log(`ttufx: ${build.to}`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2))
