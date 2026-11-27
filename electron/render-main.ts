import { app } from 'electron'
import { parseRenderRequest, renderStatus } from './render'

/**
 * The render mode of the app (change `agent-render`, design D4): a short-lived instance of its
 * own, started by `ttufx render` with `--render=<request>`. A request that is not valid ends the
 * run with the status of a malformed request before any window.
 */
export function runRender(raw: string): void {
	const request = parseRenderRequest(raw)
	if (!request) {
		app.exit(renderStatus('malformed'))
		return
	}
	app.exit(renderStatus('failed'))
}
