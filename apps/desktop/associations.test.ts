import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The packaging configuration, read as text so that the test adds no YAML dependency (design D9).
 * Its `fileAssociations` block is what the system reads to hand a `.ttufx` file to the application
 * (spec `desktop-packaging`, "The package declares the document type of its files").
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const CONFIG = readFileSync(join(ROOT, 'electron-builder.yml'), 'utf8')

/** The lines of a top-level block of the configuration, without the key's own line. */
function block(text: string, key: string): string[] {
	const lines = text.split('\n')
	const start = lines.findIndex((line) => line.startsWith(`${key}:`))
	if (start === -1) return []
	const rest = lines.slice(start + 1)
	const end = rest.findIndex((line) => line.trim().length > 0 && !line.startsWith(' '))
	return (end === -1 ? rest : rest.slice(0, end)).filter((line) => line.trim().length > 0)
}

/** A value of the block, whatever the quotes and the indentation. */
function value(lines: readonly string[], key: string): string | undefined {
	const line = lines.find((l) => l.trim().replace(/^- /, '').startsWith(`${key}:`))
	return line
		?.trim()
		.replace(/^- /, '')
		.slice(key.length + 1)
		.trim()
		.replace(/^['"]|['"]$/g, '')
}

describe('The package declares the .ttufx type', () => {
	it('declares the extension with a name and a description', () => {
		const associations = block(CONFIG, 'fileAssociations')
		expect(value(associations, 'ext')).toBe('ttufx')
		expect(value(associations, 'name')).toBe('TimeToUnfix document')
		expect(value(associations, 'description')).toBe('TimeToUnfix document')
	})

	it('declares the role of an editor and the mime type of Linux', () => {
		const associations = block(CONFIG, 'fileAssociations')
		expect(value(associations, 'role')).toBe('Editor')
		expect(value(associations, 'mimeType')).toBe('application/x-ttufx')
	})

	it('points at no icon that could go missing', () => {
		const associations = block(CONFIG, 'fileAssociations')
		const icon = value(associations, 'icon')
		// electron-builder's default is the icon of the application: nothing to point at. An icon
		// that is named must be a file of the repository.
		if (icon !== undefined) expect(existsSync(join(ROOT, icon)), icon).toBe(true)
	})

	it('declares the type once, by no second mechanism', () => {
		expect(CONFIG.match(/^fileAssociations:/gm)).toHaveLength(1)
		expect(CONFIG).not.toMatch(/CFBundleDocumentTypes/)
		expect(CONFIG).not.toMatch(/^\s*mimeTypes:/m)
		expect(CONFIG).not.toMatch(/extendInfo/)
	})

	it('keeps the Windows install per user, so that the type is registered for the user', () => {
		// The APP_ASSOCIATE macro writes under SHELL_CONTEXT, the current user for a per-user
		// install (design D2): the installer asks for no administrator (decision 0019).
		expect(value(block(CONFIG, 'nsis'), 'perMachine')).toBe('false')
	})
})
