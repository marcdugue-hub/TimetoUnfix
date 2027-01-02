import { describe, expect, it } from 'vitest'
import { IMAGE_EXTENSIONS, type ImageFs, MAX_IMAGE_BYTES, readImages } from './images'

function fakeFs(files: Record<string, number | 'missing' | 'unreadable'>): ImageFs & {
	reads: string[]
} {
	const reads: string[] = []
	return {
		reads,
		stat: async (path) => {
			const f = files[path]
			if (f === undefined || f === 'missing') throw new Error('ENOENT')
			return { size: f === 'unreadable' ? 10 : f }
		},
		readFile: async (path) => {
			reads.push(path)
			if (files[path] === 'unreadable') throw new Error('EACCES')
			return new Uint8Array(files[path] as number).fill(7)
		},
	}
}

describe('The images the shell reads', () => {
	it('limits a file to 20 MiB, the same number as the page and the core', () => {
		expect(MAX_IMAGE_BYTES).toBe(20_971_520)
	})

	it('offers the four extensions of the dialog', () => {
		expect(IMAGE_EXTENSIONS).toEqual(['jpg', 'jpeg', 'png', 'svg'])
	})

	it('answers the name alone and the bytes, never a path', async () => {
		const fs = fakeFs({ '/home/ada/secret folder/photo.png': 3 })
		const [file, ...rest] = await readImages(['/home/ada/secret folder/photo.png'], fs)
		expect(rest).toEqual([])
		expect(file?.name).toBe('photo.png')
		expect(file?.bytes).toEqual(new Uint8Array([7, 7, 7]))
		expect(JSON.stringify(file)).not.toContain('secret')
		expect(Object.keys(file ?? {}).sort()).toEqual(['bytes', 'name'])
	})

	it('also strips a Windows path to the name', async () => {
		const fs = fakeFs({ 'C:\\Users\\ada\\pic.jpg': 1 })
		const [file] = await readImages(['C:\\Users\\ada\\pic.jpg'], fs)
		expect(file?.name).toMatch(/pic\.jpg$/)
		expect(file?.name).not.toContain('Users')
	})

	it('does not read a file over the limit, to the byte', async () => {
		const fs = fakeFs({ '/a/big.png': MAX_IMAGE_BYTES + 1, '/a/edge.png': MAX_IMAGE_BYTES })
		const [big, edge] = await readImages(['/a/big.png', '/a/edge.png'], fs)
		expect(big).toEqual({ name: 'big.png', bytes: null, reason: 'tooLarge' })
		expect(edge?.bytes?.byteLength).toBe(MAX_IMAGE_BYTES)
		expect(fs.reads).toEqual(['/a/edge.png'])
	})

	it('reports a file that cannot be read and goes on with the others', async () => {
		const fs = fakeFs({ '/a/gone.png': 'missing', '/a/locked.png': 'unreadable', '/a/ok.png': 2 })
		const files = await readImages(['/a/gone.png', '/a/locked.png', '/a/ok.png'], fs)
		expect(files.map((f) => [f.name, f.reason])).toEqual([
			['gone.png', 'unreadable'],
			['locked.png', 'unreadable'],
			['ok.png', undefined],
		])
		expect(files[0]?.bytes).toBeNull()
		expect(files[2]?.bytes?.byteLength).toBe(2)
	})
})
