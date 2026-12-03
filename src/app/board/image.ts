import type { Key } from '../../i18n'

/**
 * The pure parts of the page that import images (spec `image-import`, design D5 and D12): the
 * reasons an image is refused and the line that names the file, the media type of a stored asset
 * and the cache of blob URLs. The gateway orchestrates them; they know neither the core nor the
 * host.
 */

/** Why a file is not imported, as the page names it. */
export type ImageReason =
	| 'tooLarge'
	| 'unsupported'
	| 'unsafe'
	// Refused by the server of an online board (change `online-images`, design D9).
	| 'quota'
	| 'disk'
	| 'forbidden'
	| 'unreachable'

/** A refused file: its name, which is content and is never translated, and the reason. */
export interface ImageRefusal {
	name: string
	reason: ImageReason
}

/** The key of the message of a reason. */
export function refusalKey(reason: ImageReason): Key {
	switch (reason) {
		case 'tooLarge':
			return 'error.imageTooLarge'
		case 'unsupported':
			return 'error.imageUnsupported'
		case 'unsafe':
			return 'error.imageUnsafe'
		case 'quota':
			return 'error.imageQuota'
		case 'disk':
			return 'error.imageDisk'
		case 'forbidden':
			return 'error.imageForbidden'
		case 'unreachable':
			return 'error.imageUnreachable'
	}
}

/** One line of the alert of a refused import: the name of the file, then the message. */
export function refusalLine(name: string, message: string): string {
	return `${name}: ${message}`
}

export type ImageMime = 'image/png' | 'image/jpeg' | 'image/svg+xml'

/**
 * The media type of a stored asset, from its first bytes. The core stored it already stripped or
 * sanitized, so it is one of three; the page needs it to make a blob that the browser decodes.
 */
export function sniffMime(bytes: Uint8Array): ImageMime {
	if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png'
	if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg'
	return 'image/svg+xml'
}

/**
 * The blob URL of each asset, made once from its bytes and revoked when the document is replaced
 * (spec `image-import`, design D5). The three ways to the outside are injected, so the cache
 * needs no browser to be tested.
 */
export class ImageUrls {
	private readonly urls = new Map<string, string>()

	constructor(
		private readonly load: (id: string) => { bytes: Uint8Array; mime: string } | undefined,
		private readonly make: (bytes: Uint8Array, mime: string) => string,
		private readonly revoke: (url: string) => void,
	) {}

	/** The URL of an asset, or nothing when the session holds no bytes for it. */
	url(id: string): string | undefined {
		const known = this.urls.get(id)
		if (known) return known
		const asset = this.load(id)
		if (!asset) return undefined
		const url = this.make(asset.bytes, asset.mime)
		this.urls.set(id, url)
		return url
	}

	/** Revokes every URL: the document was replaced. */
	clear(): void {
		for (const url of this.urls.values()) this.revoke(url)
		this.urls.clear()
	}
}
