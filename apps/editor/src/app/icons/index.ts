/**
 * The pictograms of the placeholder set (`assets/pictos/`), indexed by file stem (unfix-shapes-
 * icon-toolbar, design D5). The model holds a key and no image: the page owns the images. Each
 * file is read once as text, parsed once, and handed out as a copy.
 */
const FILES = import.meta.glob('../../../../../assets/pictos/*.svg', {
	query: '?raw',
	import: 'default',
	eager: true,
}) as Record<string, string>

const parsed = new Map<string, SVGSVGElement>()

for (const [path, source] of Object.entries(FILES)) {
	const key = path
		.split('/')
		.pop()
		?.replace(/\.svg$/, '')
	if (!key) continue
	const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
	if (root instanceof SVGSVGElement) parsed.set(key, root)
}

/**
 * A copy of the pictogram of a key, with no size and no class so that the caller places it, or
 * `undefined` for a key with no file. Its strokes take `currentColor`: the caller sets `color`.
 */
export function iconNode(key: string): SVGSVGElement | undefined {
	const found = parsed.get(key)
	if (!found) return undefined
	const copy = document.importNode(found, true)
	for (const name of ['class', 'width', 'height']) copy.removeAttribute(name)
	return copy
}
