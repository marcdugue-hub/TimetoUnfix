/**
 * The addresses of the images of an online board (change `online-images`, design D9): pure, from
 * the WebSocket address of the board.
 */
export interface MediaAddresses {
	/** Where the page uploads an image of the board. */
	upload: string
	/** Where the page reads the image `id`. */
	picture(id: string): string
}

export function mediaAddresses(board: string): MediaAddresses {
	const url = new URL(board)
	const scheme = url.protocol === 'wss:' ? 'https:' : 'http:'
	const origin = `${scheme}//${url.host}`
	return {
		upload: `${origin}${url.pathname}/media`,
		picture: (id) => `${origin}/media/${id}`,
	}
}
