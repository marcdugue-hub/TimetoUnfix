import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
	pushRecent,
	RECENT_LIMIT,
	type RecentFs,
	readRecent,
	withoutRecent,
	writeRecent,
} from './recent'

/** A file system whose answers the test chooses, so that every failure has a case. */
function memoryFs(initial?: string) {
	const written: { path: string; text: string }[] = []
	const fs: RecentFs = {
		readFile: async () => {
			if (initial === undefined) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
			return initial
		},
		writeFile: async (path, text) => {
			written.push({ path, text })
		},
	}
	return { fs, written }
}

const FILE = '/data/recent-files.json'
const json = (files: unknown, version: unknown = 1) => JSON.stringify({ version, files })

describe('The recent files of the user', () => {
	it('reads the list a previous session wrote', async () => {
		const { fs } = memoryFs(json(['/d/a.ttufx', '/d/b.ttufx']))
		expect(await readRecent(FILE, fs)).toEqual(['/d/a.ttufx', '/d/b.ttufx'])
	})

	it('reads a missing file as an empty list', async () => {
		const { fs } = memoryFs(undefined)
		expect(await readRecent(FILE, fs)).toEqual([])
	})

	it('reads a file it cannot read as an empty list', async () => {
		const fs: RecentFs = {
			readFile: async () => {
				throw Object.assign(new Error('EACCES'), { code: 'EACCES' })
			},
			writeFile: async () => undefined,
		}
		expect(await readRecent(FILE, fs)).toEqual([])
	})

	it('reads a malformed file as an empty list', async () => {
		for (const text of [
			'',
			'not json',
			'{}',
			'null',
			'[]',
			json('nope'),
			json([1, 2, 3]),
			json([{ path: '/d/a.ttufx' }]),
			json(['/d/a.ttufx'], 2),
			json(['/d/a.ttufx'], '1'),
		]) {
			const { fs } = memoryFs(text)
			expect(await readRecent(FILE, fs), text).toEqual([])
		}
	})

	it('writes the list in the shape of the version it reads', async () => {
		const { fs, written } = memoryFs()
		await writeRecent(FILE, ['/d/a.ttufx'], fs)
		expect(written).toHaveLength(1)
		expect(written[0]?.path).toBe(FILE)
		expect(JSON.parse(written[0]?.text ?? '')).toEqual({ version: 1, files: ['/d/a.ttufx'] })
	})

	it('swallows a write that fails, so that it never stops the application', async () => {
		const fs: RecentFs = {
			readFile: async () => '',
			writeFile: async () => {
				throw new Error('EROFS')
			},
		}
		await expect(writeRecent(FILE, ['/d/a.ttufx'], fs)).resolves.toBeUndefined()
	})
})

describe('A file the application opens or writes goes to the top of the list', () => {
	it('puts a new file first', () => {
		expect(pushRecent(['/d/a.ttufx'], '/d/b.ttufx')).toEqual(['/d/b.ttufx', '/d/a.ttufx'])
	})

	it('moves a file already in the list to the top, without a second copy', () => {
		expect(pushRecent(['/d/a.ttufx', '/d/b.ttufx', '/d/c.ttufx'], '/d/c.ttufx')).toEqual([
			'/d/c.ttufx',
			'/d/a.ttufx',
			'/d/b.ttufx',
		])
	})

	it('normalizes a path, so that two spellings of one file are one entry', () => {
		const list = pushRecent(['/d/a.ttufx', '/d/b.ttufx'], '/d/sub/../a.ttufx')
		expect(list).toEqual([resolve('/d/a.ttufx'), '/d/b.ttufx'])
	})

	it('keeps the ten latest files and drops the oldest', () => {
		const files = Array.from({ length: RECENT_LIMIT }, (_, i) => `/d/${i}.ttufx`)
		const list = pushRecent(files, '/d/new.ttufx')
		expect(list).toHaveLength(RECENT_LIMIT)
		expect(list[0]).toBe('/d/new.ttufx')
		// The list is most recent first: the last of it is the oldest file, which goes.
		expect(list).not.toContain(`/d/${RECENT_LIMIT - 1}.ttufx`)
		expect(list.at(-1)).toBe(`/d/${RECENT_LIMIT - 2}.ttufx`)
	})

	it('removes one file and only it', () => {
		const files = ['/d/a.ttufx', '/d/b.ttufx', '/d/c.ttufx']
		expect(withoutRecent(files, '/d/b.ttufx')).toEqual(['/d/a.ttufx', '/d/c.ttufx'])
		expect(withoutRecent(files, '/d/missing.ttufx')).toEqual(files)
		expect(withoutRecent(files, '/d/sub/../a.ttufx')).toEqual(['/d/b.ttufx', '/d/c.ttufx'])
	})

	it('leaves the list it is given as it was', () => {
		const files = ['/d/a.ttufx']
		pushRecent(files, '/d/b.ttufx')
		withoutRecent(files, '/d/a.ttufx')
		expect(files).toEqual(['/d/a.ttufx'])
	})
})
