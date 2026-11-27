import type { HostAdapter, RenderJob } from '../../host'
import type { BoardGateway } from '../board/gateway'

/** Waits for the next animation frame. */
function frame(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

/**
 * Runs the render job of a render window (change `agent-render`, design D6): once the document
 * of the window is open, waits until the drawing is settled (the fonts, then two frames, so that
 * the texts are laid out and the pictures decoded), builds the files with the builder of the
 * Export dialog and hands them to the shell. A document the core refused is `invalidFile`.
 */
export async function runRender(
	gateway: BoardGateway,
	job: RenderJob,
	host: HostAdapter,
	opened: boolean,
): Promise<void> {
	if (!opened) {
		await host.finishRender({ ok: false, code: 'invalidFile' })
		return
	}
	try {
		await document.fonts.ready
		await frame()
		await frame()
		await host.finishRender(await gateway.buildRender(job))
	} catch {
		await host.finishRender({ ok: false, code: 'failed' })
	}
}
