import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type BrowserContext, expect, type Page } from '@playwright/test'
import { freePort, type OwnServer, startServer, track } from './server'

/**
 * The sign-in of the owners in the browser (change `owner-auth`, design D10): the fake OpenID
 * Connect provider (`temp/target/debug/board-oidc-fake`, built with the shared server), and a
 * board-server of its own that serves the built page and signs its owners in through the fake,
 * the join address not trusted. The page is opened on `http://localhost:<port>`, where Chromium
 * keeps the `Secure` cookies of a loopback address.
 */
export interface Fake {
	url: string
	stop(): Promise<void>
}

/** Starts the fake provider on a free port and waits for its discovery document. */
export async function startFake(): Promise<Fake> {
	const port = await freePort()
	const child = track(
		spawn('temp/target/debug/board-oidc-fake', ['--port', String(port)], {
			stdio: 'ignore',
		}),
	)
	const url = `http://127.0.0.1:${port}`
	const deadline = Date.now() + 15_000
	for (;;) {
		try {
			const answer = await fetch(`${url}/google/.well-known/openid-configuration`)
			if (answer.ok) break
		} catch {
			// not listening yet
		}
		if (Date.now() > deadline) {
			child.kill()
			throw new Error(`the fake provider on ${port} did not start`)
		}
		await new Promise((r) => setTimeout(r, 100))
	}
	return {
		url,
		stop: () =>
			new Promise<void>((resolve) => {
				if (child.exitCode !== null) return resolve()
				child.once('exit', () => resolve())
				child.kill('SIGTERM')
			}),
	}
}

/** The built page the Playwright config serves (tests/e2e/online-client/start-served.sh). */
function webRoot(): string {
	const root =
		process.env.TTUFX_PREBUILT_WEB === '1'
			? join(process.cwd(), 'temp', 'dist')
			: join(tmpdir(), `ttufx-e2e-web-${process.env.TTUFX_SERVED_PORT ?? '7172'}`)
	if (!existsSync(join(root, 'index.html'))) throw new Error(`no built page in ${root}`)
	return root
}

/** A board-server that signs in its owners: its port and the origin of its page. */
export interface SignedInServer extends OwnServer {
	origin: string
}

/**
 * Starts a server signed in through `fake`, whose whitelist is `owners` (the first the admin),
 * its configuration adding the TOML lines `extra` (change `document-versions`).
 */
export async function startSignedIn(
	fake: Fake,
	owners: string[],
	extra: string[] = [],
): Promise<SignedInServer> {
	const server = await startServer(
		(port) =>
			[
				`web_root = ${JSON.stringify(webRoot())}`,
				`public_url = "http://localhost:${port}"`,
				...extra,
				'[providers.google]',
				`issuer = "${fake.url}/google"`,
				'client_id = "google-client"',
				'client_secret = "google-secret"',
				'[providers.microsoft]',
				`issuer = "${fake.url}/microsoft/common/v2.0"`,
				'client_id = "microsoft-client"',
				'client_secret = "microsoft-secret"',
				...owners.flatMap((email, i) => [
					'[[owners]]',
					`email = ${JSON.stringify(email)}`,
					...(i === 0 ? ['admin = true'] : []),
				]),
			].join('\n'),
		{ trustAddressRoles: false },
	)
	return { ...server, origin: `http://localhost:${server.port}` }
}

/** The address of board `board` on `server`, with the test hook. */
export function boardPage(server: SignedInServer, board: string): string {
	return `${server.origin}/?e2e=1&board=${encodeURIComponent(board)}`
}

/** The roles of the welcomes `page` receives from now on, in order. */
export function welcomeRoles(page: Page): string[] {
	const roles: string[] = []
	page.on('websocket', (socket) =>
		socket.on('framereceived', (frame) => {
			const text = String(frame.payload)
			if (text.includes('"t":"welcome"')) roles.push(String(JSON.parse(text).role))
		}),
	)
	return roles
}

/**
 * The person confirms `email` in the form of the fake provider (the default: verified, no fault,
 * signed in now). `authAge` fills "Auth age": seconds ago, or `none` for a token without
 * `auth_time` (change `privacy-reauth-retention`, design D8).
 */
export async function confirmAtProvider(
	page: Page,
	email: string,
	fields: { name?: string; givenName?: string; authAge?: string } = {},
): Promise<void> {
	await expect(page.getByRole('heading', { name: 'Fake provider' })).toBeVisible()
	await page.getByLabel('E-mail').fill(email)
	if (fields.name !== undefined) await page.getByLabel('Name', { exact: true }).fill(fields.name)
	// The `given_name` claim (change `board-folders`, design D3); left empty, no claim.
	if (fields.givenName !== undefined) await page.getByLabel('Given name').fill(fields.givenName)
	if (fields.authAge !== undefined) await page.getByLabel('Auth age').fill(fields.authAge)
	await page.getByRole('button', { name: 'Continue' }).click()
}

/** The sign-in screen's link of `provider` (`Google` or `Microsoft`), in English. */
export function signInWith(page: Page, provider: 'Google' | 'Microsoft') {
	return page.getByRole('link', { name: `Sign in with ${provider}` })
}

/** Signs `email` in with `provider` from the sign-in screen of `page`, back on its board. */
export async function signIn(
	page: Page,
	provider: 'Google' | 'Microsoft',
	email: string,
	fields: { name?: string; givenName?: string } = {},
): Promise<void> {
	await signInWith(page, provider).click()
	await confirmAtProvider(page, email, fields)
	await page.waitForFunction(() => window.__e2e?.ready === true)
}

/**
 * Keeps the session cookies of `origin` in a WebKit context (change `cross-browser-smoke`, design
 * D10). The server sets them `Secure` (design D4 of `owner-auth`), and Playwright's WebKit, unlike
 * Chromium and Firefox, drops a `Secure` cookie of `http://localhost`: the test servers serve no
 * TLS, a real server does. Every answer of the sign-in routes goes through the test: its cookies
 * are written into the context without `Secure` (or cleared), and a redirect is followed by the
 * page itself, since WebKit cannot be handed a redirect.
 */
export async function keepLoopbackCookies(context: BrowserContext, origin: string): Promise<void> {
	await context.route(`${origin}/auth/**`, async (route) => {
		const response = await route.fetch({ maxRedirects: 0 })
		for (const header of response.headersArray()) {
			if (header.name.toLowerCase() !== 'set-cookie') continue
			const [pair = '', ...attributes] = header.value.split(';')
			const eq = pair.indexOf('=')
			const name = pair.slice(0, eq).trim()
			const value = pair.slice(eq + 1).trim()
			const cleared = attributes.some((a) => a.trim().toLowerCase() === 'max-age=0')
			if (cleared || value === '') await context.clearCookies({ name })
			else
				await context.addCookies([
					{ name, value, url: origin, httpOnly: true, secure: false, sameSite: 'Lax' },
				])
		}
		const location = response.headers().location
		if (response.status() >= 300 && response.status() < 400 && location) {
			await route.fulfill({
				status: 200,
				contentType: 'text/html',
				body: `<script>location.replace(${JSON.stringify(location)})</script>`,
			})
		} else await route.fulfill({ response })
	})
}
