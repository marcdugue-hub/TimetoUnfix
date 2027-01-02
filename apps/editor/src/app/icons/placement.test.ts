import { describe, expect, it } from 'vitest'
import { iconPlacement } from './placement'

const spec = (anchor: 'rightCenter' | 'bottomCenter' | 'bottomCenterOnEdge') => ({
	size: 28,
	gap: 8,
	anchor,
})

describe('The anchor of a pictogram', () => {
	it('puts a right-center pictogram inside the right end, vertically centered', () => {
		expect(iconPlacement(spec('rightCenter'), 452, 44)).toEqual({ x: 416, y: 8 })
	})

	it('puts a bottom-center pictogram inside the bottom, horizontally centered', () => {
		expect(iconPlacement(spec('bottomCenter'), 56, 266)).toEqual({ x: 14, y: 230 })
	})

	it('puts the house of a Base astride the bottom edge', () => {
		const { x, y } = iconPlacement(spec('bottomCenterOnEdge'), 416, 400)
		expect(x).toBe(194)
		expect(y).toBe(386)
		expect(y).toBeLessThan(400)
		expect(y + 28).toBeGreaterThan(400)
	})

	it('depends on the box and the kind, never on the proportions of the box', () => {
		// A bar made taller than wide keeps its pictogram at the right end.
		expect(iconPlacement(spec('rightCenter'), 44, 452)).toEqual({ x: 8, y: 212 })
	})
})
