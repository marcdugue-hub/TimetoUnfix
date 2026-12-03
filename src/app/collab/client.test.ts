import { describe, expect, it } from 'vitest'
import { onlineAddress } from './client'

const page = { protocol: 'http:', host: 'localhost:5173' }

describe('The online address of a page', () => {
	it('is null without a board', () => {
		expect(onlineAddress('?e2e=1', page)).toBeNull()
	})

	it('resolves a bare board name on the host of the page', () => {
		expect(onlineAddress('?board=demo', page)).toBe('ws://localhost:5173/board/demo')
		expect(onlineAddress('?board=demo', { protocol: 'https:', host: 'boards.example' })).toBe(
			'wss://boards.example/board/demo',
		)
	})

	it('passes the role and the shared pages of the page along', () => {
		expect(onlineAddress('?board=demo&role=guest&pages=p1,p2', page)).toBe(
			'ws://localhost:5173/board/demo?role=guest&pages=p1%2Cp2',
		)
		expect(onlineAddress('?board=ws%3A%2F%2F127.0.0.1%3A7171%2Fboard%2Fa&role=reader', page)).toBe(
			'ws://127.0.0.1:7171/board/a?role=reader',
		)
	})

	it('keeps a WebSocket address as it is', () => {
		expect(onlineAddress('?board=ws%3A%2F%2F127.0.0.1%3A7171%2Fboard%2Fa', page)).toBe(
			'ws://127.0.0.1:7171/board/a',
		)
	})
})
