import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SCREENS } from '../../tests/e2e/screens/screens'
import { changeName, checkShots, expectedShots, screensRun, selectScreens } from './screenshots'

/** The start of a PNG file of `width` by `height` pixels: its signature and its IHDR chunk. */
function pngHeader(width: number, height: number): Buffer {
	const header = Buffer.alloc(33)
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0)
	header.writeUInt32BE(13, 8)
	header.write('IHDR', 12, 'ascii')
	header.writeUInt32BE(width, 16)
	header.writeUInt32BE(height, 20)
	header.writeUInt8(8, 24)
	header.writeUInt8(6, 25)
	return header
}

/** The review screenshots (change `provider-assets-and-screenshots`, spec `review-screenshots`). */
describe('The zoom menu screens are declared', () => {
	it('The zoom menu screens are declared', () => {
		const names = ['zoom-menu-fit', 'zoom-menu-fit-fr']
		for (const name of names) expect(SCREENS.find((s) => s.name === name)?.online, name).toBe(true)
		expect(expectedShots(selectScreens(SCREENS, names)).sort()).toEqual(
			names.flatMap((n) => [`${n}.png`, `${n}--themed.png`]).sort(),
		)
	})
})

describe('The reader board screens are declared', () => {
	it('The reader board screens are declared', () => {
		const names = ['reader-board', 'reader-board-fr']
		for (const name of names) expect(SCREENS.find((s) => s.name === name)?.online, name).toBe(true)
		expect(expectedShots(selectScreens(SCREENS, names)).sort()).toEqual(
			names.flatMap((n) => [`${n}.png`, `${n}--themed.png`]).sort(),
		)
	})
})

describe('The palette drag screens are declared', () => {
	it('The palette drag screens are declared', () => {
		const names = ['palette-drag', 'palette-drop']
		for (const name of names) expect(SCREENS.find((s) => s.name === name)?.online, name).toBe(false)
		expect(expectedShots(selectScreens(SCREENS, names)).sort()).toEqual(
			names.map((n) => `${n}.png`).sort(),
		)
	})
})

describe('The Hand tool screens are declared', () => {
	it('The Hand tool screens are declared', () => {
		const names = ['hand-tool-off', 'hand-tool-on', 'hand-tool-drag']
		for (const name of names) expect(SCREENS.find((s) => s.name === name)?.online, name).toBe(true)
		expect(expectedShots(selectScreens(SCREENS, names)).sort()).toEqual(
			names.flatMap((n) => [`${n}.png`, `${n}--themed.png`]).sort(),
		)
	})
})

describe('The screenshot command captures the declared screens', () => {
	it('The names given restrict the run', () => {
		const selection = selectScreens(SCREENS, ['sign-in'])
		expect(selection.map((s) => s.name)).toEqual(['sign-in'])
		expect(expectedShots(selection)).toEqual(['sign-in.png', 'sign-in--themed.png'])
	})

	it('The flowchart screen has one local review picture', () => {
		const selection = selectScreens(SCREENS, ['flowchart-symbols'])
		expect(selection.map((screen) => screen.online)).toEqual([false])
		expect(expectedShots(selection)).toEqual(['flowchart-symbols.png'])
	})

	it('The change folder can be named', () => {
		expect(changeName({ TTUFX_SCREENS_CHANGE: 'review-test' }, 'change/x')).toBe('review-test')
		expect(changeName({}, 'change/x')).toBe('x')
		expect(changeName({}, 'main')).toBe('main')
	})

	it('An unknown screen name is refused', () => {
		expect(() => selectScreens(SCREENS, ['no-such-screen'])).toThrow(/no-such-screen/)
		let message = ''
		try {
			selectScreens(SCREENS, ['no-such-screen'])
		} catch (error) {
			message = String(error)
		}
		for (const name of [
			'sign-in',
			'owner-screen',
			'documents',
			'share-dialog',
			'account-menu',
			'privacy',
		])
			expect(message).toContain(name)
	})
})

describe('The screenshot command captures the declared screens', () => {
	it('A missing or wrong picture fails the command', () => {
		const dir = mkdtempSync(join(tmpdir(), 'ttufx-shots-'))
		writeFileSync(join(dir, 'right.png'), pngHeader(1280, 800))
		writeFileSync(join(dir, 'small.png'), pngHeader(800, 600))
		const faults = checkShots(dir, ['right.png', 'small.png', 'missing.png'])
		expect(faults).toHaveLength(2)
		expect(faults.find((f) => f.includes('small.png'))).toMatch(/800.600/)
		expect(faults.find((f) => f.includes('missing.png'))).toMatch(/missing/)
		expect(faults.some((f) => f.includes('right.png'))).toBe(false)
	})
})

describe('The themed online screens are declared', () => {
	it('The six screens of the themed online pages are declared', () => {
		const names = [
			'sign-in',
			'owner-screen',
			'documents',
			'share-dialog',
			'account-menu',
			'privacy',
		]
		expect(expectedShots(selectScreens(SCREENS, []))).toEqual(
			expect.arrayContaining(names.flatMap((n) => [`${n}.png`, `${n}--themed.png`])),
		)
	})
})

