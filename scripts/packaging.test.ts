import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The names the package carries (spec `desktop-packaging`, "The package carries the product
 * name", change `app-name`). The configuration and the workflows are read as text, so that the
 * test adds no YAML dependency; the real package is checked by `npm run test:packaged`.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

const pkg = JSON.parse(read('package.json')) as { name: string; productName: string }
const config = read('electron-builder.yml')
const packageWorkflow = read('.github/workflows/package.yml')
const linuxWorkflow = read('.github/workflows/package-linux.yml')

/** The lines of a top-level block of the configuration, without the key's own line. */
function block(text: string, key: string): string {
	const lines = text.split('\n')
	const start = lines.findIndex((line) => line.startsWith(`${key}:`))
	if (start === -1) return ''
	const rest = lines.slice(start + 1)
	const end = rest.findIndex((line) => line.trim().length > 0 && !line.startsWith(' '))
	return (end === -1 ? rest : rest.slice(0, end)).join('\n')
}

describe('The package carries the product name', () => {
	it('names the product TimeToUnfix in package.json and in the configuration', () => {
		expect(pkg.productName).toBe('TimeToUnfix')
		expect(config).toMatch(/^productName: TimeToUnfix$/m)
	})

	it('names every installer after the product', () => {
		expect(config).toMatch(
			/^artifactName: \$\{productName\}-\$\{version\}-\$\{os\}-\$\{arch\}\.\$\{ext\}$/m,
		)
	})

	it('names the executables of Windows and Linux after the product', () => {
		expect(block(config, 'win')).toMatch(/^\s+executableName: TimeToUnfix$/m)
		expect(block(config, 'linux')).toMatch(/^\s+executableName: TimeToUnfix$/m)
	})

	it('keeps the npm name, the application id and the extension', () => {
		expect(pkg.name).toBe('timetounfix')
		expect(config).toMatch(/^appId: io\.github\.marcdugue-hub\.timetounfix$/m)
		expect(block(config, 'fileAssociations')).toMatch(/^\s+- ext: ttufx$/m)
	})

	it('starts the smoke from the executable of the product, on each system', () => {
		expect(packageWorkflow).toContain(
			'release/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix',
		)
		expect(packageWorkflow).toContain('release\\win-unpacked\\TimeToUnfix.exe')
		expect(linuxWorkflow).toContain('/opt/TimeToUnfix/TimeToUnfix$')
	})

	it('lists the installers by the product name in the checksum file', () => {
		expect(packageWorkflow).toContain('sha256sum -- TimeToUnfix-* > SHA256SUMS.txt')
	})

	it('points the helpers of the packaged smoke and of the gate at the new path', () => {
		const path = 'TimeToUnfix.app/Contents/MacOS/TimeToUnfix'
		expect(read('e2e-packaged/helpers/app.ts')).toContain(path)
		expect(read('.agents/skills/opencode-batch/scripts/gate.sh')).toContain(path)
		expect(read('.agents/skills/opencode-batch/SKILL.md')).toContain(path)
	})
})

describe('The icon is shown where the application shows one', () => {
	it('The package holds the icon files (configuration)', () => {
		// The three systems name their icon explicitly, so that what ships is what is committed
		// (change `app-icon`, design D4).
		expect(block(config, 'mac')).toMatch(/^\s+icon: build\/icon\.icns$/m)
		expect(block(config, 'win')).toMatch(/^\s+icon: build\/icon\.ico$/m)
		expect(block(config, 'linux')).toMatch(/^\s+icon: build\/icons$/m)
		// The image a window is given travels next to the application, outside the asar.
		expect(block(config, 'extraResources')).toMatch(
			/^\s+- from: build\/icon\.png\n\s+to: icon\.png$/m,
		)
		for (const file of [
			'build/icon.icns',
			'build/icon.ico',
			'build/icons/512x512.png',
			'build/icon.png',
		]) {
			expect(existsSync(join(ROOT, file)), file).toBe(true)
		}
	})
})
