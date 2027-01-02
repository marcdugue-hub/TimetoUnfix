import { describe, expect, it } from 'vitest'
import {
	parseRenderRequest,
	renderActivation,
	renderAllows,
	renderStatus,
	renderWindowOptions,
	slideNames,
} from './render'

/** The request of a render as `ttufx` writes it: base64 of a JSON object (design D2). */
function encode(request: unknown): string {
	return Buffer.from(JSON.stringify(request), 'utf8').toString('base64')
}

const VALID = {
	version: 1,
	file: '/work/plan.ttufx',
	out: '/work/page.png',
	target: { page: 'page-1' },
	format: 'png',
}

describe('The render mode is a hidden instance of its own', () => {
	it('The render window is never shown', () => {
		const options = renderWindowOptions('/app/apps/desktop/dist/preload.js')
		expect(options.show).toBe(false)
		expect(options.skipTaskbar).toBe(true)
		expect(options.focusable).toBe(false)
		expect(options.paintWhenInitiallyHidden).toBe(true)
		expect(options.webPreferences.backgroundThrottling).toBe(false)
		expect(options.webPreferences.preload).toBe('/app/apps/desktop/dist/preload.js')
		expect(options.webPreferences.sandbox).toBe(true)
		expect(options.webPreferences.contextIsolation).toBe(true)
		expect(options.webPreferences.nodeIntegration).toBe(false)
		expect(renderActivation('darwin')).toBe('prohibited')
		expect(renderActivation('linux')).toBeUndefined()
		expect(renderActivation('win32')).toBeUndefined()
	})
})

describe('The render mode loads only its document and writes only its output', () => {
	it('The render mode cancels every other request', () => {
		expect(renderAllows('app://ttufx/index.html')).toBe(true)
		expect(renderAllows('app://ttufx/assets/board_wasm_bg.wasm')).toBe(true)
		expect(renderAllows('blob:app://ttufx/0f6d4c1e-8f43-4a8e-9d1b-1f2e3d4c5b6a')).toBe(true)
		expect(renderAllows('data:image/png;base64,iVBORw0KGgo=')).toBe(true)
		expect(renderAllows('https://example.com/font.woff2')).toBe(false)
		expect(renderAllows('http://localhost:5173/')).toBe(false)
		expect(renderAllows('file:///etc/passwd')).toBe(false)
		expect(renderAllows('ws://localhost:9222/')).toBe(false)
		// Another host of the application scheme is not the page.
		expect(renderAllows('app://print/x.html')).toBe(false)
	})

	it('A malformed render request is refused', () => {
		const malformed = [
			'not base64 at all!',
			Buffer.from('{not json', 'utf8').toString('base64'),
			encode({ ...VALID, out: undefined }),
			encode({ ...VALID, out: 'page.png' }),
			encode({ ...VALID, file: 'plan.ttufx' }),
			encode({ ...VALID, format: 'jpg' }),
			encode({ ...VALID, scale: 5 }),
			encode({ ...VALID, target: { layer: 'x' } }),
			encode({ ...VALID, target: { page: 'page-1', frame: 'f' } }),
			encode({ ...VALID, target: { selection: [] } }),
			encode({ ...VALID, version: 2 }),
			encode({ ...VALID, background: 'no' }),
			'',
		]
		for (const raw of malformed) expect(parseRenderRequest(raw), raw).toBeNull()
		expect(parseRenderRequest(encode(VALID))).toEqual({
			file: '/work/plan.ttufx',
			out: '/work/page.png',
			job: { target: { type: 'page', pageId: 'page-1' }, format: 'png' },
		})
		expect(
			parseRenderRequest(encode({ ...VALID, target: { frame: 'f-1' }, format: 'svg' }))?.job,
		).toEqual({ target: { type: 'frame', frameId: 'f-1' }, format: 'svg' })
		expect(
			parseRenderRequest(
				encode({ ...VALID, target: { selection: ['a', 'b'] }, scale: 3, background: false }),
			)?.job,
		).toEqual({
			target: { type: 'selection', ids: ['a', 'b'] },
			format: 'png',
			scale: 3,
			background: false,
		})
		expect(
			parseRenderRequest(encode({ ...VALID, target: { presentation: true }, format: 'pdf' }))?.job,
		).toEqual({ target: { type: 'presentation' }, format: 'pdf' })
	})
})

describe('The render mode loads only its document and writes only its output', () => {
	it('The job of a render carries no path', () => {
		const request = parseRenderRequest(
			encode({
				...VALID,
				file: '/work/secret folder/plan.ttufx',
				out: '/work/renders/page.png',
				target: { selection: ['a', 'b'] },
				scale: 3,
				background: false,
			}),
		)
		const job = JSON.stringify(request?.job)
		expect(job).not.toContain('/work')
		expect(job).not.toContain('secret folder')
		expect(job).not.toContain('renders')
		expect(job).not.toContain('plan.ttufx')
	})
})

describe('The render mode ends with a documented status', () => {
	it('Each cause has its status', () => {
		const causes = [
			'written',
			'malformed',
			'invalidFile',
			'unknownTarget',
			'tooLarge',
			'nothingToExport',
			'unwritable',
			'failed',
		] as const
		expect(causes.map(renderStatus)).toEqual([0, 64, 65, 66, 67, 68, 69, 70])
	})
})

describe('The names of the slide files', () => {
	it('numbers the slides in order, as ttufx reports them', () => {
		expect(slideNames(3, 'png')).toEqual(['slide-01.png', 'slide-02.png', 'slide-03.png'])
		const many = slideNames(120, 'svg')
		expect(many).toHaveLength(120)
		expect(many[0]).toBe('slide-001.svg')
		expect(many[9]).toBe('slide-010.svg')
		expect(many[119]).toBe('slide-120.svg')
	})
})
