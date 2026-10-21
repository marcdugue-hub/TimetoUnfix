/**
 * The Content Security Policy sent with every document of the application protocol: the strictest
 * policy under which the editor starts and its text, toolbar and avatar flows run without a single
 * violation (decision 0017, measured by removing one directive at a time).
 *
 * - `wasm-unsafe-eval` compiles the core; `unsafe-eval` is never allowed.
 * - `style-src 'unsafe-inline'`: the page writes style attributes and a style element (the page's
 *   own `<style>` and its text editor); both were blocked and broke the editor without it.
 * - `connect-src 'self'`: the page fetches its own WASM file.
 * - Everything else falls to `default-src 'none'`.
 */
export const CSP = [
	"default-src 'none'",
	"script-src 'self' 'wasm-unsafe-eval'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self'",
	"connect-src 'self'",
	"object-src 'none'",
	"base-uri 'none'",
	"form-action 'none'",
	"frame-ancestors 'none'",
].join('; ')
