import { describe, expect, it } from 'vitest'
import { dictionaries, type Key, translate } from '../../i18n'
import { fitInCell, legendGeometry, legendHeaderSize, rowName } from './legend'

const LAYOUT = { width: 300, padding: 12, header: 32, row: 28, cell: 24 }

describe('The geometry of the legend', () => {
	it('is 300 wide and 56 plus 28 a row high', () => {
		expect(legendGeometry(LAYOUT, 0).height).toBe(84)
		expect(legendGeometry(LAYOUT, 1).height).toBe(84)
		expect(legendGeometry(LAYOUT, 3).height).toBe(140)
		expect(legendGeometry(LAYOUT, 3).width).toBe(300)
	})

	it('puts the header at the padding and the rows under it, one line each', () => {
		const g = legendGeometry(LAYOUT, 3)
		expect(g.header).toEqual({ x: 12, y: 12 + 32 / 2 })
		expect(g.rows.map((r) => r.top)).toEqual([44, 72, 100])
		for (const r of g.rows) {
			expect(r.cell).toEqual({ x: 12, y: r.top + 2, size: 24 })
			expect(r.name.x).toBe(12 + 24 + 8)
			expect(r.name.y).toBe(r.top + 14)
		}
	})

	it('gives the empty legend one line at the place of the first row', () => {
		const g = legendGeometry(LAYOUT, 0)
		expect(g.rows).toHaveLength(0)
		expect(g.empty).toEqual({ x: 12, y: 44 + 14 })
	})

	it('cuts the names at the right padding, so that no name widens the card', () => {
		const g = legendGeometry(LAYOUT, 2)
		expect(g.clip.x).toBe(12 + 24 + 8)
		expect(g.clip.x + g.clip.w).toBe(300 - 12)
		expect(g.clip.y).toBe(0)
		expect(g.clip.h).toBe(g.height)
	})
})

describe('The miniature of a kind', () => {
	it('keeps the ratio of the kind and centres it in the cell', () => {
		expect(fitInCell({ w: 28, h: 28 }, 24)).toEqual({ x: 0, y: 0, w: 24, h: 24 })
		const bar = fitInCell({ w: 452, h: 44 }, 24)
		expect(bar.w).toBe(24)
		expect(bar.h).toBeCloseTo((24 * 44) / 452)
		expect(bar.y).toBeCloseTo((24 - bar.h) / 2)
		const forum = fitInCell({ w: 143, h: 226 }, 24)
		expect(forum.h).toBe(24)
		expect(forum.w).toBeCloseTo((24 * 143) / 226)
		expect(forum.x).toBeCloseTo((24 - forum.w) / 2)
	})
})

describe('The name of a row', () => {
	const tr = (language: 'en' | 'fr') => (key: Key) => translate(language, key)

	it('is the name of the kind for a type', () => {
		expect(rowName({ nameKey: 'kind.crewGovernance' }, tr('en'))).toBe('Governance Crew')
		expect(rowName({ nameKey: 'kind.crewGovernance' }, tr('fr'))).toBe('Crew gouvernance')
	})

	it('carries the number and the name for a stage from 1 to 10', () => {
		const row = { number: 3, nameKey: 'stage.3' }
		expect(rowName(row, tr('en'))).toBe('Stage 3: Formation')
		expect(rowName(row, tr('fr'))).toBe('Étape 3 : Constitution')
	})

	it('carries the number alone above the tenth stage', () => {
		const row = { number: 12, nameKey: 'badge.nameAbove' }
		expect(rowName(row, tr('en'))).toBe('Stage 12')
		expect(rowName(row, tr('fr'))).toBe('Étape 12')
	})

	it('names the two markers from the dictionaries', () => {
		expect(rowName({ nameKey: 'legend.baseMarker' }, tr('fr'))).toBe('Marqueur de Base')
		expect(dictionaries.en['legend.lead']).toBe('Lead')
	})
})

describe('The names of the legend follow the legend size of the document', () => {
	it('The header is rounded', () => {
		expect(legendHeaderSize(10)).toBe(12)
		expect(legendHeaderSize(20)).toBe(23)
		expect(legendHeaderSize(12)).toBe(14)
	})
})