describe('The navigation screens are declared', () => {
	it('The navigation screens are declared', () => {
		const names = [
			'navigation-trackpad',
			'navigation-mouse',
			'navigation-mouse-fr',
			'navigation-hand',
		]
		expect(expectedShots(selectScreens(SCREENS, names)).sort()).toEqual(
			names.flatMap((n) => [`${n}.png`, `${n}--themed.png`]).sort(),
		)
		// The whole declared list, exactly and in declared order: the six themed screens, these four,
		// the three of the Hand tool (change `hand-tool`), the two of the zoom menu (change
		// `zoom-shortcuts-fit`), the four of the context menus (change `board-context-menu`), then the
		// local flowchart review screen (change `flowchart-symbols`, one picture, no themed look) and
		// the local screen of an edited curve (change `edit-bezier-connectors`, the same) and the
		// local screen of an edited right-angle connector (change `edit-orthogonal-connectors`, the
		// same), the four of the Tools dialog of a page (change `page-tool-sets`, online) and the four
		// of the More menu of a board row (change `documents-row-more-menu`, online).
		const declared = [
			'sign-in',
			'owner-screen',
			'documents',
			'share-dialog',
			'account-menu',
			'privacy',
			...names,
			'hand-tool-off',
			'laser-tooltip',
			'laser-tooltip-fr',
			'hand-tool-on',
			'hand-tool-drag',
			'zoom-menu-fit',
			'zoom-menu-fit-fr',
			'context-menu-selection',
			'context-menu-selection-fr',
			'context-menu-board',
			'context-menu-board-fr',
			'flowchart-symbols',
			'connector-path',
			'connector-orthogonal',
			'page-tools-dialog',
			'page-tools-dialog-fr',
			'page-tools-guest',
			'page-tools-guest-fr',
			'documents-more-menu',
			'documents-more-menu-shared',
			'documents-more-menu-fr',
			'documents-more-menu-shared-fr',
			// The six of the personal templates (change `personal-page-templates`, online).
			'documents-templates',
			'documents-templates-fr',
			// The six of the folders (change `board-folders`, online).
			'documents-folders',
			'documents-folders-fr',
			// The preview of each board row (change `board-thumbnails`, online).
			'documents-thumbnails',
			'documents-move-to',
			'documents-move-to-fr',
			'documents-delete-folder',
			'documents-delete-folder-fr',
			'template-editor',
			'template-editor-fr',
			'template-export-menu',
			'template-export-menu-fr',
			// The four of the use of page templates (change `insert-page-template`, online).
			'templates-menu',
			'new-board-from-template',
			'templates-menu-fr',
			'new-board-from-template-fr',
			// The two of the reader's board (change `reader-palette-empty`, online).
			'reader-board',
			'reader-board-fr',
			// The two of the drag of a palette tile (change `palette-drag-drop`, local).
			'palette-drag',
			'palette-drop',
		]
		expect(SCREENS.map((s) => s.name)).toEqual(declared)
		expect(expectedShots(selectScreens(SCREENS, []))).toEqual(
			declared.flatMap((n) =>
				n === 'flowchart-symbols' ||
				n === 'connector-path' ||
				n === 'connector-orthogonal' ||
				n === 'palette-drag' ||
				n === 'palette-drop'
					? [`${n}.png`]
					: [`${n}.png`, `${n}--themed.png`],
			),
		)
	})
})

describe('The screenshot command captures the declared screens', () => {
	it('One picture per declared screen and look', () => {
		const selection = selectScreens(SCREENS, ['sign-in', 'privacy'])
		const run = screensRun(selection, 'x', { PATH: '/bin' }, 'darwin')
		expect(run.command).toBe('npx')
		expect(run.args).toEqual([
			'playwright',
			'test',
			'--config',
			'tooling/playwright/playwright.screens.config.ts',
			'--grep',
			' (sign-in|privacy) \\[',
		])
		expect(run.env).toEqual({
			PATH: '/bin',
			TTUFX_SCREENS_CHANGE: 'x',
			TTUFX_SCREENS_DIR: 'screenshots/x',
		})
		expect(run.shell).toBe(false)
		const windows = screensRun(selection, 'x', {}, 'win32')
		expect(windows.command).toBe('npx.cmd')
		expect(windows.shell).toBe(true)
		const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
		expect(pkg.scripts.screenshots).toBe('node tooling/scripts/screenshots.ts')
	})
})

/** A path of the repository. */
function repo(path: string): string {
	return new URL(`../../${path}`, import.meta.url).pathname
}

describe('The screenshots stay out of git and out of CI', () => {
	it('The pictures are not proposed to git', () => {
		const ignored = spawnSync('git', ['check-ignore', '-q', 'screenshots/x/sign-in.png'], {
			cwd: repo(''),
		})
		expect(ignored.status).toBe(0)
	})

	it('The e2e suite does not run the captures', () => {
		const files = readdirSync(repo('tests/e2e/screens'))
		expect(files.filter((f) => f.endsWith('.screen.ts')).length).toBeGreaterThan(0)
		expect(files.filter((f) => f.endsWith('.spec.ts'))).toEqual([])
		expect(existsSync(repo('tooling/playwright/playwright.screens.config.ts'))).toBe(true)
		expect(readFileSync(repo('tooling/playwright/playwright.screens.config.ts'), 'utf8')).toMatch(
			/testDir: '\.\.\/\.\.\/tests\/e2e\/screens'/,
		)
		for (const workflow of readdirSync(repo('.github/workflows')))
			expect(readFileSync(repo(`.github/workflows/${workflow}`), 'utf8')).not.toContain(
				'screenshots',
			)
	})
})

describe('The context menu screens are declared', () => {
	it('The context menu screens are declared', () => {
		const names = [
			'context-menu-selection',
			'context-menu-selection-fr',
			'context-menu-board',
			'context-menu-board-fr',
		]
		const chosen = selectScreens(SCREENS, names)
		expect(chosen.every((s) => s.online)).toBe(true)
		expect(expectedShots(chosen).sort()).toEqual(
			names.flatMap((n) => [`${n}.png`, `${n}--themed.png`]).sort(),
		)
	})
})
