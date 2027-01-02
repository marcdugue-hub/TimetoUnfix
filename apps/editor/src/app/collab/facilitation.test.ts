import { describe, expect, it } from 'vitest'
import { leaderOf, selfLeads, shouldGoto, slideOf } from './facilitation'
import type { Peer } from './presence'
import type { ServerMessage } from './protocol'

function peer(participant: string, fields: Partial<Peer> = {}): Peer {
	return { participant, role: 'owner', color: 0, held: [], n: 0, ...fields }
}

describe('The facilitation of an online page (change facilitation, design D4)', () => {
	it('leaderOf gives the entry of another participant who leads', () => {
		const ada = peer('p1', { name: 'Ada', lead: true })
		expect(leaderOf([peer('p2'), ada], 'p2')).toEqual(ada)
	})

	it('leaderOf gives none when self leads or nobody does', () => {
		expect(leaderOf([peer('p1', { lead: true }), peer('p2')], 'p1')).toBeNull()
		expect(leaderOf([peer('p1'), peer('p2')], 'p2')).toBeNull()
	})

	it('selfLeads is true only on the own entry marked lead', () => {
		expect(selfLeads([peer('p1', { lead: true }), peer('p2')], 'p1')).toBe(true)
		expect(selfLeads([peer('p1', { lead: true }), peer('p2')], 'p2')).toBe(false)
		expect(selfLeads([peer('p1')], 'p1')).toBe(false)
		expect(selfLeads([peer('p1', { lead: true })], null)).toBe(false)
	})

	it('slideOf reads a slide message and the field of a welcome', () => {
		const slide = { frame: 'f2', n: 2, total: 3 }
		expect(slideOf({ t: 'slide', from: 'p1', ...slide })).toEqual(slide)
		const welcome = {
			t: 'welcome',
			participant: 'p2',
			seed: 'ab',
			role: 'guest',
			seq: 1,
			document: {},
			slide,
		} as unknown as ServerMessage
		expect(slideOf(welcome)).toEqual(slide)
	})

	it('slideOf gives null for the end and a welcome without a slide', () => {
		expect(slideOf({ t: 'slide', frame: null })).toBeNull()
		const welcome = {
			t: 'welcome',
			participant: 'p2',
			seed: 'ab',
			role: 'guest',
			seq: 1,
			document: {},
		} as unknown as ServerMessage
		expect(slideOf(welcome)).toBeNull()
	})

	it('shouldGoto only while leading, not presenting, on a change of page', () => {
		expect(shouldGoto({ leading: true, presenting: false, page: 'p2', sent: 'p1' })).toBe(true)
		expect(shouldGoto({ leading: true, presenting: false, page: 'p1', sent: null })).toBe(true)
		expect(shouldGoto({ leading: true, presenting: false, page: 'p1', sent: 'p1' })).toBe(false)
		expect(shouldGoto({ leading: false, presenting: false, page: 'p2', sent: 'p1' })).toBe(false)
		expect(shouldGoto({ leading: true, presenting: true, page: 'p2', sent: 'p1' })).toBe(false)
	})
})
