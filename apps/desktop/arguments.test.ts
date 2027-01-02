import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fileFromArgs, PendingOpens } from './arguments'

const MAIN = '/app/apps/desktop/dist/main.js'
const EXECUTABLE = '/app/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'

describe('The file of a launch', () => {
	it('takes the .ttufx argument of the command line', () => {
		expect(fileFromArgs([EXECUTABLE, MAIN, '/docs/plan.ttufx'], MAIN)).toBe(
			resolve('/docs/plan.ttufx'),
		)
	})

	it('reads the extension whatever its case', () => {
		expect(fileFromArgs([EXECUTABLE, '/docs/plan.TTUFX'], MAIN)).toBe(resolve('/docs/plan.TTUFX'))
	})

	it('strips the quotes a Windows shell may keep', () => {
		expect(fileFromArgs([EXECUTABLE, '"/docs/my plan.ttufx"'], MAIN)).toBe(
			resolve('/docs/my plan.ttufx'),
		)
	})

	it('ignores switches, the executable, the main script and other files', () => {
		const argv = [
			EXECUTABLE,
			'--lang=en-US',
			'--user-data-dir=/tmp/x',
			MAIN,
			'/docs/notes.txt',
			'/docs/plan.ttufx.bak',
			'/docs/plan.ttufx',
		]
		expect(fileFromArgs(argv, MAIN)).toBe(resolve('/docs/plan.ttufx'))
	})

	it('answers nothing for a launch with no file', () => {
		expect(fileFromArgs([EXECUTABLE], MAIN)).toBeUndefined()
		expect(fileFromArgs([EXECUTABLE, '--lang=en-US'], MAIN)).toBeUndefined()
		expect(fileFromArgs([], MAIN)).toBeUndefined()
	})

	it('takes the first .ttufx argument when there are several', () => {
		expect(fileFromArgs([EXECUTABLE, '/docs/a.ttufx', '/docs/b.ttufx'], MAIN)).toBe(
			resolve('/docs/a.ttufx'),
		)
	})
})

describe('The files handed to the application before it is ready', () => {
	it('keeps a path until the application is ready', () => {
		const pending = new PendingOpens()
		pending.add('/docs/plan.ttufx')
		expect(pending.size).toBe(1)
		expect(pending.drain()).toEqual([resolve('/docs/plan.ttufx')])
		// Drained once: the application does not open the file again on a later call.
		expect(pending.drain()).toEqual([])
		expect(pending.size).toBe(0)
	})

	it('drains the paths in the order they arrived', () => {
		const pending = new PendingOpens()
		pending.add('/docs/a.ttufx')
		pending.add('/docs/b.ttufx')
		expect(pending.drain()).toEqual([resolve('/docs/a.ttufx'), resolve('/docs/b.ttufx')])
	})

	it('keeps a path handed twice only once', () => {
		const pending = new PendingOpens()
		pending.add('/docs/plan.ttufx')
		pending.add('/docs/plan.ttufx')
		pending.add('/docs/sub/../plan.ttufx')
		expect(pending.size).toBe(1)
		expect(pending.drain()).toEqual([resolve('/docs/plan.ttufx')])
	})

	it('keeps nothing before a path is handed', () => {
		expect(new PendingOpens().drain()).toEqual([])
	})
})
