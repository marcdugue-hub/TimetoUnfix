import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The application icon (spec `desktop-packaging`, "The application has its own icon", change
 * `app-icon`). `tooling/build/icon.svg` is the single source; the files generated from it are checked in
 * the next scenarios.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

describe('The application has its own icon', () => {
	it('The source is the chosen artwork', () => {
		const svg = read('tooling/build/icon.svg')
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

	it('The generated files exist with their sizes', () => {
		for (const file of ['icon.png', 'icon.ico', 'icon.icns', 'icons']) {
			expect(existsSync(join(ROOT, 'tooling/build', file)), `tooling/build/${file} exists`).toBe(
				true,
			)
		}
		// tooling/build/icon.png: a PNG of 1024 by 1024 pixels (the IHDR holds the size).
		const png = readFileSync(join(ROOT, 'tooling/build/icon.png'))
		expect(png.subarray(1, 4).toString('latin1')).toBe('PNG')
		expect(png.readUInt32BE(16)).toBe(1024)
		expect(png.readUInt32BE(20)).toBe(1024)

		// tooling/build/icon.ico: an ICONDIR of 6 images, the byte 0 standing for 256.
		const ico = readFileSync(join(ROOT, 'tooling/build/icon.ico'))
		expect(ico.readUInt16LE(0)).toBe(0)
		expect(ico.readUInt16LE(2)).toBe(1)
		const count = ico.readUInt16LE(4)
		expect(count).toBe(6)
		const widths = Array.from({ length: count }, (_, i) => ico[6 + i * 16] || 256)
		expect(widths).toEqual([16, 32, 48, 64, 128, 256])

		// tooling/build/icon.icns: the `icns` magic, its own length, and the chunks 128 to 1024.
		const icns = readFileSync(join(ROOT, 'tooling/build/icon.icns'))
		expect(icns.subarray(0, 4).toString('latin1')).toBe('icns')
		expect(icns.readUInt32BE(4)).toBe(icns.length)
		const types: string[] = []
		for (let at = 8; at < icns.length; ) {
			types.push(icns.subarray(at, at + 4).toString('latin1'))
			at += icns.readUInt32BE(at + 4)
		}
		for (const type of ['ic07', 'ic08', 'ic09', 'ic10']) expect(types).toContain(type)

		// tooling/build/icons/: a square PNG of each size, named <n>x<n>.png.
		const sizes = [16, 32, 48, 64, 128, 256, 512, 1024]
		expect(readdirSync(join(ROOT, 'tooling/build/icons')).sort()).toEqual(
			sizes.map((n) => `${n}x${n}.png`).sort(),
		)
		for (const n of sizes) {
			const file = readFileSync(join(ROOT, `tooling/build/icons/${n}x${n}.png`))
			expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([n, n])
		}

		// Nothing in tooling/build/ is larger than 20 MB.
		const all = (dir: string): string[] =>
			readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
				e.isDirectory() ? all(join(dir, e.name)) : [join(dir, e.name)],
			)
		for (const file of all(join(ROOT, 'tooling/build'))) {
			expect(existsSync(file)).toBe(true)
			expect(statSync(file).size).toBeLessThan(20 * 1024 * 1024)
		}
	})

	it('The origin of the artwork is recorded', () => {
		// A row of assets/README.md names the file, says it is original work and gives the license
		// of the code.
		const rows = read('assets/README.md')
			.split('\n')
			.filter((line) => line.startsWith('|') && line.includes('tooling/build/icon.svg'))
		expect(rows, 'a row for tooling/build/icon.svg in assets/README.md').toHaveLength(1)
		expect(rows[0]).toMatch(/original/i)
		expect(rows[0]).toContain('MIT OR Apache-2.0')

		// No live document calls the icon of the application a placeholder. The pictograms are
		// placeholders and have "icon sizes": those sentences do not name the icon of the application.
		const live = [
			'README.md',
			'docs/prd.md',
			'docs/open-questions.md',
			'docs/ux-optimisations.md',
			'assets/README.md',
			'electron-builder.yml',
			'tooling/build/icon.svg',
		]
		const offending = live.flatMap((file) =>
			read(file)
				.split(/\n|[.;]\s+/)
				.filter(
					(sentence) => /\bicons?\b(?! sizes)/i.test(sentence) && /placeholder/i.test(sentence),
				)
				.map((sentence) => `${file}: ${sentence.trim()}`),
		)
		expect(offending).toEqual([])
	})
})

it('The icon is shown where the application shows one › The source favicon resolves to the shipped artwork', () => {
	const href = read('index.html').match(/<link rel="icon"[^>]+href="([^"]+)"/)?.[1]
	expect(href).toBe('/tooling/build/icon.svg')
	expect(read(href?.slice(1) ?? '')).toContain('<title>TimeToUnfix</title>')
})
