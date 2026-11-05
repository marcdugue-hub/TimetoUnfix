import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The robot set (`assets/avatars/robots/`, change `robot-avatars`, design D2): twelve flat robots in
 * the 32 by 32 box of the Fluent faces, bold enough to read in a face 14 units wide.
 */
const ROBOTS = join(__dirname, '../../../assets/avatars/robots')
const STEMS = Array.from({ length: 12 }, (_, i) => `robot-${String(i + 1).padStart(2, '0')}`)

function source(stem: string): string {
	const file = join(ROBOTS, `${stem}.svg`)
	return existsSync(file) ? readFileSync(file, 'utf8') : ''
}

describe('An avatar is drawn as a smiley on a disc', () => {
	it('Every robot of the set is drawn › the folder holds robot-01 to robot-12', () => {
		const present = STEMS.filter((stem) => existsSync(join(ROBOTS, `${stem}.svg`)))
		expect(present).toEqual(STEMS)
	})

	it('Every robot of the set is drawn › each file is a flat 32 by 32 drawing', () => {
		for (const stem of STEMS) {
			const svg = source(stem)
			expect(svg, stem).toMatch(/<svg[^>]*viewBox="0 0 32 32"/)
			expect(svg, stem).not.toMatch(/<script|<text|Gradient|<filter|<image/i)
			expect(svg, stem).toMatch(/<(path|rect|circle|ellipse|polygon)\b/)
		}
	})

	it('Every robot of the set is drawn › the 12 drawings are different from one another', () => {
		const sources = STEMS.map(source)
		expect(new Set(sources).size).toBe(12)
		expect(sources.every((s) => s.length > 0)).toBe(true)
	})
})
