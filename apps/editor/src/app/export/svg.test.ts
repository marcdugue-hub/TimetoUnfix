import { describe, expect, it } from 'vitest'
import {
	assembleSvg,
	dataUri,
	fontFaceRule,
	GRID_DOT_SPACING,
	numberText,
	richTextCss,
	scanSvg,
} from './svg'

const box = { x: 68, y: 168, w: 364, h: 108 }
const input = {
	box,
	background: true,
	grid: true,
	css: '',
	defs: '',
	body: '<g data-shape-id="a"/>',
}

/** The elements of the file, in order, by a plain scan of the tags (the assembler writes no DOM). */
const tags = (svg: string) => [...svg.matchAll(/<([a-zA-Z][\w:-]*)/g)].map((m) => m[1] as string)

describe('assembling the SVG file', () => {
	it('writes the view box, the width and the height of the box in document units', () => {
		const svg = assembleSvg(input)
		expect(svg).toContain('viewBox="68 168 364 108"')
		expect(svg).toContain('width="364"')
		expect(svg).toContain('height="108"')
		expect(svg.startsWith('<svg ')).toBe(true)
		expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"')
	})

	it('writes the background first, over the whole view box, when it is on', () => {
		const svg = assembleSvg({ ...input, grid: false })
		const drawn = tags(svg).filter((t) => !['svg', 'defs', 'style'].includes(t))
		expect(drawn[0]).toBe('rect')
		expect(svg).toMatch(/<rect [^>]*x="68" y="168" width="364" height="108" fill="#f2f2f2"/)
		expect(svg.indexOf('fill="#f2f2f2"')).toBeLessThan(svg.indexOf('data-shape-id'))
	})

	it('writes no background rectangle when it is off', () => {
		const svg = assembleSvg({ ...input, background: false, grid: false })
		expect(svg).not.toContain('#f2f2f2')
		expect(svg).not.toContain('export-background')
	})

	it('writes the dot pattern and its rectangle second, when the grid is on', () => {
		expect(GRID_DOT_SPACING).toBe(20)
		const svg = assembleSvg(input)
		expect(svg).toContain('<pattern id="export-grid"')
		expect(svg).toContain('width="20" height="20"')
		expect(svg).toContain('fill="url(#export-grid)"')
		const background = svg.indexOf('export-background')
		const grid = svg.indexOf('data-part="export-grid"')
		const shape = svg.indexOf('data-shape-id')
		expect(background).toBeLessThan(grid)
		expect(grid).toBeLessThan(shape)
	})

	it('writes neither the pattern nor its rectangle when the grid is off', () => {
		const svg = assembleSvg({ ...input, grid: false })
		expect(svg).not.toContain('pattern')
		expect(svg).not.toContain('export-grid')
	})

	it('puts the dots on the multiples of 20 document units, as the board does', () => {
		const svg = assembleSvg(input)
		// The tile starts half a tile before the origin, so that its dot lands on the origin.
		expect(svg).toMatch(/<pattern id="export-grid"[^>]* x="-10" y="-10"/)
		expect(svg).toMatch(/<circle cx="10" cy="10" r="1.2" fill="#c4c4c4"/)
	})

	it('writes the style once, with the rules it was given', () => {
		const svg = assembleSvg({ ...input, css: '.rich-text{color:red}' })
		expect(svg.match(/<style/g)).toHaveLength(1)
		expect(svg).toContain('.rich-text{color:red}')
		expect(assembleSvg(input)).not.toContain('<style')
	})

	it('writes the defs it was given before the drawing', () => {
		const svg = assembleSvg({ ...input, defs: '<filter id="shape-shadow"/>' })
		expect(svg.indexOf('shape-shadow')).toBeLessThan(svg.indexOf('data-shape-id'))
	})

	it('writes a number the way a reader of the file expects', () => {
		expect(numberText(68)).toBe('68')
		expect(numberText(1 / 3)).toBe('0.333')
		expect(numberText(-0.0000001)).toBe('0')
		expect(numberText(12.5)).toBe('12.5')
	})
})

describe('embedding', () => {
	it('writes bytes as a base64 data address of their media type', () => {
		expect(dataUri('image/png', new Uint8Array([137, 80, 78, 71]))).toBe(
			'data:image/png;base64,iVBORw==',
		)
		expect(dataUri('image/svg+xml', new Uint8Array([60, 115]))).toBe(
			'data:image/svg+xml;base64,PHM=',
		)
	})

	it('writes a large byte string without a stack overflow', () => {
		const bytes = new Uint8Array(500_000).fill(65)
		const uri = dataUri('font/woff2', bytes)
		expect(uri.startsWith('data:font/woff2;base64,QUFB')).toBe(true)
		expect(uri.length).toBe('data:font/woff2;base64,'.length + Math.ceil(500_000 / 3) * 4)
	})

	it('writes a font face with its weight, its style and a data source', () => {
		const rule = fontFaceRule({
			family: 'Lora',
			weight: 700,
			style: 'italic',
			bytes: new Uint8Array([1, 2, 3]),
		})
		expect(rule).toContain('font-family: "Lora"')
		expect(rule).toContain('font-weight: 700')
		expect(rule).toContain('font-style: italic')
		expect(rule).toContain('src: url(data:font/woff2;base64,AQID) format("woff2")')
	})
})

