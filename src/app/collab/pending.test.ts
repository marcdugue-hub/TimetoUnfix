import { describe, expect, it } from 'vitest'
import type { Shape } from '../../core-pkg/board'
import { Pending } from './pending'
import type { NumberedOp } from './protocol'

/** A post-it record at `x`; the tracker never reads more than the id and the JSON text. */
function postIt(id: string, x: number): Shape {
	return { id, kind: 'postIt', x, y: 0, w: 120, h: 120 } as Shape
}

function put(seq: number, shape: Shape): NumberedOp {
	return { seq, op: 'put', shape }
}

describe('A change in flight is not overwritten by an older one', () => {
	it('A change in flight is not overwritten by an older one › A remote change of a shape with a change in flight is ignored', () => {
		const pending = new Pending()
		pending.seed([postIt('s1', 0)])
		pending.local([postIt('s1', 100)], [])
		expect(pending.flush()).toEqual([{ op: 'put', shape: postIt('s1', 100) }])
		// Another participant's change, numbered before the own one, arrives first: it is dropped.
		expect(pending.incoming('p2', [put(1, postIt('s1', 50))], 'p1')).toEqual([])
	})

	it('A change in flight is not overwritten by an older one › A remote change applies once the own change is back', () => {
		const pending = new Pending()
		pending.seed([postIt('s1', 0)])
		pending.local([postIt('s1', 100)], [])
		pending.flush()
		expect(pending.incoming('p1', [put(1, postIt('s1', 100))], 'p1')).toEqual([])
		expect(pending.incoming('p2', [put(2, postIt('s1', 300))], 'p1')).toEqual([
			{ op: 'put', shape: postIt('s1', 300) },
		])
	})

	it('drops a remote change of a shape changed locally and not yet sent', () => {
		const pending = new Pending()
		pending.seed([postIt('s1', 0)])
		pending.local([postIt('s1', 100)], [])
		expect(pending.incoming('p2', [put(1, postIt('s1', 50))], 'p1')).toEqual([])
	})

	it('keeps the shape in flight until every own operation on it is back', () => {
		const pending = new Pending()
		pending.local([postIt('s1', 10)], [])
		pending.flush()
		pending.local([postIt('s1', 20)], [])
		pending.flush()
		pending.incoming('p1', [put(1, postIt('s1', 10))], 'p1')
		expect(pending.incoming('p2', [put(2, postIt('s1', 50))], 'p1')).toEqual([])
		pending.incoming('p1', [put(3, postIt('s1', 20))], 'p1')
		expect(pending.incoming('p2', [put(4, postIt('s1', 60))], 'p1')).toEqual([
			{ op: 'put', shape: postIt('s1', 60) },
		])
	})

	it('applies remote changes of other shapes at once', () => {
		const pending = new Pending()
		pending.local([postIt('s1', 10)], [])
		pending.flush()
		expect(pending.incoming('p2', [{ seq: 1, op: 'delete', id: 's2' }], 'p1')).toEqual([
			{ op: 'delete', id: 's2' },
		])
	})
})

describe('What a participant sends', () => {
	it('does not send again a record that did not change', () => {
		const pending = new Pending()
		pending.seed([postIt('s1', 0)])
		pending.local([postIt('s1', 0)], [])
		expect(pending.flush()).toEqual([])
		pending.incoming('p2', [put(1, postIt('s2', 5))], 'p1')
		pending.local([postIt('s2', 5)], [])
		expect(pending.flush()).toEqual([])
	})

	it('sends one operation per shape, the last state, at each flush', () => {
		const pending = new Pending()
		pending.local([postIt('s1', 10)], [])
		pending.local([postIt('s1', 20), postIt('s2', 0)], [])
		expect(pending.flush()).toEqual([
			{ op: 'put', shape: postIt('s1', 20) },
			{ op: 'put', shape: postIt('s2', 0) },
		])
		expect(pending.flush()).toEqual([])
	})

	it('sends a delete of a removed shape', () => {
		const pending = new Pending()
		pending.seed([postIt('s1', 0)])
		pending.local([], ['s1'])
		expect(pending.flush()).toEqual([{ op: 'delete', id: 's1' }])
	})
})
