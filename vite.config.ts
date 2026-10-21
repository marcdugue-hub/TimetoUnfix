import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

/**
 * The faces of the avatars are bundled in the page, so the build ships the license notice that
 * travels with them (Fluent Emoji, MIT: avatar-smileys, design D8).
 */
function thirdPartyNotices(): Plugin {
	const notice = new URL('./assets/avatars/smyley/LICENSE-fluentui-emoji.txt', import.meta.url)
	return {
		name: 'third-party-notices',
		generateBundle() {
			this.emitFile({
				type: 'asset',
				fileName: 'THIRD_PARTY_NOTICES',
				source: `Fluent Emoji (faces of the avatars)\nhttps://github.com/microsoft/fluentui-emoji\n\n${readFileSync(notice, 'utf8')}`,
			})
		},
	}
}

export default defineConfig({
	plugins: [react(), thirdPartyNotices()],
	define: { __APP_VERSION__: JSON.stringify(version) },
	server: { port: 5173, strictPort: true },
	test: {
		include: ['src/**/*.test.ts', 'electron/**/*.test.ts', 'scripts/**/*.test.ts'],
		environment: 'node',
		// No unit test until the first change that owns pure logic.
		passWithNoTests: true,
	},
})
