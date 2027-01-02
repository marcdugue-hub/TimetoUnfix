import { describe, expect, it } from 'vitest'
import { buildIcns, buildIco, pngSize } from './icon-files'

/**
 * The writers of the two icon containers (spec `desktop-packaging`, "The application has its own
 * icon", change `app-icon`, design D2): bytes in, bytes out, no browser.
 */

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** A buffer that starts like a PNG of the given size (signature and IHDR), then `filler` bytes. */
function fakePng(size: number, filler: number): Buffer {
	const ihdr = Buffer.alloc(25)
	ihdr.writeUInt32BE(13, 0)
	ihdr.write('IHDR', 4, 'latin1')
	ihdr.writeUInt32BE(size, 8)
	ihdr.writeUInt32BE(size, 12)
	return Buffer.concat([SIGNATURE, ihdr, Buffer.alloc(filler, 7)])
}

describe('pngSize', () => {
	it('reads the width and the height from the IHDR', () => {
		expect(pngSize(fakePng(256, 10))).toEqual({ width: 256, height: 256 })
		expect(pngSize(fakePng(16, 0))).toEqual({ width: 16, height: 16 })
	})

	it('throws on a buffer that is not a PNG', () => {
		expect(() => pngSize(Buffer.from('not a png at all, just text bytes here'))).toThrow(
			/not a PNG/,
		)
		expect(() => pngSize(Buffer.alloc(4))).toThrow(/not a PNG/)
	})
})

describe('buildIco', () => {
	const small = fakePng(16, 5)
	const large = fakePng(256, 9)
	const make = () =>
		buildIco([
			{ size: 16, png: small },
			{ size: 256, png: large },
		])

	it('starts with an ICONDIR of type 1 and the count of images', () => {
		const ico = make()
		expect(ico.readUInt16LE(0)).toBe(0)
		expect(ico.readUInt16LE(2)).toBe(1)
		expect(ico.readUInt16LE(4)).toBe(2)
	})

	it('lists each image with its size (0 for 256) and the place of its PNG bytes', () => {
		const ico = make()
		const entry = (i: number) => 6 + i * 16
		expect([ico[entry(0)], ico[entry(0) + 1]]).toEqual([16, 16])
		expect([ico[entry(1)], ico[entry(1) + 1]]).toEqual([0, 0])
		for (const [i, png] of [small, large].entries()) {
			expect(ico.readUInt32LE(entry(i) + 8)).toBe(png.length)
			const offset = ico.readUInt32LE(entry(i) + 12)
			expect(ico.subarray(offset, offset + png.length).equals(png)).toBe(true)
		}
		expect(ico.length).toBe(6 + 2 * 16 + small.length + large.length)
	})

	it('gives the same bytes for the same input', () => {
		expect(make().equals(make())).toBe(true)
	})
})

describe('buildIcns', () => {
	const a = fakePng(128, 11)
	const b = fakePng(1024, 20)
	const make = () =>
		buildIcns([
			{ type: 'ic07', png: a },
			{ type: 'ic10', png: b },
		])

	it('starts with the icns magic and declares the total length', () => {
		const icns = make()
		expect(icns.subarray(0, 4).toString('latin1')).toBe('icns')
		expect(icns.readUInt32BE(4)).toBe(icns.length)
		expect(icns.length).toBe(8 + (8 + a.length) + (8 + b.length))
	})

	it('writes one typed chunk per image, header of 8 bytes then the PNG', () => {
		const icns = make()
		expect(icns.subarray(8, 12).toString('latin1')).toBe('ic07')
		expect(icns.readUInt32BE(12)).toBe(8 + a.length)
		expect(icns.subarray(16, 16 + a.length).equals(a)).toBe(true)
		const second = 8 + 8 + a.length
		expect(icns.subarray(second, second + 4).toString('latin1')).toBe('ic10')
		expect(icns.readUInt32BE(second + 4)).toBe(8 + b.length)
		expect(icns.subarray(second + 8).equals(b)).toBe(true)
	})

	it('gives the same bytes for the same input', () => {
		expect(make().equals(make())).toBe(true)
	})
})
