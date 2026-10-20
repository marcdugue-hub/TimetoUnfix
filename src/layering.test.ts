import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The view only draws deltas and forwards input (foundations, design D1). The Rust compiler
 * enforces the layers on the other side; this test enforces the TypeScript side: only the
 * gateway imports values from the WASM package. Everything else, the scene, the dictionaries and
 * the host adapter, imports its types.
 */
const SRC = join(__dirname)
const GATEWAY = 'app/board/gateway.ts'

function sourceFiles(dir: string): string[] {
	const out: string[] = []
	for (const name of readdirSync(dir)) {
		const path = join(dir, name)
		if (name === 'core-pkg') continue
		if (statSync(path).isDirectory()) out.push(...sourceFiles(path))
		else if (/\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(path)
	}
	return out
}

/** The import statements of a file: what is imported and from where. */
function imports(source: string): { from: string; typeOnly: boolean }[] {
	const found: { from: string; typeOnly: boolean }[] = []
	const pattern = /import\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]/g
	for (const m of source.matchAll(pattern)) {
		const [, typeKeyword, clause = '', from = ''] = m
		const names = clause.replace(/[{}]/g, ' ').split(',')
		const allNamesAreTypes =
			clause.includes('{') && names.every((n) => n.trim() === '' || /^type\s/.test(n.trim()))
		found.push({ from, typeOnly: Boolean(typeKeyword) || allNamesAreTypes })
	}
	return found
}

function valueImportsOfCore(file: string): string[] {
	return imports(readFileSync(file, 'utf8'))
		.filter((i) => /core-pkg\//.test(i.from) && !i.typeOnly)
		.map((i) => i.from)
}

describe('Layers of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('has a gateway that relays input to the core', () => {
		expect(existsSync(join(SRC, GATEWAY))).toBe(true)
	})

	it('lets only the gateway import values from the WASM package', () => {
		const offenders = files
			.filter((f) => rel(f) !== GATEWAY)
			.filter((f) => valueImportsOfCore(f).length > 0)
			.map(rel)
		expect(offenders).toEqual([])
	})

	it('keeps the scene, the dictionaries and the host adapter to types of the core', () => {
		const viewOnly = files.filter(
			(f) =>
				/^app\/board\/(scene|figure)\.ts$/.test(rel(f)) ||
				/^app\/icons\//.test(rel(f)) ||
				/^(i18n|host)\//.test(rel(f)),
		)
		expect(viewOnly.length).toBeGreaterThan(0)
		for (const f of viewOnly)
			expect({ file: rel(f), values: valueImportsOfCore(f) }).toEqual({
				file: rel(f),
				values: [],
			})
	})

	it('reads imports correctly', () => {
		const sample = `
			import init, { Board } from '../core-pkg/board'
			import type { Delta } from '../core-pkg/board'
			import { type Camera, type Shape } from '../core-pkg/board'
			import { type Camera, Board } from '../core-pkg/board'
		`
		expect(imports(sample).map((i) => i.typeOnly)).toEqual([false, true, true, false])
	})
})
