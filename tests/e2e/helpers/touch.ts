import {
	type Browser,
	type BrowserContextOptions,
	type CDPSession,
	devices,
	type Page,
} from '@playwright/test'
import { openEditor, type Pt } from './editor'

/**
 * Touch devices on Chromium (change `mobile-touch`, design D11): the descriptors of an iPhone 13
 * (390 by 664, a phone) and of an iPad (gen 7) (810 by 1080, a tablet), without their
 * `defaultBrowserType`, so that they run in the `chromium` project. Taps go through
 * `page.touchscreen`; swipes and pinches through the DevTools protocol (`Input.dispatchTouchEvent`),
 * since Playwright has no multi-touch API.
 */
function descriptor(name: 'iPhone 13' | 'iPad (gen 7)'): BrowserContextOptions {
	const { defaultBrowserType: _, ...rest } = devices[name]
	return rest
}

export const PHONE = descriptor('iPhone 13')
export const TABLET = descriptor('iPad (gen 7)')

/** A page of its own browser context with the options of a device, on the board page. */
async function devicePage(
	browser: Browser,
	device: BrowserContextOptions,
	opts: { locale?: string; query?: string },
): Promise<Page> {
	const context = await browser.newContext({ ...device, locale: opts.locale ?? 'en-US' })
	const page = await context.newPage()
	await openEditor(page, opts.query ?? '')
	return page
}

/** A tablet page on the board page. */
export function tabletPage(
	browser: Browser,
	opts: { locale?: string; query?: string } = {},
): Promise<Page> {
	return devicePage(browser, TABLET, opts)
}

/** A phone page on the board page. */
export function phonePage(
	browser: Browser,
	opts: { locale?: string; query?: string } = {},
): Promise<Page> {
	return devicePage(browser, PHONE, opts)
}

/** One tap of a finger at a client point. */
export async function tap(page: Page, at: Pt): Promise<void> {
	await page.touchscreen.tap(at.x, at.y)
}

/** Two quick taps of a finger at a client point. */
export async function doubleTap(page: Page, at: Pt): Promise<void> {
	await page.touchscreen.tap(at.x, at.y)
	await page.touchscreen.tap(at.x, at.y)
}

type TouchPoint = { x: number; y: number; id: number }

/** One DevTools session per page, opened at its first touch. */
const sessions = new WeakMap<Page, CDPSession>()

async function touch(
	page: Page,
	type: 'touchStart' | 'touchMove' | 'touchEnd',
	points: TouchPoint[],
): Promise<void> {
	let session = sessions.get(page)
	if (!session) {
		session = await page.context().newCDPSession(page)
		sessions.set(page, session)
	}
	await session.send('Input.dispatchTouchEvent', {
		type,
		touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id })),
	})
}

const between = (a: Pt, b: Pt, t: number): Pt => ({
	x: a.x + (b.x - a.x) * t,
	y: a.y + (b.y - a.y) * t,
})

/**
 * How long a lifted finger waits before the next touch: Chromium on Linux makes no click for a tap
 * within its double-tap delay (300 ms) after a swipe, and a real finger never taps that fast
 * (change ci-online, design D3).
 */
const AFTER_LIFT_MS = 350

/**
 * One finger pressed at `from` (client point), moved to `to` in `steps` steps, then lifted, and
 * the double-tap delay waited out.
 */
export async function swipe(
	page: Page,
	from: Pt,
	to: Pt,
	opts: { steps?: number; lift?: boolean } = {},
): Promise<void> {
	const steps = opts.steps ?? 10
	await touch(page, 'touchStart', [{ ...from, id: 1 }])
	for (let i = 1; i <= steps; i++) {
		await touch(page, 'touchMove', [{ ...between(from, to, i / steps), id: 1 }])
	}
	if (opts.lift !== false) {
		await touch(page, 'touchEnd', [])
		await page.waitForTimeout(AFTER_LIFT_MS)
	}
}

/**
 * Two fingers pressed on a horizontal line about `centre` (client point), `d0` pixels apart, then
 * spread or pinched to `d1` pixels apart about `to` (the same centre by default), in `steps` steps,
 * then lifted.
 */
export async function pinch(
	page: Page,
	centre: Pt,
	d0: number,
	d1: number,
	opts: { steps?: number; to?: Pt } = {},
): Promise<void> {
	const steps = opts.steps ?? 10
	const end = opts.to ?? centre
	const fingers = (c: Pt, d: number): [TouchPoint, TouchPoint] => [
		{ x: c.x - d / 2, y: c.y, id: 1 },
		{ x: c.x + d / 2, y: c.y, id: 2 },
	]
	const [first, second] = fingers(centre, d0)
	await touch(page, 'touchStart', [first])
	await touch(page, 'touchStart', [first, second])
	for (let i = 1; i <= steps; i++) {
		const t = i / steps
		await touch(page, 'touchMove', fingers(between(centre, end, t), d0 + (d1 - d0) * t))
	}
	await touch(page, 'touchEnd', [])
}

/** Presses a second finger at `at` (client point) while the finger of an unfinished swipe is down. */
export async function secondFinger(page: Page, held: Pt, at: Pt): Promise<void> {
	await touch(page, 'touchStart', [
		{ ...held, id: 1 },
		{ ...at, id: 2 },
	])
	await touch(page, 'touchEnd', [])
}

/** Lifts every finger still down. */
export async function endTouches(page: Page): Promise<void> {
	await touch(page, 'touchEnd', [])
}
