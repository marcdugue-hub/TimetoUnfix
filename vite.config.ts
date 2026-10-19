import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
	plugins: [react()],
	define: { __APP_VERSION__: JSON.stringify(version) },
	server: { port: 5173, strictPort: true },
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		// No unit test until the first change that owns pure logic.
		passWithNoTests: true,
	},
})
