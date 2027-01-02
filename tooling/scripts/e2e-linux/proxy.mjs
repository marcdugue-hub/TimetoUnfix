// Inside the container of `npm run test:e2e:linux` (change ci-online, design D5): forwards the
// page's port to the dev server of the host, and answers the health checks of the two servers of
// the online tests, which are not started here, so that Playwright starts none of them.
import http from 'node:http'
import net from 'node:net'

const port = Number(process.env.TTUFX_PORT ?? '5174')
net
	.createServer((client) => {
		const host = net.connect(port, 'host.docker.internal')
		client.pipe(host).pipe(client)
		client.on('error', () => host.destroy())
		host.on('error', () => client.destroy())
	})
	.listen(port, '127.0.0.1')
for (const health of [
	process.env.TTUFX_SERVER_PORT ?? '7171',
	process.env.TTUFX_SERVED_PORT ?? '7172',
]) {
	http.createServer((_, answer) => answer.end('ok')).listen(Number(health), '127.0.0.1')
}
