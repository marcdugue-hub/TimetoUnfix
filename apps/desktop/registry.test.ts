import { describe, expect, it } from 'vitest'
import { Tokens, Windows } from './registry'

const DOC = { name: 'plan.ttufx', bytes: new Uint8Array([1, 2]) }

describe('Windows', () => {
	it('knows nothing of a window it was not told about', () => {
		const windows = new Windows()
		const win = {}
		expect(windows.pathOf(win)).toBeUndefined()
		expect(windows.pull(win)).toBeNull()
	})

	it('keeps the file of a window, and changes it', () => {
		const windows = new Windows()
		const win = {}
		windows.setPath(win, '/d/plan.ttufx')
		expect(windows.pathOf(win)).toBe('/d/plan.ttufx')
		windows.setPath(win, '/d/other.ttufx')
		expect(windows.pathOf(win)).toBe('/d/other.ttufx')
	})

	it('keeps the files of two windows apart', () => {
		const windows = new Windows()
		const a = {}
		const b = {}
		windows.setPath(a, '/d/a.ttufx')
		expect(windows.pathOf(b)).toBeUndefined()
	})

	it('hands the document of a window once, with the file it came from', () => {
		const windows = new Windows()
		const win = {}
		windows.prepare(win, DOC, '/d/plan.ttufx')
		expect(windows.pathOf(win)).toBe('/d/plan.ttufx')
		expect(windows.pull(win)).toEqual(DOC)
		expect(windows.pull(win)).toBeNull()
		expect(windows.pathOf(win)).toBe('/d/plan.ttufx')
	})

	it('prepares a document with no file when the reference was not known', () => {
		const windows = new Windows()
		const win = {}
		windows.prepare(win, DOC, undefined)
		expect(windows.pathOf(win)).toBeUndefined()
		expect(windows.pull(win)).toEqual(DOC)
	})

	it('does not give the document of one window to another', () => {
		const windows = new Windows()
		const a = {}
		const b = {}
		windows.prepare(a, DOC, undefined)
		expect(windows.pull(b)).toBeNull()
		expect(windows.pull(a)).toEqual(DOC)
	})

	it('knows no language of a window it was not told about', () => {
		const windows = new Windows()
		expect(windows.languageOf({})).toBeUndefined()
	})

	it('keeps the language of the document of a window, nothing included', () => {
		const windows = new Windows()
		const win = {}
		windows.setLanguage(win, 'fr')
		expect(windows.languageOf(win)).toBe('fr')
		windows.setLanguage(win, 'en')
		expect(windows.languageOf(win)).toBe('en')
		// A document that records no language is told as nothing, not as "the host's".
		windows.setLanguage(win, null)
		expect(windows.languageOf(win)).toBeNull()
	})

	it('keeps the languages of two windows apart', () => {
		const windows = new Windows()
		const a = {}
		const b = {}
		windows.setLanguage(a, 'fr')
		windows.setLanguage(b, 'en')
		expect(windows.languageOf(a)).toBe('fr')
		expect(windows.languageOf(b)).toBe('en')
	})
})

describe('The order the windows were opened in', () => {
	it('answers the windows it was told about in creation order', () => {
		const windows = new Windows()
		const first = { webContents: {} }
		const second = { webContents: {} }
		const third = { webContents: {} }
		windows.opened(third.webContents)
		windows.opened(first.webContents)
		windows.opened(second.webContents)
		expect(windows.inOpeningOrder([second, third, first])).toEqual([third, first, second])
	})

	it('keeps a window the shell never saw, at the end', () => {
		const windows = new Windows()
		const known = { webContents: {} }
		const unknown = { webContents: {} }
		windows.opened(known.webContents)
		expect(windows.inOpeningOrder([unknown, known])).toEqual([known, unknown])
	})
})

