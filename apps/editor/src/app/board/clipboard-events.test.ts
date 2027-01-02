import { describe, expect, it } from 'vitest'
import { boardOwnsClipboardEvent } from './clipboard-events'

const idle = { editing: false, gesture: false }

describe('Whether a clipboard event belongs to the board', () => {
	it('belongs to the board when nothing else wants it', () => {
		expect(boardOwnsClipboardEvent(null, idle)).toBe(true)
		expect(boardOwnsClipboardEvent({ tagName: 'BODY' }, idle)).toBe(true)
		expect(boardOwnsClipboardEvent({ tagName: 'svg' }, idle)).toBe(true)
		expect(boardOwnsClipboardEvent({ tagName: 'BUTTON' }, idle)).toBe(true)
	})

	it('belongs to the text while a shape is open for editing', () => {
		expect(boardOwnsClipboardEvent(null, { editing: true, gesture: false })).toBe(false)
		expect(boardOwnsClipboardEvent({ tagName: 'DIV' }, { editing: true, gesture: false })).toBe(
			false,
		)
	})

	it('belongs to nobody during a drag', () => {
		expect(boardOwnsClipboardEvent(null, { editing: false, gesture: true })).toBe(false)
	})

	it('belongs to a text field outside the board', () => {
		for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT', 'input', 'textarea']) {
			expect(boardOwnsClipboardEvent({ tagName }, idle)).toBe(false)
		}
	})

	it('belongs to an editable element outside the board', () => {
		expect(boardOwnsClipboardEvent({ tagName: 'DIV', isContentEditable: true }, idle)).toBe(false)
	})
})
