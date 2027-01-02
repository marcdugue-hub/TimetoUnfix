import { type HostImage, MAX_IMAGE_BYTES } from './index'

/**
 * Reads image files from the browser into what the page imports (spec `image-import`): the name
 * and the bytes of each. A file over the limit is answered without being read, and a file that
 * cannot be read as unreadable, neither of which stops the others. The same function serves the
 * file input of the web host and the drop of files on the board, in the browser and in Electron,
 * where a `File` never carries a path.
 */
export async function readImageFiles(files: readonly File[]): Promise<HostImage[]> {
	const images: HostImage[] = []
	for (const file of files) {
		if (file.size > MAX_IMAGE_BYTES) {
			images.push({ name: file.name, bytes: null, reason: 'tooLarge' })
			continue
		}
		try {
			images.push({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })
		} catch {
			images.push({ name: file.name, bytes: null, reason: 'unreadable' })
		}
	}
	return images
}
