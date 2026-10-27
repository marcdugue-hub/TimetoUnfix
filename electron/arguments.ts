import { resolve } from 'node:path'
import { EXTENSION } from './files'

/**
 * The document of a launch (spec `desktop-shell`, "The application receives the files of the
 * system"): the first argument of the command line that names a `.ttufx` file, whatever its case.
 * Switches, the executable, the main script of the shell and every other file are not documents.
 * A path the Windows shell quoted is unquoted. Pure, so that the rule is tested without Electron.
 */
export function fileFromArgs(argv: readonly string[], resolvedMain: string): string | undefined {
	const [executable, ...rest] = argv
	const is = (value: string, other: string) => resolve(value) === resolve(other)
	for (const raw of rest) {
		if (raw.startsWith('-')) continue
		const value = unquote(raw)
		if (value.length === 0) continue
		if (is(value, resolvedMain)) continue
		if (executable !== undefined && is(value, executable)) continue
		if (!value.toLowerCase().endsWith(EXTENSION)) continue
		return resolve(value)
	}
	return undefined
}

/** A path as a Windows shell may hand it: `"C:\My documents\plan.ttufx"` is a path. */
function unquote(value: string): string {
	const trimmed = value.trim()
	return trimmed.length > 1 && trimmed.startsWith('"') && trimmed.endsWith('"')
		? trimmed.slice(1, -1)
		: trimmed
}

/**
 * The files the system hands the application before it is ready (spec `desktop-shell`, "A file
 * handed before the start is opened once"): macOS can deliver an `open-file` event before the
 * application is ready, and some systems hand the file of a double click twice (the event and the
 * command line). The queue keeps each path once, in the order it arrived, and is drained once.
 */
export class PendingOpens {
	private readonly paths: string[] = []

	get size(): number {
		return this.paths.length
	}

	/** Queues a path; a path already waiting is not queued a second time. */
	add(path: string): void {
		const next = resolve(path)
		if (this.paths.includes(next)) return
		this.paths.push(next)
	}

	/** The paths that waited, in the order they arrived, and an empty queue. */
	drain(): string[] {
		const paths = [...this.paths]
		this.paths.length = 0
		return paths
	}
}
