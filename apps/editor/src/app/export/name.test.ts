import { describe, expect, it } from 'vitest'
import { exportFileName, exportFileNames, PRESENTATION_PART } from './name'

const REQ = 'The suggested name of an export follows the document'

describe(REQ, () => {
	it(`${REQ} › The title and the extension of the format`, () => {
		expect(exportFileName({ title: 'Plan 2027' }, 'svg')).toBe('Plan 2027.svg')
		expect(exportFileName({ title: 'Plan 2027' }, 'png')).toBe('Plan 2027.png')
	})

	it(`${REQ} › The title wins over the file`, () => {
		expect(exportFileName({ title: 'Plan', file: 'workshop.ttufx' }, 'svg')).toBe('Plan.svg')
	})

	it(`${REQ} › A title of spaces counts as none`, () => {
		expect(exportFileName({ title: '   ', file: 'workshop.ttufx' }, 'svg')).toBe('workshop.svg')
		expect(exportFileName({ title: '', file: 'team.ttufx' }, 'png')).toBe('team.png')
		expect(exportFileName({ file: 'team.ttufx' }, 'png')).toBe('team.png')
	})

	it(`${REQ} › The file name loses only its last extension`, () => {
		expect(exportFileName({ file: 'plan.ttufx' }, 'svg')).toBe('plan.svg')
		expect(exportFileName({ file: 'plan.v2.ttufx' }, 'svg')).toBe('plan.v2.svg')
		expect(exportFileName({ file: '.hidden' }, 'svg')).toBe('.hidden.svg')
		expect(exportFileName({ file: 'noext' }, 'png')).toBe('noext.png')
	})

	it(`${REQ} › A base that is empty after cleaning falls to TimeToUnfix`, () => {
		expect(exportFileName({ file: '   .ttufx' }, 'svg')).toBe('TimeToUnfix.svg')
		expect(exportFileName({ title: '  ', file: '  ' }, 'png')).toBe('TimeToUnfix.png')
	})

	it(`${REQ} › A document never saved and untitled is named TimeToUnfix`, () => {
		expect(exportFileName({}, 'svg')).toBe('TimeToUnfix.svg')
		expect(exportFileName({ title: undefined, file: undefined }, 'png')).toBe('TimeToUnfix.png')
	})

	it(`${REQ} › Each of the nine forbidden characters becomes a hyphen`, () => {
		expect(exportFileName({ title: 'Q1/Q2: plan?' }, 'png')).toBe('Q1-Q2- plan-.png')
		expect(exportFileName({ title: 'a\\b/c:d*e?f"g<h>i|j' }, 'svg')).toBe('a-b-c-d-e-f-g-h-i-j.svg')
	})

	it(`${REQ} › The control characters become a hyphen`, () => {
		expect(exportFileName({ title: 'a\u0000b\u001fc\u007fd\ne' }, 'svg')).toBe('a-b-c-d-e.svg')
	})

	it(`${REQ} › The illegal characters of the file name are replaced too`, () => {
		expect(exportFileName({ file: 'a:b.ttufx' }, 'svg')).toBe('a-b.svg')
	})

	it(`${REQ} › The result is trimmed`, () => {
		expect(exportFileName({ title: ' Plan ' }, 'svg')).toBe('Plan.svg')
	})

	it(`${REQ} › A long title is cut to 120 characters`, () => {
		expect(exportFileName({ title: 'x'.repeat(300) }, 'png')).toBe(`${'x'.repeat(120)}.png`)
	})

	it(`${REQ} › The cut comes after the replacement and the trim`, () => {
		expect(exportFileName({ title: '/'.repeat(130) }, 'svg')).toBe(`${'-'.repeat(120)}.svg`)
		expect(exportFileName({ title: ` ${'x'.repeat(130)}` }, 'svg')).toBe(`${'x'.repeat(120)}.svg`)
	})

	it(`${REQ} › An extra part is appended with a hyphen`, () => {
		expect(exportFileName({ title: 'Plan', extra: 'Page 2' }, 'svg')).toBe('Plan-Page 2.svg')
		expect(exportFileName({ title: 'Plan' }, 'svg')).toBe('Plan.svg')
	})

	it(`${REQ} › The extra part is cleaned and not counted in the 120`, () => {
		expect(exportFileName({ title: 'Plan', extra: 'a/b' }, 'png')).toBe('Plan-a-b.png')
		expect(exportFileName({ title: 'x'.repeat(200), extra: 'p' }, 'png')).toBe(
			`${'x'.repeat(120)}-p.png`,
		)
	})
})

