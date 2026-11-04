import type { PixelSize } from './size'

/**
 * Rasterizes the SVG file into a PNG (spec `export`, "A PNG is rasterized from the same SVG";
 * design D4): the file is a blob, loaded as an image, decoded, drawn into a canvas of the final
 * size and read back with `toBlob`. The picture is the file itself, with its fonts and its
 * pictures inside it, so the PNG cannot disagree with the SVG and nothing is loaded from outside.
 */

/** Waits for the next paint, so that a font that came with the picture is ready. */
function nextFrame(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

export async function rasterize(svg: string, size: PixelSize): Promise<Uint8Array> {
	const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
	try {
		const image = new Image()
		image.src = url
		await image.decode()
		const canvas = document.createElement('canvas')
		canvas.width = size.w
		canvas.height = size.h
		const context = canvas.getContext('2d')
		if (!context) throw new Error('The picture could not be drawn')
		// The first draw may meet a face that is still being decoded and use a fallback: draw once to
		// start it, wait for a frame, draw again on a clean canvas (design D4, risk 1).
		context.drawImage(image, 0, 0, size.w, size.h)
		await nextFrame()
		context.clearRect(0, 0, size.w, size.h)
		context.drawImage(image, 0, 0, size.w, size.h)
		const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
		if (!blob) throw new Error('The picture could not be written')
		return new Uint8Array(await blob.arrayBuffer())
	} finally {
		URL.revokeObjectURL(url)
	}
}
