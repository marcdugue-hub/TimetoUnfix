import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * `main.ts` cannot be imported without Electron, so its order is checked on its text (spec
 * `desktop-shell`, "The application is called TimeToUnfix", design D2).
 */
const source = readFileSync(new URL('./main.ts', import.meta.url), 'utf8')

describe('The application is called TimeToUnfix', () => {
	it('names the application with the product constant before anything reads its name', () => {
		const setName = source.indexOf('app.setName(APP_TITLE)')
		expect(setName, 'main.ts calls app.setName(APP_TITLE)').toBeGreaterThan(-1)
		expect(source).toMatch(/import \{[^}]*\bAPP_TITLE\b[^}]*\} from '\.\/window'/)
		for (const later of [
			'requestSingleInstanceLock',
			'registerSchemesAsPrivileged',
			'whenReady',
		]) {
			const at = source.indexOf(later)
			expect(at, `main.ts uses ${later}`).toBeGreaterThan(-1)
			expect(setName, `app.setName comes before ${later}`).toBeLessThan(at)
		}
	})

	it('calls it once', () => {
		expect(source.split('app.setName(').length - 1).toBe(1)
	})
})
