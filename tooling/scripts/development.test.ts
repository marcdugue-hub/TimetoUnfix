import { expect, test } from 'vitest'
import config from '../playwright/playwright.config'

test('Cold builds › The web server has the same startup budget as the Rust test servers', () => {
	const servers = config.webServer
	if (!Array.isArray(servers)) throw new Error('Expected the three test servers')
	expect(servers.map((server) => server.timeout)).toEqual([300_000, 300_000, 300_000])
})

import { readFileSync } from 'node:fs'

test('Distributed files › Asset changes run integration and packaging checks', () => {
	for (const job of ['ci', 'e2e', 'package-smoke']) {
		const workflow = readFileSync(`.github/workflows/${job}.yml`, 'utf8')
		expect(workflow.split('  pull_request:')[0]).not.toContain('"assets/**"')
		if (job === 'package-smoke') {
			expect(workflow.split('  pull_request:')[1]).toContain('"assets/**"')
		} else {
			expect(workflow).not.toContain('"assets/**"')
		}
		expect(workflow).not.toContain('"**/*.md"')
	}
})
