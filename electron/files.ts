import { randomBytes } from 'node:crypto'
import { chmod, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'

/** The extension of a document, and the only one the dialogs offer. */
export const EXTENSION = '.ttufx'

/** A path chosen in a save dialog, with `.ttufx` added when the name does not end with it (any case). */
export function withExtension(path: string): string {
	if (path.toLowerCase().endsWith(EXTENSION)) return path
	return `${path.endsWith('.') ? path.slice(0, -1) : path}${EXTENSION}`
}

/** The formats an export is written in (spec `export`). */
export type ExportFormat = 'svg' | 'png' | 'pdf'

/**
 * A path chosen in the export dialog, with the extension of the format added when the name does not
 * end with it (any case) (spec `desktop-shell`, "Export uses the native save dialog of the shell").
 */
export function withExportExtension(path: string, format: ExportFormat): string {
	const extension = `.${format}`
	if (path.toLowerCase().endsWith(extension)) return path
	return `${path.endsWith('.') ? path.slice(0, -1) : path}${extension}`
}

/** The few calls of the file system that a write needs, so that a test can make one of them fail. */
export interface FsLike {
	stat(path: string): Promise<{ mode: number }>
	writeFile(path: string, data: Uint8Array): Promise<void>
	chmod(path: string, mode: number): Promise<void>
	rename(from: string, to: string): Promise<void>
	rm(path: string): Promise<void>
}

export const realFs: FsLike = {
	stat: (path) => stat(path),
	// `wx`: a temporary name that already exists is an error, never a file overwritten.
	writeFile: (path, data) => writeFile(path, data, { flag: 'wx' }),
	chmod,
	rename,
	rm: (path) => rm(path, { force: true }),
}

/**
 * Writes `bytes` to `path` so that a failure leaves the previous file as it was: the bytes go to a
 * temporary file in the same folder, which is renamed over the target. The temporary file is
 * removed on any failure. When the target exists its permissions are kept. The user's work is what
 * is at stake: a plain write that fails halfway would truncate it.
 */
export async function writeAtomic(
	path: string,
	bytes: Uint8Array,
	fs: FsLike = realFs,
	suffix: () => string = () => randomBytes(6).toString('hex'),
): Promise<void> {
	const temporary = join(dirname(path), `.${basename(path)}.${suffix()}.tmp`)
	let mode: number | undefined
	try {
		mode = (await fs.stat(path)).mode & 0o777
	} catch {
		// No target yet: the new file gets the default permissions.
	}
	try {
		await fs.writeFile(temporary, bytes)
		if (mode !== undefined) await fs.chmod(temporary, mode)
		await fs.rename(temporary, path)
	} catch (error) {
		await fs.rm(temporary).catch(() => undefined)
		throw error
	}
}
