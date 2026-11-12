/**
 * The document of the print window of a PDF export (spec `desktop-shell`, "A PDF is printed by the
 * shell from the pages the page built"; change `presentation-pdf`, design D3). Pure, so that a unit
 * test reads it; `handlers.ts` opens the window and prints.
 */

/** A page to print: an SVG document as text and its size in points. */
export interface PrintPage {
	svg: string
	width: number
	height: number
}

/**
 * The policy of the print document: no script, no network, no file; only the inline styles and the
 * `data:` fonts and pictures that the SVG of the export embeds.
 */
export const PRINT_CSP =
	"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"

/** The options of `webContents.printToPDF`: the CSS page size, the backgrounds, nothing around. */
export const PRINT_OPTIONS = {
	preferCSSPageSize: true,
	printBackground: true,
	margins: { top: 0, bottom: 0, left: 0, right: 0 },
	displayHeaderFooter: false,
}

/** The XML declaration of an SVG file, which an HTML document cannot hold. */
const XML_DECLARATION = /^\s*<\?xml[^?]*\?>\s*/

/**
 * The SVG with every id it declares prefixed by the page, and every reference to one of them
 * (`url(#…)`, `href="#…"`) following: the pages share one print document, where the clip of the
 * second page would otherwise resolve to the clip of the first (the export names them alike).
 */
function ownIds(svg: string, prefix: string): string {
	const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1] ?? ''))
	if (ids.size === 0) return svg
	const own = (id: string) => (ids.has(id) ? `${prefix}${id}` : id)
	return svg
		.replace(/(\sid=")([^"]+)(")/g, (_, a, id, b) => `${a}${own(id)}${b}`)
		.replace(
			/url\((&quot;|['"]?)#([^)'"&]+)\1\)/g,
			(_, quote, id) => `url(${quote}#${own(id)}${quote})`,
		)
		.replace(/(href=")#([^"]+)(")/g, (_, a, id, b) => `${a}#${own(id)}${b}`)
}

/** The root `<svg …>` tag of an SVG text, with its own width and height replaced by 100 %. */
function fitted(svg: string, index: number): string {
	const body = ownIds(svg.replace(XML_DECLARATION, ''), `p${index}-`)
	return body.replace(/<svg\b[^>]*>/, (tag) =>
		tag
			.replace(/\s(width|height)="[^"]*"/g, '')
			.replace(/^<svg\b/, '<svg width="100%" height="100%"'),
	)
}

/**
 * One HTML document holding the pages in order: one `<section>` per page, sized in points, on a
 * named CSS page of its size with no margin, breaking after it, holding the SVG as it was given
 * (scaled to the page through its view box). The policy comes first.
 */
export function printHtml(pages: readonly PrintPage[]): string {
	const names = new Map<string, string>()
	for (const page of pages) {
		const key = `${page.width}pt ${page.height}pt`
		if (!names.has(key)) names.set(key, `p${names.size}`)
	}
	const rules = [...names]
		.map(([size, name]) => `@page ${name} { size: ${size}; margin: 0 }`)
		.join('\n')
	const sections = pages
		.map((page, index) => {
			const name = names.get(`${page.width}pt ${page.height}pt`)
			const style = `page: ${name}; width: ${page.width}pt; height: ${page.height}pt; overflow: hidden; break-after: page`
			return `<section style="${style}">${fitted(page.svg, index)}</section>`
		})
		.join('\n')
	return `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">
<style>
${rules}
html, body { margin: 0; padding: 0 }
section { display: block; margin: 0; padding: 0 }
section > svg { display: block }
</style></head><body>
${sections}
</body></html>`
}
