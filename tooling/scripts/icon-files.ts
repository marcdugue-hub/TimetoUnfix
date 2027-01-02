// The writers of the icon containers, used by `tooling/scripts/build-icon.ts` (change `app-icon`, design
// D2). Both formats accept PNG-compressed images, so a writer only concatenates headers and the
// PNG bytes: no image library, no timestamp, the same input gives the same bytes.

/** The sizes of the PNG set (`tooling/build/icons/<n>x<n>.png`), Linux needs 512 or more. */
export const PNG_SIZES = [16, 32, 48, 64, 128, 256, 512, 1024] as const

/** The sizes of the images of the Windows icon (256 is stored as 0 in the width byte). */
export const ICO_SIZES = [16, 32, 48, 64, 128, 256] as const

/** The typed chunks of the macOS icon and the pixel size of the PNG each one holds. */
export const ICNS_TYPES = [
	['icp4', 16],
	['icp5', 32],
	['icp6', 64],
	['ic07', 128],
	['ic08', 256],
	['ic09', 512],
	['ic10', 1024],
	// The retina variants: 16@2x, 32@2x, 128@2x and 256@2x reuse the PNG of twice the size.
	['ic11', 32],
	['ic12', 64],
	['ic13', 256],
	['ic14', 512],
] as const

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** The size a PNG declares in its IHDR; throws when the bytes are not a PNG. */
export function pngSize(png: Uint8Array): { width: number; height: number } {
	const bytes = Buffer.from(png.buffer, png.byteOffset, png.byteLength)
	const isPng =
		bytes.length >= 24 &&
		SIGNATURE.every((byte, i) => bytes[i] === byte) &&
		bytes.subarray(12, 16).toString('latin1') === 'IHDR'
	if (!isPng) throw new Error('not a PNG')
	return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

/** A Windows icon: an ICONDIR, one 16-byte ICONDIRENTRY per image, then the PNG bytes. */
export function buildIco(images: { size: number; png: Uint8Array }[]): Buffer {
	const header = Buffer.alloc(6 + images.length * 16)
	header.writeUInt16LE(0, 0)
	header.writeUInt16LE(1, 2)
	header.writeUInt16LE(images.length, 4)
	let offset = header.length
	for (const [i, { size, png }] of images.entries()) {
		const at = 6 + i * 16
		// 256 does not fit a byte: the format stores 0.
		header[at] = size >= 256 ? 0 : size
		header[at + 1] = size >= 256 ? 0 : size
		header.writeUInt16LE(1, at + 4)
		header.writeUInt16LE(32, at + 6)
		header.writeUInt32LE(png.length, at + 8)
		header.writeUInt32LE(offset, at + 12)
		offset += png.length
	}
	return Buffer.concat([header, ...images.map(({ png }) => png)])
}

/** A macOS icon: the `icns` magic, the total length, then one typed chunk per image. */
export function buildIcns(images: { type: string; png: Uint8Array }[]): Buffer {
	const chunks = images.map(({ type, png }) => {
		const head = Buffer.alloc(8)
		head.write(type, 0, 4, 'latin1')
		head.writeUInt32BE(8 + png.length, 4)
		return Buffer.concat([head, png])
	})
	const body = Buffer.concat(chunks)
	const head = Buffer.alloc(8)
	head.write('icns', 0, 4, 'latin1')
	head.writeUInt32BE(8 + body.length, 4)
	return Buffer.concat([head, body])
}
