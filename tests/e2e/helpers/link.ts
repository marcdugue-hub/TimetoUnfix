import type { Page, WebSocketRoute } from '@playwright/test'

/**
 * The connection of one page to the board server, under the test's control (change
 * `online-client`, design D9): every board socket of the page goes through a proxy, so that a test
 * can cut it, refuse the next connections and read when the page tried.
 */
export interface Link {
	/** Closes every open connection of the page, on both sides: the connection is lost. */
	cut(): Promise<void>
	/** Closes the next `n` connections the page opens at once, before they reach the server. */
	refuse(n: number): void
	/** The times (ms since the epoch) at which the page opened each connection, in order. */
	attempts(): number[]
}

const links = new WeakMap<Page, Link>()

/** Installs the proxy on `page`; call before `goto`. */
export async function installLink(page: Page): Promise<Link> {
	const open = new Set<{ page: WebSocketRoute; server: WebSocketRoute }>()
	const times: number[] = []
	let refusing = 0
	await page.routeWebSocket(/\/board\//, (socket) => {
		times.push(Date.now())
		if (refusing > 0) {
			refusing -= 1
			void socket.close()
			return
		}
		const server = socket.connectToServer()
		const pair = { page: socket, server }
		open.add(pair)
		socket.onClose(() => open.delete(pair))
		server.onClose(() => open.delete(pair))
	})
	const link: Link = {
		async cut() {
			const pairs = [...open]
			open.clear()
			for (const pair of pairs) {
				await pair.server.close()
				await pair.page.close()
			}
		},
		refuse(n) {
			refusing = n
		},
		attempts: () => [...times],
	}
	links.set(page, link)
	return link
}

/** The link `joinBoard` installed on `page` with the option `link`. */
export function linkOf(page: Page): Link {
	const link = links.get(page)
	if (!link) throw new Error('joinBoard was not given the option link')
	return link
}
