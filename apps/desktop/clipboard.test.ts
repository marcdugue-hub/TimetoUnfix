import { describe, expect, it, vi } from 'vitest'
import { type ClipboardEntry, readClipboardItems } from './clipboard'
import { MAX_FILE_BYTES } from './ipc'

/** A blob that says it holds `size` bytes without allocating them, and records whether it was read. */
function sizedBlob(size: number, type: string) {
	const blob = new (class extends Blob {
		override get size() {
			return size
		}
	})([new Uint8Array([1, 2, 3])], { type })
	const arrayBuffer = vi.spyOn(blob, 'arrayBuffer')
	const text = vi.spyOn(blob, 'text')
	return { blob, arrayBuffer, text }
}

function entry(blobs: Record<string, Blob>): ClipboardEntry {
	return { types: Object.keys(blobs), getType: async (type) => blobs[type] }
}

describe('The menus use the clipboard of the system in the desktop app', () => {
	it('The shell passes on no item of the clipboard over the file limit', async () => {
		const big = sizedBlob(MAX_FILE_BYTES + 1, 'image/png')
		const read = await readClipboardItems([
			entry({ 'image/png': big.blob, 'text/plain': new Blob(['Plan'], { type: 'text/plain' }) }),
		])
		expect(read.text).toBe('Plan')
		expect(read.pictures).toEqual([])
		expect(big.arrayBuffer).not.toHaveBeenCalled()
	})

	it('The shell passes on no item of the clipboard over the file limit › the items together', async () => {
		const first = sizedBlob(MAX_FILE_BYTES / 2 + 1, 'image/png')
		const second = sizedBlob(MAX_FILE_BYTES / 2 + 1, 'image/jpeg')
		const read = await readClipboardItems([
			entry({ 'image/png': first.blob }),
			entry({ 'image/jpeg': second.blob }),
		])
		expect(read.pictures.map((picture) => picture.type)).toEqual(['image/png'])
		expect(second.arrayBuffer).not.toHaveBeenCalled()
	})
})
