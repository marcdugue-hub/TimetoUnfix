import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import init, { Board } from '../../core-pkg/board'
import { UI_ICON_KEYS } from './keys'

/**
 * The pictograms are the open-license placeholder set of `assets/pictos/` (spec `shape-icons`,
 * "Pictograms come from the open-license placeholder set"). The keys of the kinds are read from
 * the table the core compiles, so that a kind cannot name a pictogram that is not there.
 */
const PICTOS = join(__dirname, '../../../../../assets/pictos')

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
})

interface Row {
	file: string
	upstream: string
	set: string
	license: string
}

/** The rows of the table of `assets/pictos/README.md`: file, concept, upstream, set, license. */
function readmeRows(): Row[] {
	const rows: Row[] = []
	for (const line of readFileSync(join(PICTOS, 'README.md'), 'utf8').split('\n')) {
		const cells = line.split('|').map((c) => c.trim())
		const file = /^`([^`]+\.svg)`$/.exec(cells[1] ?? '')?.[1]
		if (!file) continue
		rows.push({
			file,
			upstream: cells[3] ?? '',
			set: cells[4] ?? '',
			license: cells[5] ?? '',
		})
	}
	return rows
}

const files = () => readdirSync(PICTOS).filter((f) => f.endsWith('.svg'))

describe('The pictogram files', () => {
	it('has a row in the README for every file, with its upstream name, set and license', () => {
		const rows = new Map(readmeRows().map((r) => [r.file, r]))
		for (const file of files()) {
			const row = rows.get(file)
			expect(row, `${file} has no row in assets/pictos/README.md`).toBeDefined()
			expect(row?.upstream, `${file}: upstream name`).not.toBe('')
			expect(row?.set, `${file}: set`).not.toBe('')
			expect(row?.license, `${file}: license`).toMatch(/^(ISC|MIT)$/)
		}
	})

	it('has a file for every row of the README', () => {
		for (const row of readmeRows()) expect(existsSync(join(PICTOS, row.file)), row.file).toBe(true)
	})

	it('takes its color from the page: every pictogram draws with currentColor', () => {
		for (const file of files()) {
			expect(readFileSync(join(PICTOS, file), 'utf8'), file).toContain('currentColor')
		}
	})

	it('has a 24 by 24 view box, the size the scene and the tiles scale from', () => {
		for (const file of files()) {
			expect(readFileSync(join(PICTOS, file), 'utf8'), file).toMatch(/viewBox="0 0 24 24"/)
		}
	})
})

describe('The keys', () => {
	it('resolves the pictogram of every kind to a file', () => {
		const { kinds } = new Board().definitions()
		const keys = kinds.flatMap((d) => (d.icon ? [d.icon.key] : []))
		expect(keys.length).toBe(26)
		for (const key of keys) expect(existsSync(join(PICTOS, `${key}.svg`)), key).toBe(true)
	})

	it('declares the four pictograms of the Turf types, with their set and their license', () => {
		const rows = new Map(readmeRows().map((r) => [r.file, r]))
		const turf = new Board()
			.definitions()
			.kinds.filter((d) => d.family === 'turf' && !d.legacy)
			.map((d) => d.icon?.key)
		expect(turf).toEqual([
			'turf-team-of-teams',
			'turf-house',
			'turf-product-area',
			'turf-business-unit',
		])
		for (const key of turf) {
			const row = rows.get(`${key}.svg`)
			expect(row, key).toBeDefined()
			expect(row?.upstream.trim(), key).not.toBe('')
			expect(row?.set.trim(), key).not.toBe('')
			expect(row?.license, key).toMatch(/^(ISC|MIT)$/)
		}
	})

	it('resolves the pictogram of every lifecycle stage to a file, with its set and its license', () => {
		const rows = new Map(readmeRows().map((r) => [r.file, r]))
		const { stages } = new Board().definitions()
		expect(stages).toHaveLength(10)
		expect(new Set(stages.map((st) => st.icon)).size).toBe(10)
		for (const { icon } of stages) {
			expect(existsSync(join(PICTOS, `${icon}.svg`)), icon).toBe(true)
			const row = rows.get(`${icon}.svg`)
			expect(row, icon).toBeDefined()
			expect(row?.license, icon).toMatch(/^(ISC|MIT)$/)
		}
	})

	it('resolves every pictogram of the interface to a file', () => {
		for (const key of UI_ICON_KEYS) expect(existsSync(join(PICTOS, `${key}.svg`)), key).toBe(true)
	})

	it('declares the magnet and wrench pictogram of the behavior settings button, with its file and its license row', () => {
		// Change `top-bar-tidy`, design D8: one pictogram composed of the Lucide magnet and wrench.
		expect(UI_ICON_KEYS).toContain('ui-behavior-settings')
		const file = join(PICTOS, 'ui-behavior-settings.svg')
		expect(existsSync(file), 'ui-behavior-settings.svg').toBe(true)
		const row = readmeRows().find((r) => r.file === 'ui-behavior-settings.svg')
		expect(row, 'a row in assets/pictos/README.md').toBeDefined()
		expect(row?.upstream).toContain('magnet')
		expect(row?.upstream).toContain('wrench')
		expect(row?.license).toMatch(/^(ISC|MIT)$/)
		const drawing = readFileSync(file, 'utf8')
		expect(drawing).not.toBe(readFileSync(join(PICTOS, 'ui-snap-on.svg'), 'utf8'))
	})

	it('draws no pictogram for a language control: the language is chosen in the menu and in Properties', () => {
		expect(UI_ICON_KEYS).not.toContain('ui-language')
		expect(existsSync(join(PICTOS, 'ui-language.svg'))).toBe(false)
	})

	it('gives the two states of the role of an avatar two different drawings', () => {
		const [member, lead] = ['ui-role-member', 'ui-role-lead'].map((k) =>
			readFileSync(join(PICTOS, `${k}.svg`), 'utf8'),
		)
		expect(member).not.toBe(lead)
	})

	it('gives the four glyphs of the two switches four different drawings', () => {
		const keys = ['ui-base-rule-on', 'ui-base-rule-off', 'ui-member-rule-on', 'ui-member-rule-off']
		const drawings = keys.map((k) => readFileSync(join(PICTOS, `${k}.svg`), 'utf8'))
		expect(new Set(drawings).size).toBe(4)
	})

	it('gives the four rule switches four different drawings', () => {
		const keys = ['ui-base-rule-on', 'ui-member-rule-on', 'ui-scale-members-on', 'ui-shadows-on']
		const drawings = keys.map((k) => readFileSync(join(PICTOS, `${k}.svg`), 'utf8'))
		expect(new Set(drawings).size).toBe(4)
	})

	it('gives the seven switches fourteen different drawings, one per state', () => {
		const keys = ['ui-base-rule', 'ui-member-rule', 'ui-scale-members', 'ui-shadows']
			.flatMap((k) => [`${k}-on`, `${k}-off`])
			.concat([
				'ui-grid-on',
				'ui-grid-off',
				'ui-snap-on',
				'ui-snap-off',
				'ui-guides-on',
				'ui-guides-off',
			])
		const drawings = keys.map((k) => readFileSync(join(PICTOS, `${k}.svg`), 'utf8'))
		expect(new Set(drawings).size).toBe(14)
	})

	it('declares the three pictograms of the vertical alignment, with their set and their license', () => {
		// Change `text-vertical-align`, design D7: Lucide align-vertical-justify-start, -center, -end.
		const keys = ['ui-text-valign-top', 'ui-text-valign-middle', 'ui-text-valign-bottom']
		const upstream = [
			'align-vertical-justify-start',
			'align-vertical-justify-center',
			'align-vertical-justify-end',
		]
		const drawings: string[] = []
		keys.forEach((key, i) => {
			expect(UI_ICON_KEYS).toContain(key)
			const file = join(PICTOS, `${key}.svg`)
			expect(existsSync(file), `${key}.svg`).toBe(true)
			const row = readmeRows().find((r) => r.file === `${key}.svg`)
			expect(row, `a row for ${key}.svg in assets/pictos/README.md`).toBeDefined()
			expect(row?.upstream).toContain(upstream[i] ?? '')
			expect(row?.set).toContain('Lucide')
			expect(row?.license).toBe('ISC')
			drawings.push(readFileSync(file, 'utf8'))
		})
		expect(new Set(drawings).size).toBe(3)
	})

	it('declares the pictogram of the strikethrough, with its set and its license', () => {
		// Change `text-marks`, design D7: Lucide strikethrough.
		const key = 'ui-text-strike'
		expect(UI_ICON_KEYS as readonly string[]).toContain(key)
		expect(existsSync(join(PICTOS, `${key}.svg`)), `${key}.svg`).toBe(true)
		const row = readmeRows().find((r) => r.file === `${key}.svg`)
		expect(row, `a row for ${key}.svg in assets/pictos/README.md`).toBeDefined()
		expect(row?.upstream).toContain('strikethrough')
		expect(row?.set).toContain('Lucide')
		expect(row?.license).toBe('ISC')
	})
})
