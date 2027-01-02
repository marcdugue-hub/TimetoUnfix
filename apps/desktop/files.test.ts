import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { type FsLike, realFs, withExportExtension, withExtension, writeAtomic } from './files'

describe('withExtension', () => {
	it('adds .ttufx to a name that has none', () => {
		expect(withExtension('/home/me/plan')).toBe('/home/me/plan.ttufx')
		expect(withExtension('plan')).toBe('plan.ttufx')
	})

	it('keeps a name that has the extension, in any case', () => {
		expect(withExtension('/home/me/plan.ttufx')).toBe('/home/me/plan.ttufx')
		expect(withExtension('/home/me/plan.TTUFX')).toBe('/home/me/plan.TTUFX')
		expect(withExtension('/home/me/plan.TtUfX')).toBe('/home/me/plan.TtUfX')
	})

	it('adds it after another extension, and only to the name', () => {
		expect(withExtension('/home/me/plan.txt')).toBe('/home/me/plan.txt.ttufx')
		expect(withExtension('/home/me.ttufx/plan')).toBe('/home/me.ttufx/plan.ttufx')
	})

	it('does not double the dot', () => {
		expect(withExtension('/home/me/plan.')).toBe('/home/me/plan.ttufx')
	})
})

describe('withExportExtension', () => {
	it('adds the extension of the format to a name that has none', () => {
		expect(withExportExtension('/home/me/slide', 'png')).toBe('/home/me/slide.png')
		expect(withExportExtension('slide', 'svg')).toBe('slide.svg')
	})

	it('keeps a name that has it, in any case', () => {
		expect(withExportExtension('/home/me/slide.png', 'png')).toBe('/home/me/slide.png')
		expect(withExportExtension('/home/me/slide.SVG', 'svg')).toBe('/home/me/slide.SVG')
	})

	it('adds it after another extension, and does not double the dot', () => {
		expect(withExportExtension('/home/me/slide.svg', 'png')).toBe('/home/me/slide.svg.png')
		expect(withExportExtension('/home/me/slide.', 'svg')).toBe('/home/me/slide.svg')
	})
})

/** A file system in memory that records its calls and can fail at one of them. */
function memoryFs(
	files: Record<string, { data: Uint8Array; mode: number }>,
	failAt?: 'writeFile' | 'chmod' | 'rename',
) {
	const calls: string[] = []
	const fs: FsLike = {
		async stat(path) {
			const f = files[path]
			if (!f) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
			return { mode: f.mode }
		},
		async writeFile(path, data) {
			calls.push(`writeFile ${path}`)
			if (failAt === 'writeFile') {
				files[path] = { data: data.slice(0, 1), mode: 0o600 }
				throw new Error('disk full')
			}
			files[path] = { data, mode: 0o600 }
		},
		async chmod(path, mode) {
			calls.push(`chmod ${path} ${mode.toString(8)}`)
			if (failAt === 'chmod') throw new Error('chmod refused')
			const f = files[path]
			if (f) f.mode = mode
		},
		async rename(from, to) {
			calls.push(`rename ${from} ${to}`)
			if (failAt === 'rename') throw new Error('EISDIR')
			const f = files[from]
			if (!f) throw new Error('ENOENT')
			files[to] = f
			delete files[from]
		},
		async rm(path) {
			calls.push(`rm ${path}`)
			delete files[path]
		},
	}
	return { fs, calls, files }
}

const BYTES = new Uint8Array([1, 2, 3])
const OLD = new Uint8Array([9, 9])

