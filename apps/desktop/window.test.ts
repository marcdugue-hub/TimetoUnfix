import { describe, expect, it, vi } from 'vitest'
import {
	APP_TITLE,
	bringToFront,
	CASCADE_STEP,
	cascade,
	relayFullScreenLeft,
	titleFor,
} from './window'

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
		expect(APP_TITLE).toBe('TimeToUnfix')
	})

	it('names the file when the document has no title', () => {
		expect(titleFor(undefined, 'plan.ttufx')).toBe('plan.ttufx - TimeToUnfix')
		expect(titleFor(null, 'other.ttufx')).toBe('other.ttufx - TimeToUnfix')
	})

	it('puts the document title first, with or without a file', () => {
		expect(titleFor('Plan 2027', 'plan.ttufx')).toBe('Plan 2027 - TimeToUnfix')
		expect(titleFor('Plan 2027', undefined)).toBe('Plan 2027 - TimeToUnfix')
	})

	it('treats an emptied title as no title', () => {
		expect(titleFor('', 'plan.ttufx')).toBe('plan.ttufx - TimeToUnfix')
		expect(titleFor('', undefined)).toBe(APP_TITLE)
	})
})

describe('titleFor with a modified document', () => {
	it('puts the dot before the title of the document', () => {
		expect(titleFor('Plan 2027', 'plan.ttufx', true)).toBe('• Plan 2027 - TimeToUnfix')
	})

	it('puts the dot before the name of the file when the document has no title', () => {
		expect(titleFor(undefined, 'plan.ttufx', true)).toBe('• plan.ttufx - TimeToUnfix')
		expect(titleFor(null, 'other.ttufx', true)).toBe('• other.ttufx - TimeToUnfix')
	})

	it('puts the dot before the name of the application alone', () => {
		expect(titleFor(undefined, undefined, true)).toBe(`• ${APP_TITLE}`)
		expect(titleFor(null, undefined, true)).toBe('• TimeToUnfix')
	})

	it('composes exactly the same title without the dot', () => {
		expect(titleFor('Plan 2027', 'plan.ttufx', false)).toBe('Plan 2027 - TimeToUnfix')
		expect(titleFor(undefined, 'plan.ttufx', false)).toBe('plan.ttufx - TimeToUnfix')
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

describe('The window goes full screen for a presentation', () => {
	/** A window that keeps its listeners, so that the test can raise its events. */
	const windowFake = () => {
		const listeners = new Map<string, (() => void)[]>()
		const send = vi.fn()
		return {
			send,
			emit: (event: string) => {
				for (const listener of listeners.get(event) ?? []) listener()
			},
			window: {
				on: (event: string, listener: () => void) => {
					listeners.set(event, [...(listeners.get(event) ?? []), listener])
				},
				isDestroyed: () => false,
				webContents: { send },
			},
		}
	}

	it('The host tells the page that the window left full screen', () => {
		const first = windowFake()
		const second = windowFake()
		relayFullScreenLeft(first.window)
		relayFullScreenLeft(second.window)
		first.emit('leave-full-screen')
		expect(first.send).toHaveBeenCalledExactlyOnceWith('ttufx:full-screen-left')
		expect(second.send).not.toHaveBeenCalled()
		first.emit('enter-full-screen')
		expect(first.send).toHaveBeenCalledOnce()
	})
})
