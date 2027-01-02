import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AI_FACES, faceGroup, hasFace, PEOPLE_FACES } from './faces'

/**
 * The robot set (`assets/avatars/robots/`, change `robot-avatars`, design D2): twelve flat robots in
 * the 32 by 32 box of the Fluent faces, bold enough to read in a face 14 units wide.
 */
const ROBOTS = join(__dirname, '../../../../../assets/avatars/robots')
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

describe('The face is chosen in a grid with a People tab and an AI tab', () => {
	const smileys = readdirSync(join(__dirname, '../../../../../assets/avatars/smyley/flat'))
		.filter((f) => f.endsWith('.svg'))
		.map((f) => f.replace(/\.svg$/, ''))
		.sort()

	it('The AI tab lists the robots › the 12 robots then the Fluent robot', () => {
		expect([...AI_FACES]).toEqual([...STEMS, 'robot'])
	})

	it('The grid lists every smiley › the People tab holds the other 124 smileys, alphabetically', () => {
		expect(PEOPLE_FACES).toHaveLength(124)
		expect([...PEOPLE_FACES]).toEqual(smileys.filter((stem) => stem !== 'robot'))
		expect(PEOPLE_FACES).not.toContain('robot')
		expect(PEOPLE_FACES).toContain('alien')
	})

	it('The AI tab lists the robots › no face is in both tabs', () => {
		expect(AI_FACES.length + PEOPLE_FACES.length).toBe(137)
		expect(AI_FACES.filter((face) => PEOPLE_FACES.includes(face))).toEqual([])
	})

	it('Every robot of the set is drawn › the page knows the robots and not an invented face', () => {
		for (const stem of STEMS) expect(hasFace(stem), stem).toBe(true)
		expect(hasFace('robot')).toBe(true)
		expect(hasFace('no-such-face')).toBe(false)
	})

	it('The grid opens on the tab of the current face › a face is AI or People', () => {
		expect(faceGroup('robot-05')).toBe('ai')
		expect(faceGroup('robot')).toBe('ai')
		expect(faceGroup('alien')).toBe('people')
		expect(faceGroup('no-such-face')).toBe('people')
	})
})
