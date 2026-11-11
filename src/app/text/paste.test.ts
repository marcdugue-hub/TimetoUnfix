// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { RichText, Run } from '../../core-pkg/board'
import { pastedStructure } from './paste'

const run = (text: string, marks: Partial<Run> = {}): Run => ({
	text,
	bold: false,
	italic: false,
	underline: false,
	strike: false,
	...marks,
})
const line = (...runs: Run[]): RichText => ({
	paragraphs: [{ align: 'left', block: 'plain', runs }],
})

/** A stand-in for the core: the plain text is read into one paragraph that says where it came from. */
const codec = {
	pastedPlain: (text: string): RichText => line(run(`plain:${text}`)),
}

describe('Pasting what this application did not copy', () => {
	it('HTML is read for its formatting', () => {
		expect(pastedStructure('Bonjour', '<b>Bonjour</b>', codec)).toEqual({
			text: line(run('Bonjour', { bold: true })),
			html: true,
		})
	})

	it('HTML is read as its plain text', () => {
		const html = '<div style="white-space: pre"><span style="color:red">**gras**</span></div>'
		expect(pastedStructure('**gras**', html, codec)).toEqual({
			text: line(run('plain:**gras**')),
			html: false,
		})
	})

	it('HTML that gives no text falls back on the plain text', () => {
		expect(pastedStructure('Plan', '<img src="https://unfix.com/a.png">', codec)).toEqual({
			text: line(run('plain:Plan')),
			html: false,
		})
		expect(pastedStructure('Plan', '<p>  &nbsp; </p>', codec)).toEqual({
			text: line(run('plain:Plan')),
			html: false,
		})
	})

	it('HTML without plain text pastes nothing', () => {
		expect(pastedStructure('', '<img src="https://unfix.com/a.png">', codec)).toBeUndefined()
	})

	it('A blank text pastes nothing', () => {
		expect(pastedStructure('  \n\r\n ', '', codec)).toBeUndefined()
		expect(pastedStructure('', '', codec)).toBeUndefined()
	})

	it('reads a plain text alone with the codec', () => {
		expect(pastedStructure('**Plan**', '', codec)).toEqual({
			text: line(run('plain:**Plan**')),
			html: false,
		})
	})
})
