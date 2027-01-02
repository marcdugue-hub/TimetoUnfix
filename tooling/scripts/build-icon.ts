// Generates every icon file from tooling/build/icon.svg, and from nothing else (change `app-icon`, design
// D2 and D3):
//   npm run build:icon
// Chromium (the one `@playwright/test` provides) renders the vector once per size, with
// transparent corners; `icon-files.ts` writes the two containers. A file is written only when its
// bytes differ, so a second run changes nothing:
//   tooling/build/icon.png            1024 x 1024 (the image the window and the Dock are given)
//   tooling/build/icons/<n>x<n>.png   16 to 1024 (the set electron-builder reads for Linux)
//   tooling/build/icon.ico            16, 32, 48, 64, 128, 256 (Windows)
//   tooling/build/icon.icns           16 to 1024 (macOS)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { buildIcns, buildIco, ICNS_TYPES, ICO_SIZES, PNG_SIZES } from './icon-files.ts'

const BUILD = new URL('../build/', import.meta.url)
const svg = readFileSync(new URL('icon.svg', BUILD), 'utf8')

/** Writes the file only when its bytes differ; true when it did write. */
function writeIfChanged(url: URL, bytes: Uint8Array): boolean {
	if (existsSync(url) && Buffer.compare(readFileSync(url), bytes) === 0) return false
	writeFileSync(url, bytes)
	return true
}

const png = new Map<number, Buffer>()
const browser = await chromium.launch()
try {
	for (const size of PNG_SIZES) {
		const page = await browser.newPage({ viewport: { width: size, height: size } })
		await page.setContent(
			`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
		)
		png.set(
			size,
			await page.screenshot({
				omitBackground: true,
				clip: { x: 0, y: 0, width: size, height: size },
			}),
		)
		await page.close()
	}
} finally {
	await browser.close()
}

const of = (size: number): Buffer => {
	const found = png.get(size)
	if (!found) throw new Error(`no image of ${size} pixels`)
	return found
}

mkdirSync(new URL('icons/', BUILD), { recursive: true })
const written: string[] = []
const put = (name: string, bytes: Uint8Array) => {
	if (writeIfChanged(new URL(name, BUILD), bytes)) written.push(name)
}
put('icon.png', of(1024))
for (const size of PNG_SIZES) put(`icons/${size}x${size}.png`, of(size))
put('icon.ico', buildIco(ICO_SIZES.map((size) => ({ size, png: of(size) }))))
put('icon.icns', buildIcns(ICNS_TYPES.map(([type, size]) => ({ type, png: of(size) }))))
console.log(written.length === 0 ? 'icon files are up to date' : `written: ${written.join(', ')}`)
