/**
 * Test support of `tests/e2e/server-cleanup.spec.ts` (change `e2e-server-cleanup`, design D4): a plain
 * Node process that starts a board-server and a fake provider through the helpers, prints
 * `ready`, then reads one command from stdin: `exit` (a normal exit), `throw` (an uncaught error)
 * or `stop` (calls the server's `stop()`, then prints `stopped`). Run with `node` from the
 * repository root (type stripping).
 */
import { registerHooks } from 'node:module'

// The helpers import each other without an extension, as the Playwright loader allows.
registerHooks({
	resolve(specifier, context, nextResolve) {
		if (
			context.parentURL?.includes('/e2e/') &&
			specifier.startsWith('.') &&
			!/\.[cm]?[jt]s$/.test(specifier)
		) {
			return nextResolve(`${specifier}.ts`, context)
		}
		return nextResolve(specifier, context)
	},
})

const { startServer } = await import('./server.ts')
const { startFake } = await import('./auth.ts')

const server = await startServer('')
await startFake()
process.stdout.write('ready\n')

process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk: string) => {
	const command = chunk.trim()
	if (command === 'exit') process.exit(0)
	if (command === 'throw') throw new Error('the worker failed')
	if (command === 'stop') {
		void server.stop().then(() => process.stdout.write('stopped\n'))
	}
})
