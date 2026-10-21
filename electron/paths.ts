import { extname, resolve, sep } from 'node:path'

/**
 * The file of the build folder that a request path stands for, or null when the path is not one
 * the application protocol may serve. The path is decoded first, so that an encoded `..` or `/` is
 * judged for what it is. A segment may not be empty, `.` or `..`, nor hold a backslash, a colon or
 * a null byte (a Windows drive or stream); the result is checked once more to sit under the root.
 */
export function fileForPath(root: string, pathname: string): string | null {
	let decoded: string
	try {
		decoded = decodeURIComponent(pathname)
	} catch {
		return null
	}
	if (decoded === '' || decoded === '/') return resolve(root, 'index.html')
	if (!decoded.startsWith('/')) return null
	const segments = decoded.slice(1).split('/')
	const last = segments.length - 1
	for (const [i, s] of segments.entries()) {
		if (s === '' && i === last) continue
		if (s === '' || s === '.' || s === '..' || /[\\:\0]/.test(s)) return null
	}
	const file = resolve(root, ...segments)
	return file.startsWith(root + sep) ? file : null
}

const MIME: Record<string, string> = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.wasm': 'application/wasm',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.json': 'application/json',
	'.txt': 'text/plain',
	'.woff2': 'font/woff2',
}

export function mimeOf(file: string): string {
	const name = file.split(/[\\/]/).pop() ?? file
	if (name === 'THIRD_PARTY_NOTICES') return 'text/plain'
	return MIME[extname(name).toLowerCase()] ?? 'application/octet-stream'
}
