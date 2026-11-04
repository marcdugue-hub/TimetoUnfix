import { describe, expect, it } from 'vitest'
import { exportFileName } from './name'

describe('the suggested name of an export', () => {
	it('is the title and the extension of the format', () => {
		expect(exportFileName('Plan 2027', 'svg')).toBe('Plan 2027.svg')
		expect(exportFileName('Plan 2027', 'png')).toBe('Plan 2027.png')
	})

	it('is diagram when the document has no title', () => {
		expect(exportFileName(undefined, 'svg')).toBe('diagram.svg')
		expect(exportFileName('', 'png')).toBe('diagram.png')
		expect(exportFileName('   ', 'png')).toBe('diagram.png')
	})

	it('turns each of the nine forbidden characters into a hyphen', () => {
		expect(exportFileName('Q1/Q2: plan?', 'png')).toBe('Q1-Q2- plan-.png')
		expect(exportFileName('a\\b/c:d*e?f"g<h>i|j', 'svg')).toBe('a-b-c-d-e-f-g-h-i-j.svg')
	})

	it('turns the control characters into a hyphen', () => {
		expect(exportFileName('a\u0000b\u001fc\u007fd\ne', 'svg')).toBe('a-b-c-d-e.svg')
	})

	it('cuts the title to 120 characters', () => {
		const name = exportFileName('x'.repeat(300), 'png')
		expect(name).toBe(`${'x'.repeat(120)}.png`)
	})

	it('cuts after the replacement, not before', () => {
		const name = exportFileName(`${'/'.repeat(130)}`, 'svg')
		expect(name).toBe(`${'-'.repeat(120)}.svg`)
	})
})
