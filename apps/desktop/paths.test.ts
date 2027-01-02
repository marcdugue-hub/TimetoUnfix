import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fileForPath, mimeOf } from './paths'

const ROOT = resolve('/srv/app/dist')

describe('The application protocol serves only the build folder', () => {
	it('maps a path to a file under the root, and the empty path to index.html', () => {
		expect(fileForPath(ROOT, '/assets/index.js')).toBe(resolve(ROOT, 'assets/index.js'))
		expect(fileForPath(ROOT, '/')).toBe(resolve(ROOT, 'index.html'))
		expect(fileForPath(ROOT, '')).toBe(resolve(ROOT, 'index.html'))
	})

	it('refuses a path that leaves the root', () => {
		for (const p of [
			'/../secret',
			'/assets/../../secret',
			'/%2e%2e/secret',
			'/%2E%2E/secret',
			'/assets/%2e%2e/%2e%2e/secret',
			'/..%2fsecret',
			'/..%5csecret',
			'/assets\\..\\..\\secret',
		]) {
			expect(fileForPath(ROOT, p), p).toBeNull()
		}
	})

	it('refuses an absolute path, a drive path and a null byte', () => {
		for (const p of ['//etc/passwd', '/%2fetc/passwd', '/C:/Windows/win.ini', '/a%00b', '/%']) {
			expect(fileForPath(ROOT, p), p).toBeNull()
		}
	})

	it('keeps a path that merely contains dots in a name', () => {
		expect(fileForPath(ROOT, '/assets/a..b.js')).toBe(resolve(ROOT, 'assets/a..b.js'))
	})
})

describe('The MIME table', () => {
	it('serves the WASM as application/wasm and knows what the build contains', () => {
		expect(mimeOf('x.wasm')).toBe('application/wasm')
		expect(mimeOf('x.js')).toBe('text/javascript')
		expect(mimeOf('x.css')).toBe('text/css')
		expect(mimeOf('index.html')).toBe('text/html')
		expect(mimeOf('x.svg')).toBe('image/svg+xml')
		expect(mimeOf('THIRD_PARTY_NOTICES')).toBe('text/plain')
		expect(mimeOf('x.unknown')).toBe('application/octet-stream')
	})
})
