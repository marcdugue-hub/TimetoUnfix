import { modifier, postIt, seed } from '../e2e/helpers'
import { stubOpenExternal } from './helpers/external'
import { expect, test } from './helpers/session'

test.describe('Links open outside the application', () => {
	test('A link opens outside', async ({ start }) => {
		const s = await start()
		const external = await stubOpenExternal(s.app)
		await seed(s.page, { shapes: [postIt('P', 100, 100, 200, 200, '[unFIX](https://unfix.com)')] })
		await s.page
			.getByTestId('text-P')
			.locator('a')
			.click({ modifiers: [await modifier(s.page)] })
		await expect.poll(() => external.calls()).toEqual(['https://unfix.com/'])
		// A link opens in the system's application: no window of this one.
		expect(s.app.windows()).toHaveLength(1)
	})

	test('Another scheme is refused by the shell', async ({ start }) => {
		const s = await start()
		const external = await stubOpenExternal(s.app)
		await s.page.evaluate(() => {
			// The page is not trusted to check: whatever it asks, the shell checks again.
			for (const url of [
				'file:///etc/passwd',
				'javascript:alert(1)',
				'ftp://unfix.com/',
				'data:text/html,x',
				'app://ttufx/index.html',
				'x-unknown:thing',
			])
				window.ttufx?.openExternal(url)
			window.ttufx?.openExternal('https://unfix.com/after')
		})
		// The calls are answered in order: when the last one is seen, the others were judged.
		await expect.poll(() => external.calls()).toEqual(['https://unfix.com/after'])
	})
})
