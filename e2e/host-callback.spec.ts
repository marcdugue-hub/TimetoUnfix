import { expect, test } from '@playwright/test'
import { openEditor } from './helpers'

/**
 * Risk C6 (informational): what a synchronous call from the WASM core into JavaScript costs.
 * This is the shape of text measurement for a post-it auto-fit (about 7 measures per fit in
 * decision 0008). The assertions are loose sanity bounds; the figures go to the report.
 */
test.describe('Harness', () => {
	test('Host callback cost', async ({ page }, testInfo) => {
		await openEditor(page)
		const figures = await page.evaluate(async () => {
			// @ts-expect-error served by the dev server; same module instance as the page's.
			const core = await import('/src/core-pkg/board.js')
			const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i % 97}`).join(' ')
			const short = words(10)
			const long = words(400)

			const probe = document.createElement('div')
			probe.style.cssText =
				'position:absolute;left:-9999px;top:0;width:300px;white-space:normal;line-height:1.3;font-family:sans-serif'
			document.body.append(probe)

			const empty = () => undefined
			const cheap = (text: string, size: number): [number, number] => [
				text.length * size * 0.5,
				size * 1.3,
			]
			const dom = (text: string, size: number): [number, number] => {
				probe.style.fontSize = `${size}px`
				probe.textContent = text
				const r = probe.getBoundingClientRect()
				return [r.width, r.height]
			}

			const time = (fn: () => void, repeat: number): number => {
				fn() // warm up
				const t0 = performance.now()
				for (let i = 0; i < repeat; i++) fn()
				return (performance.now() - t0) / repeat
			}
			const calls = 2000
			const perCallUs = (cb: (...a: never[]) => unknown, text: string, pass: boolean) =>
				(time(() => core.bench_host_callback(cb, text, calls, pass), 5) / calls) * 1000
			const perFitMs = (cb: (...a: never[]) => unknown, text: string) =>
				time(() => core.bench_host_callback(cb, text, 7, true), 200)

			const out = {
				emptyCallbackUs: perCallUs(empty, '', false),
				cheapShortTextUs: perCallUs(cheap as never, short, true),
				cheapLongTextUs: perCallUs(cheap as never, long, true),
				domShortTextUs: perCallUs(dom as never, short, true),
				domLongTextUs: perCallUs(dom as never, long, true),
				fitShortTextDomMs: perFitMs(dom as never, short),
				fitLongTextDomMs: perFitMs(dom as never, long),
				longTextBytes: long.length,
			}
			probe.remove()
			return out
		})
		console.log(JSON.stringify({ project: testInfo.project.name, ...figures }))
		await testInfo.attach('figures', {
			body: JSON.stringify(figures, null, 2),
			contentType: 'application/json',
		})
		for (const value of Object.values(figures)) expect(Number.isFinite(value)).toBe(true)
		expect(figures.emptyCallbackUs).toBeLessThan(1000)
		expect(figures.fitLongTextDomMs).toBeLessThan(33)
	})
})
