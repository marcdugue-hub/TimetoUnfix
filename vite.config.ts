import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	plugins: [react()],
	server: { port: 5173, strictPort: true },
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		// No unit test until the first change that owns pure logic.
		passWithNoTests: true,
	},
})
