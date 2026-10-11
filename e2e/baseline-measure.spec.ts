import { test } from '@playwright/test'
import { CREW, openEditor, toScreen } from './helpers'

/**
 * Informational baseline, not a scenario: frame time while dragging a Base with its
 * members among 10 Bases and about 200 shapes. Run with MEASURE=1; figures are recorded in
 * the findings and are not pass or fail.
 */
test.skip(!process.env.MEASURE, 'informational measure, run with MEASURE=1')

interface Stats {
	mean: number
	p95: number
	max: number
	frames: number
}

async function seedScene(page: import('@playwright/test').Page) {
	await page.evaluate((crew) => {
		const editor = window.__e2e?.editor
		if (!editor) throw new Error('no editor')
		const shapes: Record<string, unknown>[] = []
		let n = 0
		const addBase = (id: string, x: number, y: number) => {
			shapes.push({ id, type: 'spike-base', x, y, props: { w: 160, h: 160 } })
			for (let k = 0; k < 19; k++) {
				shapes.push({
					id: `shape:m${n++}`,
					type: crew,
					parentId: id,
					x: 20 + (k % 2) * 30,
					y: 14 + k * 7,
					props: { w: 90, h: 6 },
				})
			}
		}
		// Nine Bases in a 3 x 3 grid, plus the dragged one alone on the right.
		for (let i = 0; i < 9; i++)
			addBase(`shape:g${i}`, 40 + (i % 3) * 200, 60 + Math.floor(i / 3) * 190)
		addBase('shape:drag', 900, 160)
		window.__e2e?.bypass(() => {
			editor.run(() => editor.createShapes(shapes as never), { history: 'ignore' })
		})
		editor.selectNone()
	}, CREW)
}

async function measure(
	page: import('@playwright/test').Page,
	from: { x: number; y: number },
	to: { x: number; y: number },
	steps: number,
): Promise<Stats> {
	await page.evaluate(() => {
		const w = window as unknown as { __frames: number[]; __gen: number }
		w.__frames = []
		w.__gen = (w.__gen ?? 0) + 1
		const gen = w.__gen
		const tick = (t: number) => {
			if (w.__gen !== gen) return
			w.__frames.push(t)
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	const a = await toScreen(page, from)
	const b = await toScreen(page, to)
	await page.mouse.move(a.x, a.y)
	await page.mouse.down()
	for (let i = 1; i <= steps; i++) {
		await page.mouse.move(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)
		await page.waitForTimeout(16)
	}
	await page.mouse.up()
	return page.evaluate(() => {
		const w = window as unknown as { __frames: number[]; __gen: number }
		w.__gen += 1
		const dts = w.__frames.slice(1).map((t, i) => t - (w.__frames[i] as number))
		const sorted = [...dts].sort((x, y) => x - y)
		const mean = dts.reduce((s, v) => s + v, 0) / dts.length
		return {
			mean: Math.round(mean * 10) / 10,
			p95: Math.round((sorted[Math.floor(sorted.length * 0.95)] ?? 0) * 10) / 10,
			max: Math.round((sorted[sorted.length - 1] ?? 0) * 10) / 10,
			frames: dts.length,
		}
	})
}

test('Baseline drag frame time', async ({ page }, info) => {
	await openEditor(page)
	await seedScene(page)
	const count = await page.evaluate(() => window.__e2e?.editor.getCurrentPageShapes().length)

	// Grab point on the upper-left diagonal of the dragged Base (160 px, at 900,160).
	const grab = { x: 900 + 80 - 80 * Math.SQRT1_2, y: 160 + 80 - 80 * Math.SQRT1_2 }
	const setRule = (on: boolean) =>
		page.evaluate((enabled) => {
			const editor = window.__e2e?.editor
			editor?.updateDocumentSettings({
				meta: { ...(editor.getDocumentSettings().meta ?? {}), baseNonOverlap: enabled },
			})
		}, on)

	// Free movement: a vertical line, far from the grid.
	const freeTo = { x: grab.x, y: grab.y + 300 }
	await setRule(false)
	const off = await measure(page, grab, freeTo, 60)
	// Back to the start (rule off), then the same path with the rule on.
	await measure(page, freeTo, grab, 20)
	await setRule(true)
	const onFree = await measure(page, grab, freeTo, 60)
	await measure(page, freeTo, grab, 20)
	// Engaged: drag left into the grid and keep going, so the clamp bisects on most frames.
	const toGrid = { x: grab.x - 600, y: grab.y }
	const engaged = await measure(page, grab, toGrid, 60)

	// Synchronous cost of one store operation that moves the Base, rendering excluded: the
	// side effects of the rule run inside it. Same three situations as above.
	const opCost = async (enabled: boolean, dx: number, label: string) => {
		await setRule(enabled)
		return page.evaluate(
			({ dxPerOp, name }) => {
				const editor = window.__e2e?.editor
				if (!editor) throw new Error('no editor')
				const base = editor.getShape('shape:drag' as never) as { x: number; y: number }
				const x0 = base.x
				const times: number[] = []
				for (let i = 1; i <= 120; i++) {
					const t0 = performance.now()
					editor.updateShape({
						id: 'shape:drag' as never,
						type: 'spike-base' as never,
						x: x0 + dxPerOp * i,
					})
					times.push(performance.now() - t0)
				}
				editor.updateShape({ id: 'shape:drag' as never, type: 'spike-base' as never, x: x0 })
				const sorted = [...times].sort((a, b) => a - b)
				const mean = times.reduce((s, v) => s + v, 0) / times.length
				return {
					name,
					meanMs: Math.round(mean * 100) / 100,
					p95Ms: Math.round((sorted[Math.floor(sorted.length * 0.95)] ?? 0) * 100) / 100,
					maxMs: Math.round((sorted[sorted.length - 1] ?? 0) * 100) / 100,
				}
			},
			{ dxPerOp: dx, name: label },
		)
	}
	const ops = [
		await opCost(false, 0, 'ruleOff'),
		await opCost(true, 0, 'ruleOnNoChange'),
		await opCost(true, 1, 'ruleOnFreeMove'),
		await opCost(true, -6, 'ruleOnEngaged'),
	]
	console.log('MEASURE-OPS', info.project.name, JSON.stringify(ops))

	console.log(
		'MEASURE',
		info.project.name,
		JSON.stringify({ shapes: count, ruleOff: off, ruleOnFree: onFree, ruleOnEngaged: engaged }),
	)
})
