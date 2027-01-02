import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '../../..')

/** The value of `NAME = a * b * c` in a source file, computed from the text. */
function product(file: string, pattern: RegExp): number {
	const source = readFileSync(join(root, file), 'utf8')
	const match = pattern.exec(source)
	if (!match?.[1]) throw new Error(`${file}: ${pattern} not found`)
	return match[1].split('*').reduce((n, part) => n * Number(part.trim().replaceAll('_', '')), 1)
}

describe('The largest image file', () => {
	it('is the same 20 MiB in the core, the page and the shell', () => {
		const rust = product('crates/board-file/src/image.rs', /MAX_BYTES: usize = ([\d_ *]+);/)
		const page = product('apps/editor/src/host/index.ts', /MAX_IMAGE_BYTES = ([\d_ *]+)\n/)
		const shell = product('apps/desktop/images.ts', /MAX_IMAGE_BYTES = ([\d_ *]+)\n/)
		expect([rust, page, shell]).toEqual([20_971_520, 20_971_520, 20_971_520])
	})
})