describe('the rules of the text', () => {
	it('keeps the rules of the drawn text and drops the ones of the editor and of the page', () => {
		const css = richTextCss([
			{ selector: '.rich-text', text: '.rich-text { line-height: 1.3; }' },
			{
				selector: '.rich-text p, .rich-text h1',
				text: '.rich-text p, .rich-text h1 { margin: 0; }',
			},
			{ selector: '.rich-text.ProseMirror', text: '.rich-text.ProseMirror { outline: none; }' },
			{ selector: '.ProseMirror p', text: '.ProseMirror p { margin: 0; }' },
			{ selector: '.top-bar', text: '.top-bar { display: flex; }' },
		])
		expect(css).toContain('line-height: 1.3')
		expect(css).toContain('.rich-text p, .rich-text h1')
		expect(css).not.toContain('ProseMirror')
		expect(css).not.toContain('top-bar')
	})
})

describe('scanning a file for what it must not hold', () => {
	const clean = assembleSvg({ ...input, css: '.rich-text{color:red}' })

	it('finds nothing in a file the assembler wrote', () => {
		expect(scanSvg(clean)).toEqual([])
	})

	it('finds a script, an event handler and a web, file or relative address', () => {
		expect(scanSvg('<svg><script>1</script></svg>')).toContain('script')
		expect(scanSvg('<svg><g onclick="x()"/></svg>')).toContain('onclick')
		expect(scanSvg('<svg><image href="https://a.b/c.png"/></svg>')).toContain('https://a.b/c.png')
		expect(scanSvg('<svg><image href="file:///a.png"/></svg>')).toContain('file:///a.png')
		expect(scanSvg('<svg><image href="a.png"/></svg>')).toContain('a.png')
		expect(scanSvg('<svg><style>@import url(x.css);</style></svg>')).toContain('@import')
	})

	it('accepts an address of the same file and a data address', () => {
		expect(
			scanSvg('<svg><use href="#a"/><image href="data:image/png;base64,AAAA"/></svg>'),
		).toEqual([])
		expect(scanSvg('<svg><rect fill="url(#g)"/></svg>')).toEqual([])
		expect(scanSvg('<svg><rect fill="url(https://x.y/g)"/></svg>').length).toBeGreaterThan(0)
	})

	it('does not take the namespaces for an address', () => {
		expect(
			scanSvg(
				'<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div xmlns="http://www.w3.org/1999/xhtml"/></foreignObject></svg>',
			),
		).toEqual([])
	})
})

describe('The Frame scope exports the rectangle of a frame, clipped at its edge', () => {
	it('The clip is defined in the file and wraps the shapes', () => {
		const svg = assembleSvg({ ...input, clip: { x: 0, y: 0, w: 1280, h: 720 } })
		expect(svg).toMatch(
			/<defs>.*<clipPath id="ttufx-frame-clip"><rect x="0" y="0" width="1280" height="720"\/><\/clipPath>.*<\/defs>/,
		)
		const wrap = svg.indexOf('<g clip-path="url(#ttufx-frame-clip)">')
		expect(wrap).toBeGreaterThan(-1)
		expect(wrap).toBeLessThan(svg.indexOf('data-shape-id'))
		expect(svg.endsWith('</g></svg>')).toBe(true)
		// The background is not clipped: it covers the view box.
		expect(svg.indexOf('fill="#f2f2f2"')).toBeLessThan(wrap)
		// No clip without a frame.
		expect(assembleSvg(input)).not.toContain('clipPath')
	})
})

describe('The Background of a file is the background color of its page', () => {
	it('An SVG is filled with the color of its page', () => {
		const svg = assembleSvg({ ...input, grid: false, backgroundColor: '#d6edfe' })
		expect(svg).toMatch(
			/<rect data-part="export-background" x="68" y="168" width="364" height="108" fill="#d6edfe"/,
		)
		expect(svg).not.toContain('#f2f2f2')
	})

	it('The grid of a file follows the color of its page', () => {
		const svg = assembleSvg({ ...input, backgroundColor: '#000000' })
		expect(svg).toMatch(/<circle cx="10" cy="10" r="1.2" fill="#2f2f2f"/)
		expect(svg).toContain('fill="#000000"')
	})
})