describe('writeAtomic', () => {
	it('writes a temporary file beside the target, then renames it over the target', async () => {
		const { fs, calls, files } = memoryFs({})
		await writeAtomic('/d/plan.ttufx', BYTES, fs, () => 'abc')
		const tmp = '/d/.plan.ttufx.abc.tmp'
		expect(calls).toEqual([`writeFile ${tmp}`, `rename ${tmp} /d/plan.ttufx`])
		expect(Object.keys(files)).toEqual(['/d/plan.ttufx'])
		expect(files['/d/plan.ttufx']?.data).toEqual(BYTES)
	})

	it('keeps the mode of the target', async () => {
		const { fs, files } = memoryFs({ '/d/plan.ttufx': { data: OLD, mode: 0o100664 } })
		await writeAtomic('/d/plan.ttufx', BYTES, fs, () => 'abc')
		expect(files['/d/plan.ttufx']?.mode).toBe(0o664)
	})

	it('removes the temporary file and keeps the target when the write fails', async () => {
		const { fs, files } = memoryFs({ '/d/plan.ttufx': { data: OLD, mode: 0o644 } }, 'writeFile')
		await expect(writeAtomic('/d/plan.ttufx', BYTES, fs, () => 'abc')).rejects.toThrow('disk full')
		expect(Object.keys(files)).toEqual(['/d/plan.ttufx'])
		expect(files['/d/plan.ttufx']?.data).toEqual(OLD)
	})

	it('removes the temporary file and keeps the target when the rename fails', async () => {
		const { fs, files } = memoryFs({ '/d/plan.ttufx': { data: OLD, mode: 0o644 } }, 'rename')
		await expect(writeAtomic('/d/plan.ttufx', BYTES, fs, () => 'abc')).rejects.toThrow('EISDIR')
		expect(Object.keys(files)).toEqual(['/d/plan.ttufx'])
		expect(files['/d/plan.ttufx']?.data).toEqual(OLD)
	})

	it('removes the temporary file when the mode cannot be kept', async () => {
		const { fs, files } = memoryFs({ '/d/plan.ttufx': { data: OLD, mode: 0o644 } }, 'chmod')
		await expect(writeAtomic('/d/plan.ttufx', BYTES, fs, () => 'abc')).rejects.toThrow()
		expect(Object.keys(files)).toEqual(['/d/plan.ttufx'])
		expect(files['/d/plan.ttufx']?.data).toEqual(OLD)
	})
})

describe('writeAtomic on the real file system', () => {
	const folder = () => mkdtempSync(join(tmpdir(), 'ttufx-files-'))

	it('writes a new file and leaves nothing else in the folder', async () => {
		const dir = folder()
		await writeAtomic(join(dir, 'plan.ttufx'), BYTES, realFs)
		expect([...readFileSync(join(dir, 'plan.ttufx'))]).toEqual([1, 2, 3])
		expect(readdirSync(dir)).toEqual(['plan.ttufx'])
	})

	it('replaces a file and keeps its mode', async () => {
		const dir = folder()
		const path = join(dir, 'plan.ttufx')
		writeFileSync(path, OLD, { mode: 0o640 })
		await writeAtomic(path, BYTES, realFs)
		expect([...readFileSync(path)]).toEqual([1, 2, 3])
		if (process.platform !== 'win32') expect(statSync(path).mode & 0o777).toBe(0o640)
		expect(readdirSync(dir)).toEqual(['plan.ttufx'])
	})

	it('fails in a folder that does not exist', async () => {
		await expect(
			writeAtomic(join(folder(), 'missing', 'plan.ttufx'), BYTES, realFs),
		).rejects.toThrow()
	})

	it('fails over a folder of the same name and leaves no temporary file', async () => {
		const dir = folder()
		mkdirSync(join(dir, 'plan.ttufx'))
		await expect(writeAtomic(join(dir, 'plan.ttufx'), BYTES, realFs)).rejects.toThrow()
		expect(readdirSync(dir)).toEqual(['plan.ttufx'])
	})
})

describe('A PDF is printed by the shell from the pages the page built', () => {
	it('Desktop: a PDF name without the extension gets it', () => {
		expect(withExportExtension('/home/me/slides', 'pdf')).toBe('/home/me/slides.pdf')
		expect(withExportExtension('/home/me/slides.PDF', 'pdf')).toBe('/home/me/slides.PDF')
	})
})
