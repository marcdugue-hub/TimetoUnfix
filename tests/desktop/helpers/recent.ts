import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * The file the shell keeps the recent files in, in the user data folder of the application (spec
 * `document-file`, "The host remembers the recent files"; decision 0043). A test reads it the way
 * any other tool would; the page never sees it.
 */
export const RECENT_FILE = 'recent-files.json'

/** The list as the shell wrote it, or `null` while the file does not exist yet. */
export async function recentFiles(userData: string): Promise<string[] | null> {
	try {
		const value: unknown = JSON.parse(await readFile(join(userData, RECENT_FILE), 'utf8'))
		const files = (value as { files?: unknown }).files
		return Array.isArray(files) ? files.map(String) : []
	} catch {
		return null
	}
}
