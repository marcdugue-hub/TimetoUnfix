import { describe, expect, it } from 'vitest'
import { type PasteData, planPaste } from './paste-plan'

/** A text is marked when it opens like a copy of the application: the stand-in for the core. */
const marked = (text: string): boolean => text.startsWith('{"ttufx":"clipboard"')

const file = (name: string, type: string) => ({ name, type, size: 10 })
const data = (over: Partial<PasteData<ReturnType<typeof file>>> = {}) => ({
	text: '',
	html: '',
	files: [],
	...over,
})

describe('What a paste holds', () => {
	it('keeps the own copy before a picture and a text', () => {
		const text = '{"ttufx":"clipboard","version":1,"shapes":[]}'
		const plan = planPaste(data({ text, files: [file('a.png', 'image/png')] }), marked)
		expect(plan).toEqual({ kind: 'copy', text })
	})

	it('never turns a marked copy that cannot be read into a text', () => {
		const text = '{"ttufx":"clipboard","version":1,"sha'
		expect(planPaste(data({ text }), marked)).toEqual({ kind: 'copy', text })
	})

	it('takes the pictures before the text', () => {
		const png = file('a.png', 'image/png')
		const plan = planPaste(data({ text: "Capture d'écran", files: [png] }), marked)
		expect(plan).toEqual({ kind: 'pictures', files: [png] })
	})

	it('ignores a file that is not a picture and uses the text', () => {
		const plan = planPaste(
			data({ text: 'rapport.pdf', files: [file('rapport.pdf', 'application/pdf')] }),
			marked,
		)
		expect(plan).toEqual({ kind: 'text', text: 'rapport.pdf', html: '' })
	})

	it('pastes nothing for a file that is not a picture and no text', () => {
		expect(planPaste(data({ files: [file('x.pdf', 'application/pdf')] }), marked)).toEqual({
			kind: 'none',
		})
	})

	it('carries the HTML with the plain text', () => {
		const html = '<b>Bonjour</b> le lien'
		const plan = planPaste(data({ text: 'Bonjour le lien', html }), marked)
		expect(plan).toEqual({ kind: 'text', text: 'Bonjour le lien', html })
	})

	it('pastes nothing for an empty HTML and no text', () => {
		expect(planPaste(data({ html: '' }), marked)).toEqual({ kind: 'none' })
	})

	it('pastes nothing for a blank text', () => {
		expect(planPaste(data({ text: '   \n\r\n ' }), marked)).toEqual({ kind: 'none' })
		expect(planPaste(data(), marked)).toEqual({ kind: 'none' })
	})

	it('keeps the text as it is, spaces included', () => {
		expect(planPaste(data({ text: '  Plan \n' }), marked)).toEqual({
			kind: 'text',
			text: '  Plan \n',
			html: '',
		})
	})

	it('keeps every picture, in order, and only the pictures', () => {
		const a = file('a.png', 'image/png')
		const b = file('b.jpg', 'image/jpeg')
		const doc = file('c.pdf', 'application/pdf')
		const c = file('', 'image/gif')
		const plan = planPaste(data({ files: [a, doc, b, c] }), marked)
		expect(plan).toEqual({ kind: 'pictures', files: [a, b, c] })
	})

	it('decides a picture by its declared type, whatever the case', () => {
		const upper = file('a', 'IMAGE/PNG')
		expect(planPaste(data({ files: [upper] }), marked)).toEqual({
			kind: 'pictures',
			files: [upper],
		})
	})
})

describe('Pasting what this application did not copy', () => {
	it('HTML without plain text pastes its text', () => {
		expect(planPaste(data({ text: '', html: '<b>Bonjour</b>' }), marked)).toEqual({
			kind: 'text',
			text: '',
			html: '<b>Bonjour</b>',
		})
	})

	it('A picture keeps priority over a formatted text', () => {
		const png = file('a.png', 'image/png')
		const plan = planPaste(data({ text: 'Plan', html: '<b>Plan</b>', files: [png] }), marked)
		expect(plan).toEqual({ kind: 'pictures', files: [png] })
	})
})
