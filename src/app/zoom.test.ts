import { describe, expect, it } from 'vitest'
import {
	atZoomMax,
	atZoomMin,
	CLUSTER_HEIGHT,
	CLUSTER_MARGIN,
	CLUSTER_WIDTH,
	clearOfZoomCluster,
	stepZoom,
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
