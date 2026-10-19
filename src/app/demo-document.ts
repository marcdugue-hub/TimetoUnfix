import type { Document } from '../core-pkg/board'

/** What a person sees when the page is opened without the e2e flag: two Bases with members. */
export const DEMO_DOCUMENT: Document = {
	shapes: [
		{ id: 'base-1', kind: 'base', x: 160, y: 120, w: 416, h: 400 },
		{ id: 'base-2', kind: 'base', x: 760, y: 180, w: 416, h: 400 },
		{ id: 'stream-1', kind: 'crewBar', parent: 'base-1', x: 120, y: 260, w: 500, h: 44 },
		{ id: 'stream-2', kind: 'crewBar', parent: 'base-1', x: 200, y: 340, w: 300, h: 44 },
		{ id: 'stream-3', kind: 'crewBar', parent: 'base-2', x: 800, y: 320, w: 340, h: 44 },
	],
}
