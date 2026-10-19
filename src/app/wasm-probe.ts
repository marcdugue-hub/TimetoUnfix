import init, { type ProbePoint, probe_add, probe_translate } from '../core-pkg/board'

export interface WasmProbe {
	ready: boolean
	add(a: number, b: number): number
	translate(p: ProbePoint, dx: number, dy: number): ProbePoint
}

declare global {
	interface Window {
		__wasmProbe?: WasmProbe
	}
}

/** Throw-away smoke probe of task 1.3; replaced by the real boundary in the harness rewrite. */
export async function loadWasmProbe(): Promise<void> {
	await init()
	window.__wasmProbe = { ready: true, add: probe_add, translate: probe_translate }
}
