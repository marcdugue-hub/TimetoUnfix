import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

/**
 * The faces of the avatars and the four text fonts are bundled in the page, so the build ships the
 * license notices that travel with them (Fluent Emoji, MIT: avatar-smileys, design D8; Inter,
 * Lora, Caveat and JetBrains Mono, SIL OFL 1.1: spec `text-style`, design D10; Roboto and Selawik,
 * the fonts of the sign-in buttons, SIL OFL 1.1: decision 0140). The official
 * unFIX cards are bundled too, so their notice (origin, copyright, license) is written here
 * (spec `unfix-cards`, decision 0027).
 */
function thirdPartyNotices(): Plugin {
	const emoji = new URL('./assets/avatars/smyley/LICENSE-fluentui-emoji.txt', import.meta.url)
	/** The four bundled fonts, with the upstream address of each (the `@fontsource` family). */
	const fonts = [
		['Inter', 'https://github.com/rsms/inter', 'LICENSE-inter.txt'],
		['Lora', 'https://github.com/cyrealtype/Lora-Cyrillic', 'LICENSE-lora.txt'],
		['Caveat', 'https://github.com/googlefonts/caveat', 'LICENSE-caveat.txt'],
		['JetBrains Mono', 'https://github.com/JetBrains/JetBrainsMono', 'LICENSE-jetbrains-mono.txt'],
	] as const
	/** The fonts of the sign-in buttons (decision 0140), each with its licence file unmodified. */
	const signInFonts = [
		[
			'Roboto (font of the Google sign-in button)',
			'https://github.com/googlefonts/roboto-classic',
			'./node_modules/@fontsource/roboto/LICENSE',
		],
		[
			'Selawik (font of the Microsoft sign-in button)',
			'https://github.com/microsoft/Selawik',
			'./assets/fonts/selawik/LICENSE.txt',
		],
	] as const
	return {
		name: 'third-party-notices',
		generateBundle() {
			const blocks = [
				`Fluent Emoji (faces of the avatars)\nhttps://github.com/microsoft/fluentui-emoji\n\n${readFileSync(emoji, 'utf8')}`,
			]
			for (const [name, url, file] of fonts) {
				const license = readFileSync(new URL(`./assets/fonts/${file}`, import.meta.url), 'utf8')
				blocks.push(`${name} (text font)\n${url}\n\n${license}`)
			}
			for (const [name, url, file] of signInFonts) {
				blocks.push(`${name}\n${url}\n\n${readFileSync(new URL(file, import.meta.url), 'utf8')}`)
			}
			blocks.push(
				[
					'Official unFIX cards (pictures of the cards dialog)',
					'https://unfix.com/',
					'',
					'The pictures under assets/cards/ (82 English and 79 French cards of unFIX) are bundled unchanged.',
					'Copyright (c) M3K (unFIX). License: CC BY-NC-SA (attribution, non-commercial, share-alike).',
					'The terms apply to the cards, not to the code of the application. Every card shown on a',
					'board carries a banner with this attribution. See assets/README.md.',
				].join('\n'),
			)
			this.emitFile({
				type: 'asset',
				fileName: 'THIRD_PARTY_NOTICES',
				source: blocks.join('\n\n'),
			})
		},
	}
}

export default defineConfig({
	plugins: [react(), thirdPartyNotices()],
	define: { __APP_VERSION__: JSON.stringify(version) },
	/** Every build output lives under the git-ignored temp/ folder. */
	build: { outDir: 'temp/dist', emptyOutDir: true },
	server: {
		port: 5173,
		strictPort: true,
		watch: { ignored: ['**/_Marc/**', '**/screenshots/**', '**/export_miro/**'] },
		fs: {
			// Setting deny replaces Vite's defaults. Preserve them alongside local exclusions.
			deny: [
				'.env',
				'.env.*',
				'*.{crt,pem,key,p12,pfx,cer,der}',
				'.npmrc',
				'.yarnrc.yml',
				'**/.git/**',
				'**/_Marc/**',
				'**/screenshots/**',
				'**/export_miro/**',
				'**/AGENTS.local.md',
				'**/.online-data/**',
				'**/.cache/**',
			],
		},
	},
	test: {
		include: [
			'apps/editor/src/**/*.test.ts',
			'apps/desktop/**/*.test.ts',
			'tooling/scripts/**/*.test.ts',
		],
		environment: 'node',
		// No unit test until the first change that owns pure logic.
		passWithNoTests: true,
	},
})
