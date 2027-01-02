import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

/**
 * The recent files of the user (spec `document-file`, "The host remembers the recent files"): the
 * shell's own memory, in the user data folder of the application, never in a document and never in
 * a `.ttufx` (decision 0018: the page holds no path). This module holds no Electron: the file
 * system is injected, so that every failure has a test.
 */

/** How many files the list keeps, most recent first. */
export const RECENT_LIMIT = 10

/** The version of the shape of the file. A file of another version reads as an empty list. */
export const RECENT_VERSION = 1

/** The few calls of the file system the list needs, so that a test can make one of them fail. */
export interface RecentFs {
	readFile(path: string): Promise<string>
	writeFile(path: string, text: string): Promise<void>
}

export const realRecentFs: RecentFs = {
	readFile: (path) => readFile(path, 'utf8'),
	writeFile: (path, text) => writeFile(path, text, 'utf8'),
}

/**
 * The list a previous session wrote: the paths it holds when the file is the one this version
 * writes, and an empty list for a missing, unreadable or malformed file. The application never
 * refuses to start because of this file.
 */
export async function readRecent(path: string, fs: RecentFs = realRecentFs): Promise<string[]> {
	try {
		return parseRecent(await fs.readFile(path))
	} catch {
		return []
	}
}

/** The list as the file holds it, or an empty list when the text is not one this version wrote. */
export function parseRecent(text: string): string[] {
	let value: unknown
	try {
		value = JSON.parse(text)
	} catch {
		return []
	}
	if (typeof value !== 'object' || value === null) return []
	const { version, files } = value as Record<string, unknown>
	if (version !== RECENT_VERSION || !Array.isArray(files)) return []
	if (!files.every((file): file is string => typeof file === 'string' && file.length > 0)) return []
	return files.map((file) => resolve(file))
}

/**
 * Writes the list. A failed write costs one entry, never an error to the user: the shell treats
 * this call as fire and forget.
 */
export async function writeRecent(
	path: string,
	files: readonly string[],
	fs: RecentFs = realRecentFs,
): Promise<void> {
	const text = JSON.stringify({ version: RECENT_VERSION, files }, null, '\t')
	await fs.writeFile(path, `${text}\n`).catch(() => undefined)
}

/**
 * The list with `path` first (spec `document-file`): the path is normalized, the list holds each
 * file once, and the ten newest are kept.
 */
export function pushRecent(files: readonly string[], path: string): string[] {
	const next = resolve(path)
	const kept = files.map((file) => resolve(file)).filter((file) => file !== next)
	return [next, ...kept].slice(0, RECENT_LIMIT)
}

/** The list without `path`: a file that no longer exists leaves it (spec `desktop-shell`). */
export function withoutRecent(files: readonly string[], path: string): string[] {
	const gone = resolve(path)
	return files.filter((file) => resolve(file) !== gone)
}