const SET = 'The files of all pages are named after the document and the page'

describe(SET, () => {
	it(`${SET} › The page part of the name is cleaned`, () => {
		expect(exportFileNames({ title: 'Plan' }, ['Today', 'Q1/Q2: plan?'], 'png')).toEqual([
			'Plan-Today.png',
			'Plan-Q1-Q2- plan-.png',
		])
	})

	it(`${SET} › A document without a title names its pages after its file`, () => {
		expect(exportFileNames({ file: 'team.ttufx' }, ['Today', 'Target'], 'svg')).toEqual([
			'team-Today.svg',
			'team-Target.svg',
		])
	})

	it(`${SET} › A page name that collides gets a numeric suffix`, () => {
		expect(exportFileNames({ title: 'Plan' }, ['Target', 'Target', 'Detail'], 'svg')).toEqual([
			'Plan-Target.svg',
			'Plan-Target-2.svg',
			'Plan-Detail.svg',
		])
	})

	it(`${SET} › Names that differ only by case collide`, () => {
		expect(exportFileNames({ title: 'Plan' }, ['Target', 'TARGET'], 'svg')).toEqual([
			'Plan-Target.svg',
			'Plan-TARGET-2.svg',
		])
	})

	it(`${SET} › A suffix skips the names already given`, () => {
		expect(
			exportFileNames({ title: 'Plan' }, ['Target', 'Target-2', 'Target', 'Target'], 'svg'),
		).toEqual(['Plan-Target.svg', 'Plan-Target-2.svg', 'Plan-Target-3.svg', 'Plan-Target-4.svg'])
	})
})

const FRAME_NAME = 'The file of a frame is named after the document and the frame'

describe(FRAME_NAME, () => {
	it('The file of a frame is named after the document and the frame', () => {
		expect(exportFileName({ title: 'Plan', extra: 'Intro' }, 'svg')).toBe('Plan-Intro.svg')
		expect(exportFileName({ title: 'Plan', extra: 'Intro' }, 'png')).toBe('Plan-Intro.png')
	})

	it('The name of the frame is cleaned', () => {
		expect(exportFileName({ title: 'Plan', extra: ' Q1/Q2: today? ' }, 'svg')).toBe(
			'Plan-Q1-Q2- today-.svg',
		)
		expect(exportFileName({ title: 'Plan', extra: '   ' }, 'svg')).toBe('Plan.svg')
	})

	it('An untitled new document names the file of a frame', () => {
		expect(exportFileName({ extra: 'Frame 1' }, 'svg')).toBe('TimeToUnfix-Frame 1.svg')
	})
})

const PDF_NAME = 'The PDF file is named after the document, the frame or the presentation'

describe(PDF_NAME, () => {
	it('Desktop: the PDF of the whole drawing is named after the document', () => {
		expect(exportFileName({ title: 'Plan' }, 'pdf')).toBe('Plan.pdf')
	})

	it('Desktop: the PDF of a frame is named after the document and the frame', () => {
		expect(exportFileName({ title: 'Plan', extra: 'Q1/Q2: plan?' }, 'pdf')).toBe(
			'Plan-Q1-Q2- plan-.pdf',
		)
	})

	it('Desktop: the PDF of the presentation is named after the document', () => {
		expect(exportFileName({ title: 'Plan', extra: PRESENTATION_PART }, 'pdf')).toBe(
			'Plan-presentation.pdf',
		)
		expect(exportFileName({ extra: PRESENTATION_PART }, 'pdf')).toBe('TimeToUnfix-presentation.pdf')
	})
})
