import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CREDITS } from './credits'

/**
 * The credits of the Licenses and credits tab (change `help-dialog`, design D5). The test reads
 * the files that own the licenses, so a license change in the repository fails a test instead of
 * shipping a wrong credit.
 */

const ROOT = join(__dirname, '../../../../..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const assets = read('assets/README.md')
const pictos = read('assets/pictos/README.md')
const packageJson = JSON.parse(read('package.json')) as {
	license: string
	homepage: string
}

describe('The credits of the Help dialog', () => {
	it('lists the ten credits in the order of the spec', () => {
		expect(CREDITS.map((credit) => credit.id)).toEqual([
			'application',
			'unfix',
			'cards',
			'fonts',
			'roboto',
			'selawik',
			'avatars',
			'lucide',
			'tabler',
			'drawings',
		])
	})

	it('gives every credit a unique id and no empty field', () => {
		expect(new Set(CREDITS.map((credit) => credit.id)).size).toBe(CREDITS.length)
		for (const credit of CREDITS) {
			for (const field of ['name', 'source', 'license', 'url'] as const) {
				expect(credit[field].trim(), `${credit.id}: ${field}`).not.toBe('')
			}
		}
	})

	it('opens every link over https', () => {
		for (const credit of CREDITS) expect(credit.url, credit.id).toMatch(/^https:\/\/[^ ]+$/)
	})

	it('takes the license and the address of the application from package.json', () => {
		const application = CREDITS.find((credit) => credit.id === 'application')
		expect(application?.license).toBe(packageJson.license)
		expect(application?.url).toBe(packageJson.homepage)
		expect(application?.name).toBe('TimeToUnfix')
		expect(application?.source).toBe("Marc Dugué, Le sens de l'IA")
	})

	it('names the drawings of the project after the product', () => {
		const drawings = CREDITS.find((credit) => credit.id === 'drawings')
		expect(drawings?.name).toBe('Drawings of TimeToUnfix')
		expect(drawings?.source).toBe('TimeToUnfix')
	})

	it('credits the official cards after the unFIX content, from the row of assets/README.md', () => {
		const cards = CREDITS.find((credit) => credit.id === 'cards')
		expect(cards?.name).toBe('Official unFIX cards')
		expect(cards?.source).toBe('unFIX / M3K (© M3K)')
		expect(cards?.license).toBe('CC BY-NC-SA')
		expect(cards?.url).toBe('https://unfix.com/')
		const row = assets.split('\n').find((line) => line.includes('`cards/`'))
		expect(row, 'the row of the cards in assets/README.md').toBeDefined()
		expect(row).toContain(cards?.license ?? 'no license')
		expect(row).toContain('Bundled')
	})

	it('names the licenses the assets hold', () => {
		const fonts = CREDITS.find((credit) => credit.id === 'fonts')
		expect(fonts?.license).toBe('SIL OFL 1.1')
		expect(assets).toContain(fonts?.license ?? 'no license')
		const avatars = CREDITS.find((credit) => credit.id === 'avatars')
		expect(avatars?.name).toBe('Fluent Emoji')
		const row = assets.split('\n').find((line) => line.includes('avatars/smyley/'))
		expect(row, 'the row of the avatars in assets/README.md').toBeDefined()
		expect(row).toContain(avatars?.license ?? 'no license')
	})

	it('credits the fonts of the sign-in buttons under the licenses the repository holds', () => {
		const roboto = CREDITS.find((credit) => credit.id === 'roboto')
		expect(roboto).toMatchObject({
			name: 'Roboto',
			source: '@fontsource',
			license: 'SIL OFL 1.1',
			url: 'https://fontsource.org/fonts/roboto',
		})
		const robotoPackage = JSON.parse(read('node_modules/@fontsource/roboto/package.json')) as {
			license: string
		}
		expect(robotoPackage.license).toBe('OFL-1.1')
		const selawik = CREDITS.find((credit) => credit.id === 'selawik')
		expect(selawik).toMatchObject({
			name: 'Selawik',
			source: 'Microsoft',
			license: 'SIL OFL 1.1',
			url: 'https://github.com/microsoft/Selawik',
		})
		expect(read('assets/fonts/selawik/LICENSE.txt')).toContain('SIL Open Font License, Version 1.1')
		expect(assets).toContain('Roboto')
		expect(assets).toContain('Selawik')
	})

	it('names the licenses of the two pictogram sets and of the drawings', () => {
		const rows = pictos
			.split('\n')
			.map((line) => line.split('|').map((cell) => cell.trim()))
			.filter((cells) => /^`[^`]+\.svg`$/.test(cells[1] ?? ''))
		const licenseOf = (set: string) =>
			rows.find((cells) => (cells[4] ?? '').startsWith(set))?.[5] ?? 'no row'
		expect(licenseOf('Lucide')).toBe(CREDITS.find((credit) => credit.id === 'lucide')?.license)
		expect(licenseOf('Tabler')).toBe(CREDITS.find((credit) => credit.id === 'tabler')?.license)
		expect(licenseOf('TimeToUnfix')).toBe(
			CREDITS.find((credit) => credit.id === 'drawings')?.license,
		)
	})
})
