import { describe, expect, it } from 'vitest'
import {
	atZoomMax,
	atZoomMin,
	CLUSTER_HEIGHT,
	CLUSTER_MARGIN,
	CLUSTER_WIDTH,
	clearOfZoomCluster,
	fitCamera,
	stepZoom,
	unionBox,
	wholePercent,
	wholePercentText,
} from './zoom'

describe('The zoom percentage', () => {
	it('rounds the camera zoom to a whole percent, half up', () => {
		expect(wholePercent(0.8737)).toBe(87)
		expect(wholePercent(8)).toBe(800)
		expect(wholePercent(0.05)).toBe(5)
		expect(wholePercent(0.9949)).toBe(99)
		expect(wholePercent(0.995)).toBe(100)
	})

	it('writes digits, a space and a percent sign', () => {
		expect(wholePercentText(0.8737)).toBe('87 %')
		expect(wholePercentText(1)).toBe('100 %')
	})
})

describe('A ten-point step', () => {
	it('adds ten points from a round level', () => {
		expect(stepZoom(1, 1)).toBe(1.1)
	})

	it('rounds up to the next ten points', () => {
		expect(stepZoom(0.58, 1)).toBe(0.7)
	})

	it('rounds half a step up', () => {
		expect(stepZoom(0.95, 1)).toBe(1.1)
	})

	it('rounds a subtraction up to the previous ten points', () => {
		expect(stepZoom(1.06, -1)).toBe(1)
	})

	it('starts from the actual zoom, never from the displayed value', () => {
		expect(stepZoom(1.246, 1)).toBe(1.3)
	})

	it('stops at 5 %', () => {
		expect(stepZoom(0.1, -1)).toBe(0.05)
		expect(stepZoom(0.05, -1)).toBe(0.05)
	})

	it('stops at 800 %', () => {
		expect(stepZoom(7.9, 1)).toBe(8)
		expect(stepZoom(8, 1)).toBe(8)
	})

	it('knows the bounds of the buttons', () => {
		expect(atZoomMin(0.05)).toBe(true)
		expect(atZoomMin(0.0501)).toBe(false)
		expect(atZoomMax(8)).toBe(true)
		expect(atZoomMax(7.999)).toBe(false)
	})
})

describe('A floating toolbar clears the zoom cluster', () => {
	const room = { width: 1152, height: 720 }

	it('moves a bar in the corner above the cluster', () => {
		const rect = { x: 1000, y: 650, w: 200, h: 40 }
		expect(clearOfZoomCluster(rect, room)).toEqual({
			...rect,
			y: room.height - CLUSTER_MARGIN - CLUSTER_HEIGHT - 8 - rect.h,
		})
	})

	it('moves a bar with no room above to the left of the cluster', () => {
		const small = { width: 1152, height: 200 }
		const rect = { x: 1000, y: 140, w: 200, h: 140 }
		expect(clearOfZoomCluster(rect, small)).toEqual({
			...rect,
			x: small.width - CLUSTER_MARGIN - CLUSTER_WIDTH - 8 - rect.w,
		})
	})

	it('leaves a bar far from the corner alone', () => {
		const rect = { x: 100, y: 100, w: 200, h: 40 }
		expect(clearOfZoomCluster(rect, room)).toEqual(rect)
	})
})

/** The camera of the fit (change `zoom-shortcuts-fit`, design D4): pure, no DOM. */
describe('Shift and 1 fits the content of the page', () => {
	const area = { w: 1000, h: 600 }

	describe('fitCamera', () => {
		it('fits a box by its width and centres it', () => {
			const camera = fitCamera({ x: 100, y: 200, w: 2000, h: 100 }, area)
			expect(camera.zoom).toBeCloseTo((1000 - 96) / 2000, 12)
			expect(camera.centerX).toBe(1100)
			expect(camera.centerY).toBe(250)
		})

		it('fits a box by its height', () => {
			const camera = fitCamera({ x: -50, y: -400, w: 100, h: 1000 }, area)
			expect(camera.zoom).toBeCloseTo((600 - 96) / 1000, 12)
			expect(camera.centerX).toBe(0)
			expect(camera.centerY).toBe(100)
		})

		it('keeps the zoom between 5 % and 800 %', () => {
			expect(fitCamera({ x: 0, y: 0, w: 100000, h: 10 }, area).zoom).toBe(0.05)
			expect(fitCamera({ x: 0, y: 0, w: 10, h: 10 }, area).zoom).toBe(8)
		})

		it('fits by the other side when one side is zero, and at 800 % when both are', () => {
			expect(fitCamera({ x: 0, y: 0, w: 0, h: 1000 }, area).zoom).toBeCloseTo((600 - 96) / 1000, 12)
			expect(fitCamera({ x: 0, y: 0, w: 2000, h: 0 }, area).zoom).toBeCloseTo(
				(1000 - 96) / 2000,
				12,
			)
			expect(fitCamera({ x: 30, y: 40, w: 0, h: 0 }, area)).toEqual({
				centerX: 30,
				centerY: 40,
				zoom: 8,
			})
		})

		it('gives 100 % about the origin for no box', () => {
			expect(fitCamera(null, area)).toEqual({ centerX: 0, centerY: 0, zoom: 1 })
		})

		it('takes the margin as an argument, 48 by default', () => {
			const box = { x: 0, y: 0, w: 2000, h: 100 }
			expect(fitCamera(box, area).zoom).toBe(fitCamera(box, area, 48).zoom)
			expect(fitCamera(box, area, 0).zoom).toBeCloseTo(0.5, 12)
			expect(fitCamera(box, area, 100).zoom).toBeCloseTo(0.4, 12)
		})

		it('does not round the zoom', () => {
			const zoom = fitCamera({ x: 0, y: 0, w: 1234, h: 100 }, area).zoom
			expect(zoom).toBeCloseTo((1000 - 96) / 1234, 12)
			expect(Math.round(zoom * 100)).not.toBe(zoom * 100)
		})
	})

	describe('unionBox', () => {
		it('is the smallest box that holds every box', () => {
			expect(
				unionBox([
					{ x: 0, y: 0, w: 10, h: 10 },
					{ x: 100, y: -20, w: 50, h: 30 },
					{ x: -5, y: 40, w: 1, h: 1 },
				]),
			).toEqual({ x: -5, y: -20, w: 155, h: 61 })
		})

		it('is the box itself for one box, and null for none', () => {
			expect(unionBox([{ x: 1, y: 2, w: 3, h: 4 }])).toEqual({ x: 1, y: 2, w: 3, h: 4 })
			expect(unionBox([])).toBeNull()
		})
	})
})
