import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const input = 'temp/target/wasm32-unknown-unknown/release/board_wasm.wasm'
const dir = 'apps/editor/src/core-pkg'
const stamp = 'temp/target/board-bindings.sha256'
const files = ['board.js', 'board.d.ts', 'board_bg.wasm', 'board_bg.wasm.d.ts'].map(
	(name) => `${dir}/${name}`,
)
const version = execFileSync('wasm-bindgen', ['--version'])

function fingerprint() {
	const hash = createHash('sha256').update(version)
	for (const file of [input, ...files]) {
		hash.update(createHash('sha256').update(readFileSync(file)).digest())
	}
	return hash.digest('hex')
}

if (
	!existsSync(stamp) ||
	!files.every((file) => existsSync(file)) ||
	readFileSync(stamp, 'utf8') !== fingerprint()
) {
	execFileSync(
		'wasm-bindgen',
		['--target', 'web', '--out-dir', dir, '--out-name', 'board', input],
		{ stdio: 'inherit' },
	)
	writeFileSync(stamp, fingerprint())
}
