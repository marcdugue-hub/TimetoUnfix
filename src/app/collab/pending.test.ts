import { describe, expect, it } from 'vitest'
import type { Patch, PatchOp, Shape } from '../../core-pkg/board'
import { Pending } from './pending'

/** A post-it record at `x`; the in-flight rule only reads the keys of the operations. */
function postIt(id: string, x: number): Shape {
	return { id, kind: 'postIt', x, y: 0, w: 120, h: 120 } as Shape
}

function put(id: string, x: number): PatchOp {
	return { op: 'put', page: 'page-0', shape: postIt(id, x) }
}

function patch(...ops: PatchOp[]): Patch {
	return { v: 1, base: 0, ops }
}

describe('A change in flight is not overwritten by an older one', () => {
	it('A change in flight is not overwritten by an older one › A remote change of a shape with a change in flight is ignored', () => {
		const pending = new Pending()
		pending.sent(patch(put('s1', 100)))
		// Another participant's patch, numbered before the own one, arrives first: its operation on
		// s1 is dropped, its operation on s2 applies.
		expect(pending.incoming('p2', 'p1', patch(put('s1', 50), put('s2', 7)))).toEqual(
			patch(put('s2', 7)),
		)
	})

	it('A change in flight is not overwritten by an older one › A remote change applies once the own change is back', () => {
		const pending = new Pending()
		pending.sent(patch(put('s1', 100)))
		expect(pending.incoming('p1', 'p1', patch(put('s1', 100)))).toBeNull()
		expect(pending.incoming('p2', 'p1', patch(put('s1', 300)))).toEqual(patch(put('s1', 300)))
	})

	it('keeps a key in flight until every own patch on it is back', () => {
		const pending = new Pending()
		pending.sent(patch(put('s1', 10)))
		pending.sent(patch(put('s1', 20)))
		pending.incoming('p1', 'p1', patch(put('s1', 10)))
		expect(pending.incoming('p2', 'p1', patch(put('s1', 50)))).toEqual(patch())
		pending.incoming('p1', 'p1', patch(put('s1', 20)))
		expect(pending.incoming('p2', 'p1', patch(put('s1', 60)))).toEqual(patch(put('s1', 60)))
	})

	it('drops a remote change of a page, the settings or the slides in flight', () => {
		const pending = new Pending()
		pending.sent(
			patch({ op: 'pageRename', id: 'page-0', name: 'Workshop' }, { op: 'slides', ids: ['f1'] }),
		)
		const remote = patch(
			{ op: 'pageBackground', id: 'page-0', color: '#ffffff', slot: undefined },
			{ op: 'slides', ids: [] },
			{ op: 'pageRename', id: 'page-1', name: 'Other' },
		)
		expect(pending.incoming('p2', 'p1', remote)).toEqual(
			patch({ op: 'pageRename', id: 'page-1', name: 'Other' }),
		)
	})

	it('drops a remote change of the tool set of a page in flight only (change page-tool-sets)', () => {
		const tools = (id: string): PatchOp => ({
			op: 'pageTools',
			id,
			hidden: { participants: ['diagram'] },
		})
		const pending = new Pending()
		pending.sent(patch(tools('page-0')))
		expect(pending.incoming('p2', 'p1', patch(tools('page-0'), tools('page-1')))).toEqual(
			patch(tools('page-1')),
		)
	})

	it('forgets every patch in flight when the board is given back', () => {
		const pending = new Pending()
		pending.sent(patch(put('s1', 10)))
		pending.clear()
		expect(pending.incoming('p2', 'p1', patch(put('s1', 50)))).toEqual(patch(put('s1', 50)))
	})
})
