import type { AgentPageReply, AgentPageRequest } from '../../host'
import type { BoardGateway } from '../board/gateway'

/**
 * The requests of the agents for this window (change `agent-mcp`, design D7), answered through
 * the gateway like any input: `apply` runs each command as one recorded input, in order, and stops
 * at the first that fails; `describe` gives the description of `agent-commands`; `render` builds
 * a PNG with the builder of the Export dialog and changes nothing in the window.
 */

/** Waits for the next animation frame. */
function frame(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

/** The width and the height a PNG gives in its header. */
function pngSize(bytes: Uint8Array): { width: number; height: number } {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	return { width: view.getUint32(16), height: view.getUint32(20) }
}

function refused(code: string, message: string): AgentPageReply {
	return { ok: false, error: { code, message } }
}

export async function handleAgentRequest(
	gateway: BoardGateway | null,
	request: AgentPageRequest,
): Promise<AgentPageReply> {
	if (!gateway) return refused('notReady', 'The window is not ready yet: try again.')
	switch (request.method) {
		case 'apply': {
			const results: unknown[] = []
			for (const [index, command] of request.params.commands.entries()) {
				const outcome = await gateway.applyCommand(command as object)
				if (!outcome.ok) {
					return { ok: true, result: { results, failed: { index, error: outcome.error } } }
				}
				results.push({ index, ...outcome })
			}
			return { ok: true, result: { results } }
		}
		case 'describe':
			return { ok: true, result: gateway.describe() }
		case 'render': {
			const { target, scale } = request.params
			const page = gateway.currentPage()
			await document.fonts.ready
			await frame()
			await frame()
			const built = await gateway.buildRender({
				target,
				format: 'png',
				...(scale === undefined ? {} : { scale }),
			})
			// Rendering changes nothing in the window: the page it entered is left.
			if (gateway.currentPage() !== page) gateway.switchPage(page)
			if (!built.ok) return refused(built.code, `The render failed (${built.code}).`)
			const file = 'files' in built ? built.files[0] : undefined
			if (!file) return refused('failed', 'The render gave no image.')
			return { ok: true, result: { bytes: file.bytes, ...pngSize(file.bytes) } }
		}
		default:
			return refused('invalidRequest', 'The request is not one of the live mode.')
	}
}
