import { describe, expect, it, vi } from 'vitest'
import { isPrivacyAddress, readPrivacyFacts } from './privacy'

/** A fake `fetch` answering `status` with the JSON `body`. */
function fakeFetch(status: number, body: unknown) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(JSON.stringify(body), { status }),
	)
}

describe('The privacy page on the page (change account-deletion-privacy, design D9)', () => {
	it('names the address of the privacy page', () => {
		expect(isPrivacyAddress({ pathname: '/privacy' })).toBe(true)
		expect(isPrivacyAddress({ pathname: '/privacy/' })).toBe(true)
		expect(isPrivacyAddress({ pathname: '/documents' })).toBe(false)
		expect(isPrivacyAddress({ pathname: '/' })).toBe(false)
	})

	it('reads the facts of the server', async () => {
		const facts = {
			contact: 'privacy@example.test',
			country: 'CA',
			trashDays: 30,
			versionDays: 7,
			imageDays: 1,
			sessionDays: 30,
			logDays: 14,
		}
		const fetcher = fakeFetch(200, facts)
		expect(await readPrivacyFacts(fetcher)).toEqual(facts)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/privacy/facts')
		expect(init?.method ?? 'GET').toBe('GET')
	})

	it('reads no facts from a failed answer', async () => {
		expect(await readPrivacyFacts(fakeFetch(500, { code: 'unavailable' }))).toBeNull()
		const failing = vi.fn(async () => {
			throw new Error('offline')
		})
		expect(await readPrivacyFacts(failing)).toBeNull()
	})
})

describe('The retention facts (change privacy-reauth-retention, design D7)', () => {
	it('keeps the session days and the log days', async () => {
		const facts = await readPrivacyFacts(
			fakeFetch(200, {
				contact: null,
				country: null,
				trashDays: 30,
				versionDays: 7,
				imageDays: 1,
				sessionDays: 30,
				logDays: 14,
			}),
		)
		expect(facts?.sessionDays).toBe(30)
		expect(facts?.logDays).toBe(14)
	})

	it('reads a missing or wrong log retention as none', async () => {
		const missing = await readPrivacyFacts(
			fakeFetch(200, { trashDays: 30, versionDays: 7, imageDays: 1, sessionDays: 30 }),
		)
		expect(missing?.logDays).toBeNull()
		const wrong = await readPrivacyFacts(
			fakeFetch(200, { trashDays: 30, versionDays: 7, imageDays: 1, logDays: '14' }),
		)
		expect(wrong?.logDays).toBeNull()
	})
})
