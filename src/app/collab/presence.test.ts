import { describe, expect, it } from 'vitest'
import {
	type Clock,
	displayName,
	heldByOthers,
	initials,
	keptSelection,
	ordered,
	type Peer,
	Throttle,
	visible,
} from './presence'

function peer(participant: string, fields: Partial<Peer> = {}): Peer {
	return { participant, role: 'guest', color: 0, held: [], n: 0, ...fields }
}

describe('The presence of the participants (change presence, design D6)', () => {
	it('initials take two words, else two letters, else the role', () => {
		expect(initials('Ada Lovelace', 'owner')).toBe('AL')
		expect(initials('Bob', 'guest')).toBe('BO')
		expect(initials('  cleo  de  mérode  ', 'guest')).toBe('CD')
		expect(initials('  ', 'reader')).toBe('R')
		expect(initials('', 'owner')).toBe('O')
	})

	it('displayName falls back on the name of the role', () => {
		const t = (key: string) => `<${key}>`
		expect(displayName(peer('p1', { name: 'Ada' }), t)).toBe('Ada')
		expect(displayName(peer('p1', { role: 'owner' }), t)).toBe('<presence.owner>')
		expect(displayName(peer('p1', { role: 'guest', name: ' ' }), t)).toBe('<presence.guest>')
		expect(displayName(peer('p1', { role: 'reader' }), t)).toBe('<presence.reader>')
	})

	it('ordered puts the participant itself first, then the join order', () => {
		const peers = [peer('p10'), peer('p2'), peer('p1'), peer('p3')]
		expect(ordered(peers, 'p3').map((p) => p.participant)).toEqual(['p3', 'p1', 'p2', 'p10'])
		expect(ordered(peers, null).map((p) => p.participant)).toEqual(['p1', 'p2', 'p3', 'p10'])
	})

	it('visible shows eight as eight, nine as seven and +2', () => {
		const eight = Array.from({ length: 8 }, (_, i) => peer(`p${i + 1}`))
		expect(visible(eight)).toEqual({ shown: eight, more: 0 })
		const nine = [...eight, peer('p9')]
		expect(visible(nine)).toEqual({ shown: nine.slice(0, 7), more: 2 })
	})

	it('heldByOthers gives the elements of the page the others hold', () => {
		const ada = peer('p1', { page: 'a', held: ['s1', 's2'] })
		const bob = peer('p2', { page: 'a', held: ['s3'] })
		const cleo = peer('p3', { page: 'b', held: ['s4'] })
		const held = heldByOthers([ada, bob, cleo], 'p2', 'a')
		expect([...held.keys()].sort()).toEqual(['s1', 's2'])
		expect(held.get('s1')).toBe(ada)
	})

	it('keptSelection drops what the server did not give, for the last select only', () => {
		// The first-wins race: the server gave s1 only.
		expect(keptSelection(['s1', 's2'], peer('p1', { held: ['s1'], n: 3 }), 3)).toEqual(['s1'])
		// The timeout: the server gives nothing any more.
		expect(keptSelection(['s1'], peer('p1', { held: [], n: 3 }), 3)).toEqual([])
		// A stale answer, to an older select, keeps the selection.
		expect(keptSelection(['s1', 's2'], peer('p1', { held: ['s1'], n: 2 }), 3)).toEqual([
			's1',
			's2',
		])
		expect(keptSelection(['s1'], undefined, 3)).toEqual(['s1'])
	})

	it('the throttle sends the first and the last of ten calls in one interval', () => {
		let now = 0
		const timers: { at: number; run: () => void }[] = []
		const clock: Clock = {
			now: () => now,
			later: (run, ms) => timers.push({ at: now + ms, run }),
		}
		const sent: number[] = []
		const throttle = new Throttle<number>(50, (v) => sent.push(v), clock)
		for (let i = 1; i <= 10; i += 1) {
			throttle.push(i)
			now += 4
		}
		expect(sent).toEqual([1])
		now = 50
		for (const timer of timers.splice(0)) if (timer.at <= now) timer.run()
		expect(sent).toEqual([1, 10])
		now = 200
		for (const timer of timers.splice(0)) timer.run()
		expect(sent).toEqual([1, 10])
		throttle.push(11)
		expect(sent).toEqual([1, 10, 11])
	})
})
