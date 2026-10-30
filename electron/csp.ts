/**
 * The Content Security Policy sent with every document of the application protocol: the strictest
 * policy under which the editor starts and its text, toolbar and avatar flows run without a single
 * violation (decision 0017, measured by removing one directive at a time).
 *
 * - `wasm-unsafe-eval` compiles the core; `unsafe-eval` is never allowed.
 * - `style-src 'unsafe-inline'`: the page writes style attributes and a style element (the page's
 *   own `<style>` and its text editor); both were blocked and broke the editor without it.
 * - `img-src 'self' blob:`: an imported picture is drawn from a blob URL that the page creates from
 *   the bytes of its asset (spec `desktop-shell`, "The page may show images from its own blobs and
 *   from nowhere else"). No web address, no `data:`, no `file:`: an SVG drawn as a picture can load
 *   nothing of its own.
 * - `connect-src 'self'`: the page fetches its own WASM file.
 * - `font-src 'self'`: the four bundled fonts are woff2 files of the page (spec `text-style`,
 *   design D10); no `data:`, no origin, nothing from the network.
 * - Everything else falls to `default-src 'none'`.
 */
export const CSP = [
	"default-src 'none'",
	"script-src 'self' 'wasm-unsafe-eval'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' blob:",
	"font-src 'self'",
	"connect-src 'self'",
	"object-src 'none'",
	"base-uri 'none'",
	"form-action 'none'",
	"frame-ancestors 'none'",
].join('; ')
