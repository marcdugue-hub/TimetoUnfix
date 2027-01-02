// Ships the image of the online server from the owner's machine to a server over SSH, without
// GitHub (change `server-packaging`, design D3), for when the owner explicitly asks for it:
//   node tooling/scripts/ship-server-image.ts --host <ssh host> --image <repository> --version <x.y.z> [--dry-run]
// It builds the page, then crates/board-server/Dockerfile for linux/amd64 tagged
// <repository>:<version>, and pipes `docker save` into `ssh -- <host> docker load`. Every step is an
// argument array, never a shell string. Pure logic first (tested by Vitest), a small CLI entry below.
import { spawn, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

/** One step: an argument array, or a pipe of two argument arrays. */
export type Step = string[] | { pipe: [string[], string[]] }

export interface ShipArguments {
	host: string
	image: string
	version: string
}

/** The steps of a shipment, in order. */
export function shipCommands({ host, image, version }: ShipArguments): Step[] {
	const tag = `${image}:${version}`
	return [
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
		// `--` ends the options of ssh; the remote command is the fixed `docker load`.
		{
			pipe: [
				['docker', 'save', tag],
				['ssh', '--', host, 'docker', 'load'],
			],
		},
	]
}

/** The formats of the values (design D3): a host can never start with `-`, an image has no tag. */
const FORMATS: Record<string, RegExp> = {
	'--host': /^(?:[a-z_][a-z0-9_-]*@)?[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/,
	'--image': /^[a-z0-9]+(?:[._-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)*$/,
	'--version': /^[0-9]+\.[0-9]+\.[0-9]+$/,
}

/** The first error of the command line arguments, naming the argument, or nothing. */
export function checkArguments(argv: string[]): string | undefined {
	const seen = new Set<string>()
	for (let i = 0; i < argv.length; i++) {
		const flag = argv[i] ?? ''
		if (flag === '--dry-run') continue
		const format = FORMATS[flag]
		if (!format) return `Unknown argument ${flag}`
		const value = argv[i + 1]
		if (value === undefined || !format.test(value)) return `${flag}: wrong or missing value`
		seen.add(flag)
		i++
	}
	for (const flag of Object.keys(FORMATS)) {
		if (!seen.has(flag)) return `${flag} is required`
	}
	return undefined
}

/** The value following each `--<name>` flag of `argv`, and whether `--dry-run` is there. */
function parseArguments(argv: string[]): ShipArguments & { dryRun: boolean } {
	const value = (flag: string) => {
		const index = argv.indexOf(flag)
		return index === -1 ? '' : (argv[index + 1] ?? '')
	}
	return {
		host: value('--host'),
		image: value('--image'),
		version: value('--version'),
		dryRun: argv.includes('--dry-run'),
	}
}

/** A step as the dry run prints it: arrays joined by spaces, the pipe shown as ` | `. */
function printed(step: Step): string {
	return Array.isArray(step) ? step.join(' ') : step.pipe.map((side) => side.join(' ')).join(' | ')
}

/** Runs one step with an argument array, no shell; true when every process exited with 0. */
async function run(step: Step): Promise<boolean> {
	if (Array.isArray(step)) {
		const [command = '', ...args] = step
		return spawnSync(command, args, { stdio: 'inherit' }).status === 0
	}
	const [[saveCommand = '', ...saveArgs], [sshCommand = '', ...sshArgs]] = step.pipe
	const save = spawn(saveCommand, saveArgs, { stdio: ['ignore', 'pipe', 'inherit'] })
	const ssh = spawn(sshCommand, sshArgs, { stdio: ['pipe', 'inherit', 'inherit'] })
	save.stdout.pipe(ssh.stdin)
	const exited = (child: ReturnType<typeof spawn>) =>
		new Promise<number | null>((done) => {
			child.on('error', () => done(1))
			child.on('close', (code) => done(code))
		})
	const [saved, loaded] = await Promise.all([exited(save), exited(ssh)])
	return saved === 0 && loaded === 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	const argv = process.argv.slice(2)
	const error = checkArguments(argv)
	if (error) {
		console.error(error)
		console.error(
			'Usage: node tooling/scripts/ship-server-image.ts --host <ssh host> --image <repository> --version <x.y.z> [--dry-run]',
		)
		process.exit(1)
	}
	const args = parseArguments(argv)
	const steps = shipCommands(args)
	if (args.dryRun) {
		for (const step of steps) console.log(printed(step))
	} else {
		for (const step of steps) {
			console.log(`> ${printed(step)}`)
			if (!(await run(step))) {
				console.error(`Failed: ${printed(step)}`)
				process.exit(1)
			}
		}
		console.log(
			`Loaded ${args.image}:${args.version} on ${args.host}: set this tag in compose.yml there, then docker compose up -d`,
		)
	}
}
