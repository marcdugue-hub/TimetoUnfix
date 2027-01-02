import { describe, expect, it } from 'vitest'
import { deviceClass } from './device'

describe('deviceClass', () => {
	it('coarse and short side 390 is a phone', () => {
		expect(deviceClass({ shell: false, coarse: true, shortSide: 390 })).toBe('phone')
	})
	it('coarse and short side 599 is a phone', () => {
		expect(deviceClass({ shell: false, coarse: true, shortSide: 599 })).toBe('phone')
	})
	it('coarse and short side 600 is a tablet', () => {
		expect(deviceClass({ shell: false, coarse: true, shortSide: 600 })).toBe('tablet')
	})
	it('coarse and short side 810 is a tablet', () => {
		expect(deviceClass({ shell: false, coarse: true, shortSide: 810 })).toBe('tablet')
	})
	it('fine and short side 390 is a desktop', () => {
		expect(deviceClass({ shell: false, coarse: false, shortSide: 390 })).toBe('desktop')
	})
})

describe('The page knows whether it runs on a phone, a tablet or a desktop', () => {
	it('The page knows whether it runs on a phone, a tablet or a desktop › The desktop app is always a desktop', () => {
		expect(deviceClass({ shell: true, coarse: true, shortSide: 390 })).toBe('desktop')
		expect(deviceClass({ shell: true, coarse: true, shortSide: 810 })).toBe('desktop')
	})
})
