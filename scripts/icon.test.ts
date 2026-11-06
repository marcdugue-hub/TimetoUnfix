import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The application icon (spec `desktop-packaging`, "The application has its own icon", change
 * `app-icon`). `build/icon.svg` is the single source; the files generated from it are checked in
 * the next scenarios.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

describe('The application has its own icon', () => {
	it('The source is the chosen artwork', () => {
		const svg = read('build/icon.svg')
		expect(svg).toMatch(/viewBox="0 0 1024 1024"/)
		expect(svg).toMatch(/<title>TimeToUnfix<\/title>/)
		// The deep indigo tile: 824 by 824 with a margin of 100.
		expect(svg).toMatch(
			/<rect x="100" y="100" width="824" height="824" rx="190" fill="#1c2340"\s*\/>/,
		)
		// The light elliptical ring.
		expect(svg).toMatch(/<ellipse cx="512" cy="512" rx="304" ry="292" fill="none" stroke="#f2f2f2"/)
		// The four bars: Governance, two Value Streams, Platform (visual norm V2).
		const fills = [
			...svg.matchAll(
				/<rect x="(?!100")\d+" y="\d+" width="\d+" height="104"[^>]*fill="(#[0-9a-f]{6})"/g,
			),
		]
		expect(fills.map((m) => m[1])).toEqual(['#5abdfa', '#fad45a', '#fad45a', '#5afa84'])
		// Original artwork only: no embedded image, no reference to another file, no placeholder.
		expect(svg).not.toMatch(/<image/i)
		expect(svg).not.toMatch(/href/i)
		expect(svg).not.toMatch(/placeholder/i)
	})
})
