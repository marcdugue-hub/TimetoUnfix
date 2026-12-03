import { describe, expect, it } from 'vitest'
import { mediaAddresses } from './media'

const ID = 'ab'.repeat(32)

describe('The media addresses of an online board', () => {
	it('turns ws into http', () => {
		const media = mediaAddresses('ws://127.0.0.1:7171/board/a')
		expect(media.upload).toBe('http://127.0.0.1:7171/board/a/media')
		expect(media.picture(ID)).toBe(`http://127.0.0.1:7171/media/${ID}`)
	})

	it('turns wss into https', () => {
		const media = mediaAddresses('wss://boards.example/board/a')
		expect(media.upload).toBe('https://boards.example/board/a/media')
		expect(media.picture(ID)).toBe(`https://boards.example/media/${ID}`)
	})

	it('drops the query', () => {
		expect(mediaAddresses('ws://h:1/board/a?role=guest&pages=p1').upload).toBe(
			'http://h:1/board/a/media',
		)
	})

	it('keeps the name encoded', () => {
		expect(mediaAddresses('ws://h:1/board/my%20board?role=owner').upload).toBe(
			'http://h:1/board/my%20board/media',
		)
	})
})
