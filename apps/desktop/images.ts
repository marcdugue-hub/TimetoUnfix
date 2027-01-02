import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'

/**
 * The largest image the shell reads into memory, 20 MiB (spec `desktop-shell`, "Import image uses
 * the native open dialog of the shell"). The core and the page hold the same number
 * (`apps/editor/src/limits.test.ts` pins the three), and the shell repeats it because it never imports `apps/editor/src/`.
 */
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024

/** The extensions the Import image dialog offers: JPEG, PNG and SVG. */
export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'svg']

/** An image as the page gets it: a file name alone and bytes, or why there are none. Never a path. */
export interface ImageFile {
	name: string
	bytes: Uint8Array | null
	reason?: 'tooLarge' | 'unreadable'
}

/** The two calls of the file system that reading an image needs, so that a test can fake them. */
export interface ImageFs {
	stat(path: string): Promise<{ size: number }>
	readFile(path: string): Promise<Uint8Array>
}

export const realImageFs: ImageFs = {
	stat: (path) => stat(path),
	readFile: (path) => readFile(path),
}

/**
 * Reads the files the dialog answered, one by one. A file over the limit is not read: it is
 * answered with its name and `tooLarge`. A file that cannot be read is answered with `unreadable`
 * and does not stop the others.
 */
export async function readImages(paths: string[], fs: ImageFs = realImageFs): Promise<ImageFile[]> {
	const files: ImageFile[] = []
	for (const path of paths) {
		const name = basename(path.replaceAll('\\', '/'))
		try {
			if ((await fs.stat(path)).size > MAX_IMAGE_BYTES) {
				files.push({ name, bytes: null, reason: 'tooLarge' })
				continue
			}
			const bytes = new Uint8Array(await fs.readFile(path))
			// A file that grew between the check and the read is as large as the check said.
			files.push(
				bytes.byteLength > MAX_IMAGE_BYTES
					? { name, bytes: null, reason: 'tooLarge' }
					: { name, bytes },
			)
		} catch {
			files.push({ name, bytes: null, reason: 'unreadable' })
		}
	}
	return files
}