describe('The file of a window, looked up by path', () => {
	it('answers the window that holds a path', () => {
		const windows = new Windows()
		const win = {}
		windows.setPath(win, '/d/plan.ttufx')
		expect(windows.windowForPath('/d/plan.ttufx')).toBe(win)
	})

	it('answers nothing for a path no window holds', () => {
		const windows = new Windows()
		windows.setPath({}, '/d/plan.ttufx')
		expect(windows.windowForPath('/d/other.ttufx')).toBeUndefined()
	})

	it('moves the window from its former path to the new one', () => {
		const windows = new Windows()
		const win = {}
		windows.setPath(win, '/d/plan.ttufx')
		windows.setPath(win, '/d/other.ttufx')
		expect(windows.windowForPath('/d/plan.ttufx')).toBeUndefined()
		expect(windows.windowForPath('/d/other.ttufx')).toBe(win)
	})

	it('forgets the window and its path when it closes', () => {
		const windows = new Windows()
		const win = {}
		windows.setPath(win, '/d/plan.ttufx')
		windows.forget(win)
		expect(windows.pathOf(win)).toBeUndefined()
		expect(windows.windowForPath('/d/plan.ttufx')).toBeUndefined()
	})

	it('keeps two windows on two paths apart', () => {
		const windows = new Windows()
		const a = {}
		const b = {}
		windows.setPath(a, '/d/a.ttufx')
		windows.setPath(b, '/d/b.ttufx')
		expect(windows.windowForPath('/d/a.ttufx')).toBe(a)
		expect(windows.windowForPath('/d/b.ttufx')).toBe(b)
	})

	it('never gives one path to two windows', () => {
		const windows = new Windows()
		const a = {}
		const b = {}
		windows.setPath(a, '/d/plan.ttufx')
		windows.setPath(b, '/d/plan.ttufx')
		// The index holds one entry per path: the latest window that took it.
		expect(windows.windowForPath('/d/plan.ttufx')).toBe(b)
	})

	it('normalizes a path, so that two spellings of one file are one key', () => {
		const windows = new Windows()
		const win = {}
		windows.setPath(win, '/d/plan.ttufx')
		expect(windows.windowForPath('/d/sub/../plan.ttufx')).toBe(win)
		expect(windows.windowForPath('/d/./plan.ttufx')).toBe(win)
		const relative = {}
		windows.setPath(relative, 'plan.ttufx')
		expect(windows.windowForPath(`${process.cwd()}/plan.ttufx`)).toBe(relative)
		expect(windows.pathOf(relative)).toBe(`${process.cwd()}/plan.ttufx`)
	})
})

describe('A window that is blank and untouched', () => {
	it('is a window opened for no document that nobody changed', () => {
		const windows = new Windows()
		const win = { webContents: {} }
		windows.opened(win.webContents)
		expect(windows.isBlank(win.webContents)).toBe(true)
	})

	it('is still blank once its page has reported no modification', () => {
		const windows = new Windows()
		const win = { webContents: {} }
		windows.opened(win.webContents)
		windows.setModified(win.webContents, false)
		windows.setTitle(win.webContents, null)
		windows.setLanguage(win.webContents, null)
		expect(windows.isBlank(win.webContents)).toBe(true)
	})

	it('is not a window opened for a document', () => {
		const windows = new Windows()
		const win = { webContents: {} }
		windows.opened(win.webContents)
		windows.prepare(win.webContents, DOC, '/d/plan.ttufx')
		expect(windows.isBlank(win.webContents)).toBe(false)
	})

	it('is not a window that was saved to a file', () => {
		const windows = new Windows()
		const win = { webContents: {} }
		windows.opened(win.webContents)
		windows.setPath(win.webContents, '/d/plan.ttufx')
		windows.setFileName(win.webContents, 'plan.ttufx')
		expect(windows.isBlank(win.webContents)).toBe(false)
	})

	it('is not a window whose document was changed', () => {
		const windows = new Windows()
		const win = { webContents: {} }
		windows.opened(win.webContents)
		windows.setModified(win.webContents, true)
		expect(windows.isBlank(win.webContents)).toBe(false)
	})

	it('is not a window that was saved and is no longer modified', () => {
		const windows = new Windows()
		const win = { webContents: {} }
		windows.opened(win.webContents)
		windows.setPath(win.webContents, '/d/plan.ttufx')
		windows.setModified(win.webContents, false)
		expect(windows.isBlank(win.webContents)).toBe(false)
	})

	it('is not a window the shell never opened', () => {
		const windows = new Windows()
		expect(windows.isBlank({})).toBe(false)
	})
})

describe('Tokens', () => {
	let n = 0
	const counter = () => (n++).toString(16).padStart(32, '0')

	it('gives a token that stands for a path, once', () => {
		const tokens = new Tokens(counter)
		const t = tokens.issue('/d/plan.ttufx')
		expect(t).toMatch(/^[0-9a-f]{32}$/)
		expect(tokens.take(t)).toBe('/d/plan.ttufx')
		expect(tokens.take(t)).toBeUndefined()
	})

	it('gives nothing for a token it never issued', () => {
		const tokens = new Tokens(counter)
		expect(tokens.take('0'.repeat(32))).toBeUndefined()
		expect(tokens.take('/etc/passwd')).toBeUndefined()
		expect(tokens.take('')).toBeUndefined()
	})

	it('gives different tokens for the same path', () => {
		const tokens = new Tokens(counter)
		expect(tokens.issue('/d/a')).not.toBe(tokens.issue('/d/a'))
	})

	it('keeps the 16 newest and forgets the older ones', () => {
		const tokens = new Tokens(counter)
		const issued = Array.from({ length: 20 }, (_, i) => tokens.issue(`/d/${i}`))
		for (const t of issued.slice(0, 4)) expect(tokens.take(t)).toBeUndefined()
		expect(tokens.take(issued[4] as string)).toBe('/d/4')
		expect(tokens.take(issued[19] as string)).toBe('/d/19')
		expect(tokens.size).toBe(14)
	})

	it('uses a random source by default', () => {
		const tokens = new Tokens()
		const a = tokens.issue('/d/a')
		const b = tokens.issue('/d/b')
		expect(a).not.toBe(b)
		expect(a).toMatch(/^[0-9a-f]{32}$/)
	})
})
