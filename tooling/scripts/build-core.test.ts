import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { expect, test } from 'vitest'

test('WASM generation › Reuse intact bindings and regenerate after input or output changes', () => {
	const root = mkdtempSync(join(tmpdir(), 'ttufx-core-'))
	try {
		const bin = join(root, 'bin')
		mkdirSync(bin)
		const executable = (name: string, body: string) =>
			writeFileSync(join(bin, name), `#!/bin/sh\n${body}`, { mode: 0o755 })
		executable('brew', 'pwd')
		executable('cargo', 'exit 0')
		executable(
			'wasm-bindgen',
			`
if [ "$1" = --version ]; then echo "wasm-bindgen 1.0.0"; exit; fi
echo built >> calls
mkdir -p "$4"
for f in board.js board_bg.wasm board.d.ts board_bg.wasm.d.ts; do echo output > "$4/$f"; done`,
		)
		cpSync('tooling/scripts', join(root, 'tooling/scripts'), { recursive: true })
		const wasm = join(root, 'temp/target/wasm32-unknown-unknown/release')
		mkdirSync(wasm, { recursive: true })
		const input = join(wasm, 'board_wasm.wasm')
		writeFileSync(input, 'first')
		writeFileSync(
			join(root, 'Cargo.lock'),
			'[[package]]\nname = "wasm-bindgen"\nversion = "1.0.0"\n',
		)
		const build = () => {
			execFileSync('bash', ['tooling/scripts/build-core.sh'], {
				cwd: root,
				env: { ...process.env, PATH: bin + delimiter + process.env.PATH },
			})
			return readFileSync(join(root, 'calls'), 'utf8').trim().split('\n').length
		}
		expect(build()).toBe(1)
		expect(build()).toBe(1)
		writeFileSync(input, 'changed')
		expect(build()).toBe(2)
		writeFileSync(join(root, 'apps/editor/src/core-pkg/board.js'), 'corrupt')
		expect(build()).toBe(3)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
})

test('WASM generation › A checkout-local CLI can override an incompatible system install', () => {
	const shell = readFileSync('tooling/scripts/build-core.sh', 'utf8')
	expect(shell).toContain('.cache/wasm-bindgen/bin')
	expect(shell).toContain('install-wasm-bindgen.sh')
	expect(shell).toContain('CARGO_INSTALL_ROOT')
})
