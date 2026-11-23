import { describe, expect, it } from 'vitest'
import { type ExportSource, snapshotExport } from './build'

const EMPTY_PAGE = 'The Export dialog opened on an empty page exports the other pages'

/** A source with no drawn part, with the box and the clip given. */
const source = (rect?: { x: number; y: number; w: number; h: number }): ExportSource => ({
	parts: [],
	...(rect ? { box: rect, clip: rect } : {}),
	shadowFilter: undefined,
	assets: () => undefined,
	pictureUrl: () => undefined,
})

describe(EMPTY_PAGE, () => {
	const frame = { x: 0, y: 0, w: 1280, h: 720 }

	it('A page of frames only exports one of its frames: the rectangle alone, in every format', () => {
		for (const format of ['svg', 'png'] as const) {
			const snapshot = snapshotExport(source(frame), format)
			expect(snapshot?.box).toEqual(frame)
			expect(snapshot?.clip).toEqual(frame)
			expect(snapshot?.layers).toEqual([{ type: 'svg', groups: [], fontKeys: [], shadow: false }])
		}
	})

	it('No part and no box of a scope is still nothing to export', () => {
		expect(snapshotExport(source(), 'svg')).toBeNull()
		expect(snapshotExport(source(), 'png')).toBeNull()
	})
})
