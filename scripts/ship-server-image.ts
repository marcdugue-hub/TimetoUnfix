// Ships the image of the online server from the owner's machine to a server over SSH, without
// GitHub (change `server-packaging`, design D3). Not written yet.
import { pathToFileURL } from 'node:url'

/** One step: an argument array, or a pipe of two argument arrays. */
export type Step = string[] | { pipe: [string[], string[]] }

export interface ShipArguments {
	host: string
	image: string
	version: string
}

/** The steps of a shipment, in order. */
export function shipCommands(_args: ShipArguments): Step[] {
	return []
}

/** The first error of the command line arguments, naming the argument, or nothing. */
export function checkArguments(_argv: string[]): string | undefined {
	return undefined
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	// Nothing yet.
}
