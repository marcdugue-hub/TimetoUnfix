// Rasterizes build/icon.svg into build/icon.png (1024 x 1024, transparent corners) with the
// Chromium that Playwright already provides. electron-builder derives icns and ico from the PNG.
// Run by hand when the SVG changes: `node scripts/make-icon.mjs`. This script is the only thing
// that writes build/icon.png.
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync(new URL('../build/icon.svg', import.meta.url), 'utf8')
const browser = await chromium.launch()
try {
	const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } })
	await page.setContent(
		`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`,
	)
	await page.screenshot({
		path: new URL('../build/icon.png', import.meta.url).pathname,
		omitBackground: true,
		clip: { x: 0, y: 0, width: 1024, height: 1024 },
	})
} finally {
	await browser.close()
}
