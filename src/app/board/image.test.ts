import { afterEach, describe, expect, it, vi } from 'vitest'
import { dictionaries } from '../../i18n'
import { ImageUrls, refusalKey, refusalLine, sniffMime } from './image'
import { drawImage } from './image-layer'

describe('The lines of a refused import', () => {
	it('writes the name of the file and the reason, in the language asked', () => {
		const en = dictionaries.en
		const fr = dictionaries.fr
		expect(refusalLine('notes.png', en[refusalKey('unsupported')])).toBe(
			'notes.png: This file is not a supported image.',
		)
		expect(refusalLine('big.png', fr[refusalKey('tooLarge')])).toBe(
			'big.png: Le fichier est trop volumineux (plus de 20 Mo).',
		)
		expect(refusalLine('bad.svg', en[refusalKey('unsafe')])).toBe(
			'bad.svg: This SVG cannot be made safe.',
		)
	})

	it('does not translate or change the name of the file', () => {
		expect(refusalLine('é: ré.png', 'x')).toBe('é: ré.png: x')
	})

	it('has one message per reason, all different', () => {
		const keys = (['tooLarge', 'unsupported', 'unsafe'] as const).map(refusalKey)
		expect(new Set(keys).size).toBe(3)
	})
})

describe('The lines of an image refused online', () => {
	const texts = {
		quota: [
			'The storage space of this board is full.',
			"L'espace de stockage de ce tableau est plein.",
		],
		disk: [
			'The server has no space left for images.',
			"Le serveur n'a plus de place pour les images.",
		],
		forbidden: [
			'You cannot add images to this board.',
			"Vous ne pouvez pas ajouter d'images à ce tableau.",
		],
		unreachable: [
			'The image could not be sent to the server.',
			"L'image n'a pas pu être envoyée au serveur.",
		],
	} as const
	it('names each reason in both languages', () => {
		for (const [reason, [en, fr]] of Object.entries(texts)) {
			const key = refusalKey(reason as keyof typeof texts)
			expect(refusalLine('a.png', dictionaries.en[key])).toBe(`a.png: ${en}`)
			expect(refusalLine('a.png', dictionaries.fr[key])).toBe(`a.png: ${fr}`)
		}
	})

	it('has one message per reason, all different', () => {
		const reasons = [
			'tooLarge',
			'unsupported',
			'unsafe',
			'quota',
			'disk',
			'forbidden',
			'unreachable',
		] as const
		expect(new Set(reasons.map(refusalKey)).size).toBe(7)
	})
})

describe('The media type of a stored asset', () => {
	it('is read from the first bytes', () => {
		expect(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe('image/png')
		expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
		expect(sniffMime(new TextEncoder().encode('<svg xmlns="x"/>'))).toBe('image/svg+xml')
	})
})

describe('The blob URL of an asset', () => {
	function urls() {
		const made: string[] = []
		const revoked: string[] = []
		const store = new Map<string, { bytes: Uint8Array; mime: string }>([
			['a', { bytes: new Uint8Array([1]), mime: 'image/png' }],
			['b', { bytes: new Uint8Array([2]), mime: 'image/jpeg' }],
		])
		const cache = new ImageUrls(
			(id) => store.get(id),
			(_bytes, mime) => {
				const url = `blob:${mime}#${made.length}`
				made.push(url)
				return url
			},
			(url) => revoked.push(url),
		)
		return { cache, made, revoked }
	}

	it('is made once per asset', () => {
		const { cache, made } = urls()
		const first = cache.url('a')
		expect(cache.url('a')).toBe(first)
		expect(cache.url('b')).not.toBe(first)
		expect(made).toHaveLength(2)
	})

	it('is nothing for an asset the session does not hold', () => {
		const { cache, made } = urls()
		expect(cache.url('missing')).toBeUndefined()
		expect(made).toHaveLength(0)
	})

	it('is revoked when the document is replaced, and made again after', () => {
		const { cache, made, revoked } = urls()
		const first = cache.url('a')
		cache.url('b')
		cache.clear()
		expect(revoked.sort()).toEqual(made.slice().sort())
		expect(cache.url('a')).not.toBe(first)
	})
})

describe('The drawing of an image', () => {
	class FakeNode {
		attributes = new Map<string, string>()
		listeners = new Map<string, () => void>()
		constructor(readonly tag: string) {}
		setAttribute(name: string, value: string) {
			this.attributes.set(name, value)
		}
		getAttribute(name: string) {
			return this.attributes.get(name) ?? null
		}
		addEventListener(name: string, fn: () => void) {
			this.listeners.set(name, fn)
		}
	}

	afterEach(() => {
		vi.unstubAllGlobals()
	})

	function draw(url: string | undefined, options?: Parameters<typeof drawImage>[2]) {
		vi.stubGlobal('document', { createElementNS: (_ns: string, tag: string) => new FakeNode(tag) })
		return drawImage({ w: 200, h: 100 }, url, options) as unknown as FakeNode[]
	}

	it('is one image element that fills the box and does not keep the ratio itself', () => {
		const [picture, ...rest] = draw('blob:x')
		expect(rest).toEqual([])
		expect(picture?.tag).toBe('image')
		expect(picture?.getAttribute('href')).toBe('blob:x')
		expect(picture?.getAttribute('width')).toBe('200')
		expect(picture?.getAttribute('height')).toBe('100')
		// The box already has the ratio of the picture.
		expect(picture?.getAttribute('preserveAspectRatio')).toBe('none')
		expect(picture?.getAttribute('data-part')).toBe('picture')
	})

	it('says whether the picture is loaded or failed, for a test to read', () => {
		const [picture] = draw('blob:x')
		expect(picture?.getAttribute('data-state')).toBe('loading')
		picture?.listeners.get('load')?.()
		expect(picture?.getAttribute('data-state')).toBe('loaded')
		picture?.listeners.get('error')?.()
		expect(picture?.getAttribute('data-state')).toBe('error')
	})

	it('draws a strip under the picture and shortens the picture by its height', () => {
		// The box is 200 by 100: the strip of 30 takes the bottom and the picture the 70 above it
		// (change `unfix-cards`, design D5). Without a strip nothing else is drawn.
		const plain = draw('blob:x')
		const withStrip = draw('blob:x', { strip: { height: 30, text: 'Card' } })
		expect(plain).toHaveLength(1)
		expect(withStrip.map((node) => node.getAttribute('data-part'))).toEqual([
			'picture',
			'card-banner',
			'card-banner-line',
			'card-banner-text',
		])
		expect(withStrip[0]?.getAttribute('height')).toBe('70')
		expect(withStrip[1]?.getAttribute('y')).toBe('70')
		expect(withStrip[1]?.getAttribute('height')).toBe('30')
		expect((withStrip[3] as unknown as { textContent?: string }).textContent).toBe('Card')
	})

	it('draws a dashed placeholder when the session has no bytes for the asset', () => {
		const [placeholder] = draw(undefined)
		expect(placeholder?.tag).toBe('rect')
		expect(placeholder?.getAttribute('data-part')).toBe('picture-missing')
	})
})
