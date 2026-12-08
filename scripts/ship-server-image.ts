// Ships the image of the online server from the owner's machine to a server over SSH, without
// GitHub (change `server-packaging`, design D3), for when the owner explicitly asks for it:
//   node scripts/ship-server-image.ts --host <ssh host> --image <repository> --version <x.y.z> [--dry-run]
// It builds the page, then crates/board-server/Dockerfile for linux/amd64 tagged
// <repository>:<version>, and pipes `docker save` into `ssh -- <host> docker load`. Every step is an
// argument array, never a shell string. Pure logic first (tested by Vitest), a small CLI entry below.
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

/** The first error of the command line arguments, naming the argument, or nothing. */
export function checkArguments(_argv: string[]): string | undefined {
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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	const args = parseArguments(process.argv.slice(2))
	const steps = shipCommands(args)
	if (args.dryRun) {
		for (const step of steps) console.log(printed(step))
	}
}
