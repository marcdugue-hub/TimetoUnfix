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
