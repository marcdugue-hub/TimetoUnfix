import { SHADOW } from '../board/shadow'
import type { Rect } from './box'
import type { PixelSize } from './size'

/**
 * Rasterizes the drawing into a PNG (spec `export`, "A PNG is rasterized from the same SVG"; design
 * D4). The drawing comes as layers in paint order: a run of shapes is one SVG file, and a picture is
 * drawn from its blob URL between two of them. A picture is not drawn through the SVG because the
 * policy of the desktop page lets an image load no `data:` address, which an SVG image would need
 * for the picture embedded in it; the blob URL is the one source the policy allows. Each SVG layer
 * is the file the SVG export would give for its shapes: the same box, the same fonts and the same
 * drawing, with the text as SVG text (see `text.ts`).
 *
 * A picture layer holds the picture in the frame of its shape: `rect` starts at the origin of the
 * shape and has the size of the picture, and `angle` is the angle the board turns the shape by
 * about that origin (change `png-turned-image`, design D1). The canvas draws it as the SVG group
 * is drawn, `translate(x y) rotate(angle)` under the scale of the file, so a turned picture keeps
 * its size and ratio; the shadow is set before the transform, and the canvas keeps its offset in
 * the axes of the page (design D2, D4). An unturned picture is drawn by the one call of before.
 */
export type Layer =
	| { type: 'svg'; svg: string }
	| { type: 'picture'; url: string; rect: Rect; angle: number; shadow: boolean }

/**
 * Casts the one shadow of the board under what the context draws next, at the scale of the file:
 * the picture of an image is drawn from its blob URL and not through the SVG filter, so it casts
 * the shadow of the filter with the shadow of the canvas, from the same constant (spec `export`,
 * "Every shadow of the board is in the file"). The canvas does not scale its shadow with a
 * transform: the offset and the blur are given in pixels, and a blur of `2σ` is a Gaussian of
 * standard deviation `σ`, as `feDropShadow` draws.
 */
function castShadow(context: CanvasRenderingContext2D, sx: number, sy: number): void {
	context.shadowColor = `rgba(0, 0, 0, ${SHADOW['flood-opacity']})`
	context.shadowBlur = 2 * SHADOW.stdDeviation * Math.min(sx, sy)
	context.shadowOffsetX = SHADOW.dx * sx
	context.shadowOffsetY = SHADOW.dy * sy
}

/** Waits for the next paint, so that a font that came with an image is ready. */
function nextFrame(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

async function load(url: string): Promise<HTMLImageElement> {
	const image = new Image()
	image.src = url
	await image.decode()
	return image
}

export async function rasterize(
	layers: readonly Layer[],
	box: Rect,
	size: PixelSize,
): Promise<Uint8Array> {
	const urls: string[] = []
	try {
		const images = await Promise.all(
			layers.map((layer) => {
				if (layer.type === 'picture') return load(layer.url)
				const url = URL.createObjectURL(
					new Blob([layer.svg], { type: 'image/svg+xml;charset=utf-8' }),
				)
				urls.push(url)
				return load(url)
			}),
		)
		const canvas = document.createElement('canvas')
		canvas.width = size.w
		canvas.height = size.h
		const context = canvas.getContext('2d')
		if (!context) throw new Error('The picture could not be drawn')
		const sx = size.w / box.w
		const sy = size.h / box.h
		const draw = () => {
			context.clearRect(0, 0, size.w, size.h)
			layers.forEach((layer, index) => {
				const image = images[index] as HTMLImageElement
				if (layer.type === 'svg') {
					context.drawImage(image, 0, 0, size.w, size.h)
				} else {
					const { rect, angle } = layer
					context.save()
					if (layer.shadow) castShadow(context, sx, sy)
					if (angle === 0) {
						context.drawImage(
							image,
							(rect.x - box.x) * sx,
							(rect.y - box.y) * sy,
							rect.w * sx,
							rect.h * sy,
						)
					} else {
						context.translate((rect.x - box.x) * sx, (rect.y - box.y) * sy)
						context.scale(sx, sy)
						context.rotate((angle * Math.PI) / 180)
						context.drawImage(image, 0, 0, rect.w, rect.h)
					}
					context.restore()
				}
			})
		}
		// The first draw may meet a face that is still being decoded and use a fallback: draw once to
		// start it, wait for a frame, draw again on a clean canvas (design D4, risk 1).
		draw()
		await nextFrame()
		draw()
		const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
		if (!blob) throw new Error('The picture could not be written')
		return new Uint8Array(await blob.arrayBuffer())
	} finally {
		for (const url of urls) URL.revokeObjectURL(url)
	}
}
