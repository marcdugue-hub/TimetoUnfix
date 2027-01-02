import { expect, test } from 'vitest'
import config from '../playwright/playwright.config'

test('Cold builds › The web server has the same startup budget as the Rust test servers', () => {
	const servers = config.webServer
	if (!Array.isArray(servers)) throw new Error('Expected the three test servers')
	expect(servers.map((server) => server.timeout)).toEqual([300_000, 300_000, 300_000])
})
