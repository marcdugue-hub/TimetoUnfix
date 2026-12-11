import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_TOKENS } from './tokens'

/** The stylesheet of the placeholder theme of the deployment example (change `server-theme`). */
const DEPLOY_THEME_CSS = join(__dirname, '..', '..', '..', 'deploy', 'theme', 'theme.css')

describe('The deployment example holds a placeholder theme', () => {
	it('The deployment example holds a placeholder theme › The example theme sets only public tokens', () => {
		expect(existsSync(DEPLOY_THEME_CSS), DEPLOY_THEME_CSS).toBe(true)
		const css = readFileSync(DEPLOY_THEME_CSS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
		const set = [...css.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1] ?? '')
		expect(set.length).toBeGreaterThan(0)
		expect(set.filter((name) => !THEME_TOKENS.includes(name))).toEqual([])
		expect(set).not.toContain('--ttufx-font-base')
	})
})
