import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'
import config from '../playwright/playwright.config'

test('Cold builds › The web server has the same startup budget as the Rust test servers', () => {
	const servers = config.webServer
	if (!Array.isArray(servers)) throw new Error('Expected the three test servers')
	expect(servers.map((server) => server.timeout)).toEqual([300_000, 300_000, 300_000])
})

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

test('Browser CI › Share the web build and merge all four shard reports', () => {
	const workflow = readFileSync('.github/workflows/e2e.yml', 'utf8')
	expect(workflow.match(/needs: web$/gm) ?? []).toHaveLength(3)
	expect(workflow.match(/run: npm run build$/gm) ?? []).toHaveLength(1)
	expect(workflow).toContain('apps/editor/src/core-pkg')
	expect(workflow).toContain('playwright merge-reports')
	expect(workflow).toMatch(/shard-\$\{\{ matrix\.shard \}\}/)
	expect(workflow).not.toContain('strategy.job-index')
	expect(readFileSync('tests/e2e/online-client/start-served.sh', 'utf8')).toContain(
		'TTUFX_PREBUILT_WEB',
	)
	expect(readFileSync('tooling/playwright/playwright.config.ts', 'utf8')).toContain(
		'TTUFX_PREBUILT_WEB',
	)
})

test('Targeted checks › CI records the selection alongside full regression', () => {
	const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
	expect(ci).toContain('tooling/scripts/focus.ts --plan')
	expect(ci).toContain('npm run test:unit')
	expect(ci).toContain('npm run test:core')
	expect(readFileSync('.github/workflows/e2e.yml', 'utf8')).toContain('--shard=')
})

test('Shared web build › Signed-in servers use the same prebuilt page as the served board', () => {
	const helper = readFileSync('tests/e2e/helpers/auth.ts', 'utf8')
	expect(helper).toContain("process.env.TTUFX_PREBUILT_WEB === '1'")
	expect(helper).toContain("join(process.cwd(), 'temp', 'dist')")
	expect(helper).toContain('ttufx-e2e-web-')
})

test('Build outputs › The four root outputs live under temp/', () => {
	const read = (path: string) => readFileSync(path, 'utf8')
	expect(read('.cargo/config.toml')).toMatch(/^target-dir = "temp\/target"$/m)
	expect(read('vite.config.ts')).toContain("outDir: 'temp/dist'")
	expect(config.outputDir).toBe(resolve('temp/test-results'))
	for (const other of ['desktop', 'packaged', 'screens']) {
		expect(read(`tooling/playwright/playwright.${other}.config.ts`)).toContain(
			"outputDir: '../../temp/test-results'",
		)
	}
	expect(process.env.PLAYWRIGHT_BLOB_OUTPUT_DIR).toBe(resolve('temp/blob-report'))
	expect(read('.github/workflows/e2e.yml')).toContain('path: temp/blob-report/*.zip')
	expect(read('.gitignore')).toMatch(/^\/temp\/$/m)
	// The root outputs of a checkout built before temp/ stay ignored and out of the image.
	const legacy = ['/blob-report/', '/dist/', '/target/', '/test-results/']
	expect(read('.gitignore').split('\n')).toEqual(expect.arrayContaining(legacy))
	const docker = read('.dockerignore').split('\n')
	expect(docker).toEqual(expect.arrayContaining(['temp/*', '!temp/dist/', ...legacy]))
	expect(docker.indexOf('!temp/dist/')).toBeGreaterThan(docker.indexOf('temp/*'))
	expect(read('crates/board-server/Dockerfile')).toContain('COPY temp/dist /srv/web')
})
