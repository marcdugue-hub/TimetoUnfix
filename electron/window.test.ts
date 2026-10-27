import { describe, expect, it } from 'vitest'
import { APP_TITLE, bringToFront, CASCADE_STEP, cascade, titleFor } from './window'

const WORK = { x: 0, y: 25, width: 1920, height: 1055 }
const SIZE = { width: 1280, height: 800 }

describe('cascade', () => {
	it('puts a window a step down and to the right of the focused one', () => {
		const from = { x: 100, y: 100, width: 1280, height: 800 }
		expect(cascade(from, SIZE, WORK)).toEqual({ x: 100 + CASCADE_STEP, y: 100 + CASCADE_STEP })
	})

	it('has no position of its own without a focused window', () => {
		expect(cascade(undefined, SIZE, WORK)).toBeUndefined()
	})

	it('starts again at the corner of the work area when the next one would leave it', () => {
		const right = { x: 1920 - 1280 - 10, y: 100, width: 1280, height: 800 }
		expect(cascade(right, SIZE, WORK)).toEqual({ x: 0, y: 25 })
		const bottom = { x: 100, y: 25 + 1055 - 800 - 10, width: 1280, height: 800 }
		expect(cascade(bottom, SIZE, WORK)).toEqual({ x: 0, y: 25 })
	})

	it('keeps a window that fits exactly', () => {
		const from = { x: 0, y: 25, width: 800, height: 600 }
		const size = { width: 1920 - CASCADE_STEP, height: 1055 - CASCADE_STEP }
		expect(cascade(from, size, WORK)).toEqual({ x: CASCADE_STEP, y: 25 + CASCADE_STEP })
		expect(cascade(from, { width: size.width + 1, height: size.height }, WORK)).toEqual({
			x: 0,
			y: 25,
		})
	})

	it('puts a window that is larger than the work area at its corner', () => {
		const from = { x: 50, y: 50, width: 3000, height: 2000 }
		expect(cascade(from, { width: 3000, height: 2000 }, WORK)).toEqual({ x: 0, y: 25 })
	})

	it('works in a work area that is not at the origin', () => {
		const work = { x: -1920, y: 0, width: 1920, height: 1080 }
		const from = { x: -1900, y: 20, width: 800, height: 600 }
		expect(cascade(from, { width: 800, height: 600 }, work)).toEqual({
			x: -1900 + CASCADE_STEP,
			y: 20 + CASCADE_STEP,
		})
	})
})

describe('titleFor', () => {
	it('is the name of the application for a window with no file and no title', () => {
		expect(titleFor(undefined, undefined)).toBe(APP_TITLE)
		expect(titleFor(null, undefined)).toBe(APP_TITLE)
		expect(APP_TITLE).toBe('unFIX board')
	})

	it('names the file when the document has no title', () => {
		expect(titleFor(undefined, 'plan.ttufx')).toBe('plan.ttufx - unFIX board')
		expect(titleFor(null, 'other.ttufx')).toBe('other.ttufx - unFIX board')
	})

	it('puts the document title first, with or without a file', () => {
		expect(titleFor('Plan 2027', 'plan.ttufx')).toBe('Plan 2027 - unFIX board')
		expect(titleFor('Plan 2027', undefined)).toBe('Plan 2027 - unFIX board')
	})

	it('treats an emptied title as no title', () => {
		expect(titleFor('', 'plan.ttufx')).toBe('plan.ttufx - unFIX board')
		expect(titleFor('', undefined)).toBe(APP_TITLE)
	})
})

describe('titleFor with a modified document', () => {
	it('puts the dot before the title of the document', () => {
		expect(titleFor('Plan 2027', 'plan.ttufx', true)).toBe('• Plan 2027 - unFIX board')
	})

	it('puts the dot before the name of the file when the document has no title', () => {
		expect(titleFor(undefined, 'plan.ttufx', true)).toBe('• plan.ttufx - unFIX board')
		expect(titleFor(null, 'other.ttufx', true)).toBe('• other.ttufx - unFIX board')
	})

	it('puts the dot before the name of the application alone', () => {
		expect(titleFor(undefined, undefined, true)).toBe(`• ${APP_TITLE}`)
		expect(titleFor(null, undefined, true)).toBe('• unFIX board')
	})

	it('composes exactly the same title without the dot', () => {
		expect(titleFor('Plan 2027', 'plan.ttufx', false)).toBe('Plan 2027 - unFIX board')
		expect(titleFor(undefined, 'plan.ttufx', false)).toBe('plan.ttufx - unFIX board')
		expect(titleFor(undefined, undefined, false)).toBe(APP_TITLE)
	})
})

describe('bringToFront', () => {
	/** A window that records what the shell asked of it, as Electron's `BrowserWindow` would. */
	function fakeWindow(minimized: boolean) {
		const calls: string[] = []
		return {
			calls,
			window: {
				isMinimized: () => minimized,
				restore: () => {
					calls.push('restore')
					minimized = false
				},
				focus: () => calls.push('focus'),
			},
		}
	}

	it('restores a minimized window and then focuses it', () => {
		const { calls, window } = fakeWindow(true)
		bringToFront(window)
		expect(calls).toEqual(['restore', 'focus'])
	})

	it('only focuses a window that is not minimized', () => {
		const { calls, window } = fakeWindow(false)
		bringToFront(window)
		expect(calls).toEqual(['focus'])
	})
})
