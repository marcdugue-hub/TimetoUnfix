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

/** Every module address a file names: static and side-effect imports, re-exports, dynamic imports. */
function specifiers(source: string): string[] {
	const found: string[] = []
	const pattern =
		/(?:\bimport|\bexport)\s+(?:type\s+)?(?:[^'";]*?\s*from\s*)?['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)|\brequire\(\s*['"]([^'"]+)['"]\s*\)/g
	for (const m of source.matchAll(pattern)) found.push(m[1] ?? m[2] ?? m[3] ?? '')
	return found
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

/**
 * The page and the shell are two programs that share nothing but the shape of the preload's API
 * (decision 0018): the renderer never reaches into `electron/`, and `electron/` never reaches into
 * `src/`. The shell's own tests are the only files of `electron/` that may read the page's files,
 * as text, and they do not import them.
 */
const SHELL = join(__dirname, '..', 'electron')

function shellFiles(): string[] {
	return readdirSync(SHELL)
		.filter((n) => /\.ts$/.test(n))
		.map((n) => join(SHELL, n))
}

/** Where an import from `file` lands, as a path from the repository root, or null for a package. */
function landing(file: string, address: string): string | null {
	if (!address.startsWith('.')) return null
	return relative(join(__dirname, '..'), join(file, '..', address))
		.split('\\')
		.join('/')
}

describe('Layers between the page and the shell', () => {
	const pageFiles = sourceFiles(SRC)

	it('keeps the renderer from importing the shell or the electron package', () => {
		const offenders = pageFiles.flatMap((f) =>
			specifiers(readFileSync(f, 'utf8'))
				.filter((a) => {
					const to = landing(f, a)
					return (
						a === 'electron' || a.startsWith('electron/') || to?.startsWith('electron/') === true
					)
				})
				.map((a) => `${relative(SRC, f)} imports ${a}`),
		)
		expect(offenders).toEqual([])
	})

	it('keeps the shell from importing the page', () => {
		const offenders = shellFiles().flatMap((f) =>
			specifiers(readFileSync(f, 'utf8'))
				.filter((a) => landing(f, a)?.startsWith('src/') === true)
				.map((a) => `${relative(SHELL, f)} imports ${a}`),
		)
		expect(offenders).toEqual([])
	})

	it('reads every form of import', () => {
		const sample = `
			import a from 'a'
			import type { B } from './b'
			import { c, type D } from "../c"
			import './side-effect'
			export { e } from '../../e'
			export type * from './f'
			const g = await import('./g')
			const h = require('h')
		`
		expect(specifiers(sample)).toEqual([
			'a',
			'./b',
			'../c',
			'./side-effect',
			'../../e',
			'./f',
			'./g',
			'h',
		])
	})

	it('resolves a relative address to a path of the repository', () => {
		expect(landing(join(SHELL, 'main.ts'), '../src/host/index')).toBe('src/host/index')
		expect(landing(join(SRC, 'app/main.tsx'), '../../electron/preload')).toBe('electron/preload')
		expect(landing(join(SRC, 'app/main.tsx'), './BoardPage')).toBe('src/app/BoardPage')
		expect(landing(join(SHELL, 'main.ts'), 'electron')).toBeNull()
	})
})

/**
 * The page reaches a server only through `src/app/collab/` (AGENTS.md, Layers; change
 * `owner-auth`, design D8): no file outside it names an `/auth/` route of the server, and the
 * screens of `src/app/account/` neither fetch nor open a socket.
 */
describe('The sign-in routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('names the /auth/ routes in src/app/collab/ only', () => {
		const offenders = files
			.filter((f) => !rel(f).startsWith('app/collab/'))
			.filter((f) => /['"`]\/auth\//.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(offenders).toEqual([])
	})

	it('keeps the account screens from the network', () => {
		const offenders = files
			.filter((f) => rel(f).startsWith('app/account/'))
			.filter((f) =>
				/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(readFileSync(f, 'utf8')),
			)
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The links of a board (change `guest-links`, design D11): only `src/app/collab/` names the
 * `/links` routes of the server, and the share screens of `src/app/share/` neither fetch nor open
 * a socket.
 */
describe('The link routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('names /links in src/app/collab/ only', () => {
		const offenders = files
			.filter((f) => !rel(f).startsWith('app/collab/'))
			// A route is `/board/<name>/links` (a template ends its name with `}`), never an import path
			// such as './collab/links', which the page imports to reach those routes.
			.filter((f) => /\}\/links\b|\/board\/[^'"`\s]*\/links\b/.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(offenders).toEqual([])
	})

	it('keeps the share screens from the network', () => {
		const offenders = files
			.filter((f) => rel(f).startsWith('app/share/'))
			.filter((f) =>
				/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(readFileSync(f, 'utf8')),
			)
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The owners of a board (change `co-owners`, design D8): only `src/app/collab/` names the
 * `/owners` routes of the server.
 */
describe('The owner routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('names /owners in src/app/collab/ only', () => {
		const offenders = files
			.filter((f) => !rel(f).startsWith('app/collab/'))
			// A route is `/board/<name>/owners`, never an import path such as './collab/owners'.
			.filter((f) => /\}\/owners\b|\/board\/[^'"`\s]*\/owners\b/.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The documents page (change `documents-page`, design D11): only `src/app/collab/documents.ts`
 * names `/documents` and the board routes of the page, and `src/app/documents/` neither fetches
 * nor opens a socket nor imports a value of `src/core-pkg`.
 */
describe('The documents routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('names the documents routes in src/app/collab/documents.ts only', () => {
		const offenders = files
			// `app/collab/versions.ts` names `/board/<name>/versions/<id>/restore`, the restore of a
			// version (change `document-versions`), not the restore of a board from the trash; the
			// version routes have their own rule below. `app/collab/templates.ts` names
			// `/templates/<id>/title` and `/duplicate` (change `personal-page-templates`), which have
			// their own rule too.
			.filter(
				(f) =>
					rel(f) !== 'app/collab/documents.ts' &&
					rel(f) !== 'app/collab/versions.ts' &&
					rel(f) !== 'app/collab/templates.ts' &&
					!rel(f).endsWith('.test.ts'),
			)
			.filter((f) =>
				/['"`]\/documents\b|\}\/(title|duplicate|restore|forever|pages)\b|\/board\/[^'"`\s]*\/(title|duplicate|restore|forever|pages)\b/.test(
					readFileSync(f, 'utf8'),
				),
			)
			.map(rel)
		expect(offenders).toEqual([])
	})

	it('names the import, the document of a board and the images in src/app/collab/ only', () => {
		// Change `online-import-export`, design D9: `/documents/import`, `/board/<name>/document`
		// and the `/media/` reads of a download are named only where the page talks to the server.
		const offenders = files
			.filter((f) => !rel(f).startsWith('app/collab/') && !rel(f).endsWith('.test.ts'))
			.filter((f) =>
				/\/documents\/import\b|\}\/document\b|\/board\/[^'"`\s]*\/document\b|['"`]\/media\//.test(
					readFileSync(f, 'utf8'),
				),
			)
			.map(rel)
		expect(offenders).toEqual([])
		const named = files
			.filter((f) => rel(f).startsWith('app/collab/') && !rel(f).endsWith('.test.ts'))
			.filter((f) => /\/documents\/import\b|\}\/document\b/.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(named.every((f) => f === 'app/collab/documents.ts')).toBe(true)
	})

	it('keeps the documents screens from the network and the core', () => {
		const offenders = files
			.filter((f) => rel(f).startsWith('app/documents/'))
			.filter((f) => {
				const text = readFileSync(f, 'utf8')
				return (
					/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(text) ||
					/^import\s+(?!type\b)[^;]*core-pkg/m.test(text)
				)
			})
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The folders of the documents page (change `board-folders`, design D6): only
 * `src/app/collab/documents.ts` names `/folders` and `/board/<name>/folder`.
 */
describe('The folder routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')
	// A route is `/folders`, `/folders/<id>` or `/board/<name>/folder`, never an import path such
	// as './folders'.
	const route = /['"`]\/folders?\b|\}\/folders?\b|\/board\/[^'"`\s]*\/folder\b/

	it('names /folders and /board/<name>/folder in src/app/collab/documents.ts only', () => {
		const named = files
			.filter((f) => !rel(f).endsWith('.test.ts'))
			.filter((f) => route.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(named).toEqual(['app/collab/documents.ts'])
	})
})

/**
 * The versions of a board (change `document-versions`, design D11): only
 * `src/app/collab/versions.ts` names the `/versions` routes of the server.
 */
describe('The version routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('names /versions in src/app/collab/versions.ts only', () => {
		const offenders = files
			.filter((f) => rel(f) !== 'app/collab/versions.ts' && !rel(f).endsWith('.test.ts'))
			// A route is `/board/<name>/versions`, never an import path such as './collab/versions'.
			.filter((f) =>
				/\}\/versions\b|['"`]\/versions\b|\/board\/[^'"`\s]*\/versions\b/.test(
					readFileSync(f, 'utf8'),
				),
			)
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The personal templates (change `personal-page-templates`, design D11): only
 * `src/app/collab/templates.ts` names the `/templates` routes of the server.
 */
describe('The template routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')
	// A route is `/templates` or `/templates/<id>`, never an import path such as './templates'.
	const route = /['"`]\/templates\b/

	it('names /templates in src/app/collab/templates.ts only', () => {
		const named = files.filter((f) => route.test(readFileSync(f, 'utf8'))).map(rel)
		expect(named).toEqual(['app/collab/templates.ts'])
	})
})

/**
 * The previews of the boards (change `board-thumbnails`, design D2): only
 * `src/app/collab/thumbnails.ts` names the `/board/<name>/thumbnail` route of the server.
 */
describe('The thumbnail route of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')
	// A route is `/board/<name>/thumbnail`, never an import path such as '../export/thumbnail'.
	const route = /\}\/thumbnail\b|\/board\/[^'"`\s]*\/thumbnail\b/

	it('names /thumbnail in src/app/collab/thumbnails.ts only', () => {
		const named = files
			.filter((f) => !rel(f).endsWith('.test.ts'))
			.filter((f) => route.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(named).toEqual(['app/collab/thumbnails.ts'])
	})
})

/**
 * The catalogue of page templates (change `insert-page-template`, design D5): only
 * `src/app/collab/catalogue.ts` names the `/catalogue` routes of the server.
 */
describe('The catalogue routes of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')
	const route = /['"`]\/catalogue\b/

	it('names /catalogue in src/app/collab/catalogue.ts only', () => {
		const named = files.filter((f) => route.test(readFileSync(f, 'utf8'))).map(rel)
		expect(named).toEqual(['app/collab/catalogue.ts'])
	})
})

/**
 * The views of the presence (change `presence`, design D7): `src/app/presence/` draws what the
 * page gives it; it neither fetches nor opens a socket, and takes only types from `src/app/collab/`.
 */
describe('The presence views of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('keeps the presence views from the network', () => {
		const offenders = files
			.filter((f) => rel(f).startsWith('app/presence/'))
			.filter((f) => {
				const text = readFileSync(f, 'utf8')
				return (
					/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(text) ||
					imports(text).some((i) => /(^|\/)collab\//.test(i.from) && !i.typeOnly)
				)
			})
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The views of the facilitation (change `facilitation`, design D6): `src/app/facilitation/` draws
 * what the page gives it; it neither fetches nor opens a socket, and takes only types from
 * `src/app/collab/`.
 */
describe('The facilitation views of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('keeps the facilitation views from the network', () => {
		const views = files.filter((f) => rel(f).startsWith('app/facilitation/'))
		expect(views.length).toBeGreaterThan(0)
		const offenders = views
			.filter((f) => {
				const text = readFileSync(f, 'utf8')
				return (
					/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(text) ||
					imports(text).some((i) => /(^|\/)collab\//.test(i.from) && !i.typeOnly)
				)
			})
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The privacy page (change `account-deletion-privacy`, design D10): only
 * `src/app/collab/privacy.ts` names the `/privacy/facts` route of the server.
 */
describe('The privacy route of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('names /privacy/facts in src/app/collab/privacy.ts only', () => {
		const named = files
			.filter((f) => !rel(f).endsWith('.test.ts'))
			// A route is named in a string, not in a comment.
			.filter((f) => /['"`]\/privacy\/facts\b/.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(named).toEqual(['app/collab/privacy.ts'])
	})
})

/**
 * The touch views of the page (change `mobile-touch`, design D12): `src/app/touch/` classifies the
 * device, tracks the fingers and draws the touch toolbar and the phone notice; it neither fetches
 * nor opens a socket, and takes only types from `src/app/collab/`.
 */
describe('The touch views of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('keeps the touch views from the network', () => {
		const views = files.filter((f) => rel(f).startsWith('app/touch/'))
		expect(views.length).toBeGreaterThan(0)
		const offenders = views
			.filter((f) => {
				const text = readFileSync(f, 'utf8')
				return (
					/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(text) ||
					imports(text).some((i) => /(^|\/)collab\//.test(i.from) && !i.typeOnly)
				)
			})
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The theme of the server (change `server-theme`, design D7, D8): only `src/app/collab/theme.ts`
 * names the `/theme` routes of the server, and `src/app/theme/` neither fetches nor opens a socket
 * and takes only types from `src/app/collab/`.
 */
describe('The theme of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('names /theme in src/app/collab/theme.ts only', () => {
		const named = files
			.filter((f) => !rel(f).endsWith('.test.ts'))
			// A route is named in a string, not in an import path such as './theme/tokens.css'.
			.filter((f) => /['"`]\/theme\b/.test(readFileSync(f, 'utf8')))
			.map(rel)
		expect(named).toEqual(['app/collab/theme.ts'])
	})

	it('src/app/theme/ takes only types from src/app/collab/', () => {
		const views = files.filter((f) => rel(f).startsWith('app/theme/'))
		expect(views.length).toBeGreaterThan(0)
		const offenders = views
			.filter((f) => {
				const text = readFileSync(f, 'utf8')
				return (
					/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(text) ||
					imports(text).some((i) => /(^|\/)collab\//.test(i.from) && !i.typeOnly)
				)
			})
			.map(rel)
		expect(offenders).toEqual([])
	})
})

/**
 * The drag of a palette tile (change `palette-drag-drop`, design D4): `src/app/palette/` holds pure
 * logic; it neither fetches nor opens a socket, and takes no value from the core or from
 * `src/app/collab/` (every rule of a drop stays in the core, reached through the gateway).
 */
describe('The palette drag controller of the page', () => {
	const files = sourceFiles(SRC)
	const rel = (f: string) => relative(SRC, f).split('\\').join('/')

	it('keeps the palette drag controller from the network and the core', () => {
		const views = files.filter((f) => rel(f).startsWith('app/palette/'))
		expect(views.length).toBeGreaterThan(0)
		const offenders = views
			.filter((f) => {
				const text = readFileSync(f, 'utf8')
				return (
					/\bfetch\s*\(|\bnew\s+WebSocket\b|\bXMLHttpRequest\b/.test(text) ||
					imports(text).some((i) => /(^|\/)(collab|core-pkg)\//.test(i.from) && !i.typeOnly)
				)
			})
			.map(rel)
		expect(offenders).toEqual([])
	})
})

describe('Dependency checks', () => {
	it('Sees runtime edges without treating comments or type exports as values', () => {
		const sample = `
			// import Hidden from 'comment'
			import 'side'
			export * from 'star'
			export { Board } from 'named'
			export type { Document } from 'types'
			export { type Delta } from 'more-types'
			const lazy = () => import('dynamic')
			const other = require('common')
		`
		expect(
			imports(sample)
				.filter((i) => !i.typeOnly)
				.map((i) => i.from),
		).toEqual(['side', 'star', 'named', 'dynamic', 'common'])
		expect(specifiers(sample)).toEqual([
			'side',
			'star',
			'named',
			'types',
			'more-types',
			'dynamic',
			'common',
		])
	})
})
