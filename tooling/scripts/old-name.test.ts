import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { findOldName, repositoryFiles } from './old-name'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

// The old name is built from two pieces, so that this file does not hold it.
const OLD_NAME = ['unFIX', 'board'].join(' ')

describe('The old product name does not come back', () => {
	it('is written in no file of the repository', () => {
		const matches = findOldName(ROOT, repositoryFiles(ROOT))
		// The message names every file and line, so that a regression is found at once.
		expect(matches.map((m) => `${m.file}:${m.line}`)).toEqual([])
	})

	it('reads maintained source and documentation', () => {
		const files = repositoryFiles(ROOT)
		for (const path of [
			'README.md',
			'AGENTS.md',
			'package.json',
			'electron-builder.yml',
			'index.html',
			'apps/desktop/window.ts',
			'apps/editor/src/host/web.ts',
			'crates/board-file/src/lib.rs',
			'.github/workflows/package.yml',
			'.agents/skills/unfix-model/SKILL.md',
			'assets/pictos/README.md',
			'docs/prd.md',
			'docs/product/editor.md',
			'docs/architecture/overview.md',
			'tooling/scripts/old-name.ts',
		]) {
			expect(files, path).toContain(path)
		}
	})

	it('does not read the history: numbered decision records, builds and caches', () => {
		const files = repositoryFiles(ROOT)
		const bad = files.filter(
			(f) =>
				f.startsWith('docs/decisions/') ||
				f.startsWith('node_modules/') ||
				f.startsWith('dist/') ||
				f.startsWith('apps/desktop/dist/') ||
				f.startsWith('release/') ||
				f.startsWith('target/') ||
				f.startsWith('temp/') ||
				f.startsWith('apps/editor/src/core-pkg/') ||
				f.startsWith('.git/'),
		)
		expect(bad).toEqual([])
	})
})

describe('The test reads what it should', () => {
	it('reports the file that writes the old name in capitals and not the others', () => {
		const dir = mkdtempSync(join(tmpdir(), 'ttufx-old-name-'))
		mkdirSync(join(dir, 'docs'))
		writeFileSync(
			join(dir, 'docs', 'loud.md'),
			`# Title\n\nWelcome to ${OLD_NAME.toUpperCase()}.\n`,
		)
		writeFileSync(join(dir, 'quiet.md'), 'The unFIX model, in TimeToUnfix.\n')
		writeFileSync(join(dir, 'also-quiet.md'), 'unFIX\nboard of directors\n')
		const matches = findOldName(dir, repositoryFiles(dir))
		expect(matches).toEqual([{ file: 'docs/loud.md', line: 3 }])
	})

	it('reads a folder with the old name only in a place it leaves out', () => {
		const dir = mkdtempSync(join(tmpdir(), 'ttufx-old-name-'))
		for (const left of ['.cache/output', 'docs/decisions', 'node_modules/p']) {
			mkdirSync(join(dir, left), { recursive: true })
			writeFileSync(join(dir, left, 'note.md'), `${OLD_NAME}\n`)
		}
		expect(findOldName(dir, repositoryFiles(dir))).toEqual([])
	})

	it('skips a binary file', () => {
		const dir = mkdtempSync(join(tmpdir(), 'ttufx-old-name-'))
		writeFileSync(
			join(dir, 'image.bin'),
			Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(OLD_NAME)]),
		)
		expect(findOldName(dir, repositoryFiles(dir))).toEqual([])
	})
})

describe('The name guard respects local data', () => {
	it('Private notes, local databases, agent caches and review output stay outside analysis', () => {
		const dir = mkdtempSync(join(tmpdir(), 'ttufx-local-'))
		for (const local of ['_Marc', '.online-data', '.cache', 'screenshots']) {
			mkdirSync(join(dir, local))
			writeFileSync(join(dir, local, 'note.md'), OLD_NAME)
		}
		writeFileSync(join(dir, 'AGENTS.local.md'), OLD_NAME)
		writeFileSync(join(dir, '.env'), OLD_NAME)
		writeFileSync(join(dir, '.env.local'), OLD_NAME)
		writeFileSync(join(dir, 'README.md'), 'TimeToUnfix')
		expect(repositoryFiles(dir)).toEqual(['README.md'])
	})
})
