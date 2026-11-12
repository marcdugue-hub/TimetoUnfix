import { describe, expect, it } from 'vitest'
import { PRINT_CSP, PRINT_OPTIONS, printHtml } from './pdf'

const REQ = 'A PDF is printed by the shell from the pages the page built'

const SVG = (text: string) =>
	`<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><text>${text}</text></svg>`

describe(REQ, () => {
	it('Desktop: the print window loads nothing from outside', () => {
		expect(PRINT_CSP).toBe(
			"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'",
		)
		const html = printHtml([{ svg: SVG('First'), width: 960, height: 540 }])
		expect(html).toContain(`<meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">`)
		expect(html.toLowerCase()).not.toContain('<script')
		expect(html).not.toContain('<?xml')
		expect(html).toContain('<text>First</text>')
		// The CSP comes before anything the page gave.
		expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<svg'))
	})

	it('Desktop: the shell prints one page per page given', () => {
		const html = printHtml([
			{ svg: SVG('First'), width: 960, height: 540 },
			{ svg: SVG('Second'), width: 960, height: 540 },
		])
		const sections = [...html.matchAll(/<section([^>]*)>([\s\S]*?)<\/section>/g)]
		expect(sections).toHaveLength(2)
		expect(sections[0]?.[2]).toContain('First')
		expect(sections[1]?.[2]).toContain('Second')
		// One named page per distinct size, with no margin.
		const rules = [...html.matchAll(/@page\s+(\w+)\s*\{([^}]*)\}/g)]
		expect(rules).toHaveLength(1)
		expect(rules[0]?.[2]).toMatch(/size:\s*960pt 540pt/)
		expect(rules[0]?.[2]).toMatch(/margin:\s*0/)
		const name = rules[0]?.[1]
		for (const section of sections) {
			const style = section[1] ?? ''
			expect(style).toContain(`page: ${name}`)
			expect(style).toContain('width: 960pt')
			expect(style).toContain('height: 540pt')
			expect(style).toContain('break-after: page')
		}
		// The drawing is scaled to its page, its view box unchanged.
		expect(sections[0]?.[2]).toContain('viewBox="0 0 1280 720"')
		expect(sections[0]?.[2]).toMatch(/<svg[^>]* width="100%" height="100%"/)
		// Two sizes give two named pages.
		const mixed = printHtml([
			{ svg: SVG('A'), width: 960, height: 540 },
			{ svg: SVG('B'), width: 273, height: 81 },
		])
		expect([...mixed.matchAll(/@page\s+\w+\s*\{/g)]).toHaveLength(2)
		expect(mixed).toMatch(/size:\s*273pt 81pt/)
		expect(PRINT_OPTIONS).toEqual({
			preferCSSPageSize: true,
			printBackground: true,
			// Electron 45 takes the margins in inches (`marginType` is gone): all four are 0.
			margins: { top: 0, bottom: 0, left: 0, right: 0 },
			displayHeaderFooter: false,
		})
	})
})
