import { useEffect, useRef, useState } from 'react'

/** The preview is out of the Tab order and hidden from assistive technology: the title link beside
 * it names the board (design D5). */
const OUT_OF_THE_WAY = { tabIndex: -1, 'aria-hidden': true } as const

interface Props {
	/** The address of the board, which the preview opens as its title does. */
	href: string
	/** The revision of the stored preview, `null` for none (the placeholder). */
	rev: number | null
	/** Reads the stored preview of the revision `rev`: its picture, or `null`. */
	read: (rev: number) => Promise<Blob | null>
}

/**
 * The preview of the first page of a board in its row (change `board-thumbnails`, design D4, D5): a
 * picture of 64 by 40 pixels, or a neutral placeholder when the board has no current preview. It
 * opens the board, out of the Tab order and hidden from assistive technology, so that the row keeps
 * its accessible names. The picture is shown from a blob URL, revoked when the row goes away; the
 * browser's HTTP cache serves a revision already read.
 */
export function BoardPreview({ href, rev, read }: Props) {
	const [url, setUrl] = useState<string | null>(null)
	// The reader is made anew at each render of the page: the revision alone starts a read.
	const reader = useRef(read)
	reader.current = read
	useEffect(() => {
		setUrl(null)
		if (rev === null) return
		let shown: string | null = null
		let gone = false
		void reader.current(rev).then((blob) => {
			if (gone || blob === null) return
			shown = URL.createObjectURL(blob)
			setUrl(shown)
		})
		return () => {
			gone = true
			if (shown !== null) URL.revokeObjectURL(shown)
		}
	}, [rev])
	return (
		<a className="documents-preview" data-testid="board-preview" href={href} {...OUT_OF_THE_WAY}>
			{url === null ? (
				<span className="documents-preview-empty" data-testid="board-preview-empty" />
			) : (
				<img src={url} alt="" width={64} height={40} />
			)}
		</a>
	)
}
