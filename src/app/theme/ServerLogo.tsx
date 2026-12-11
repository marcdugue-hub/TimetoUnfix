import { type ReactNode, useEffect, useState } from 'react'
import type { ServerLogo as Logo } from '../collab/theme'

/**
 * The logo of the server's theme (change `server-theme`, design D8): the image with its alt text,
 * inside a link opening in a new tab when the theme gives one, so that the link is named by the
 * alt text. The logo comes as a promise from the wiring; nothing shows while it is read, without
 * one, or once the image fails to load, unless the screen supplies a fallback.
 */
export function ServerLogo({
	logo,
	fallback = null,
}: {
	logo?: Promise<Logo | null>
	fallback?: ReactNode
}) {
	const [read, setRead] = useState<Logo | null>(null)
	const [failed, setFailed] = useState(false)

	useEffect(() => {
		let cancelled = false
		void logo?.then((answer) => {
			if (!cancelled) setRead(answer)
		})
		return () => {
			cancelled = true
		}
	}, [logo])

	if (read === null || failed) return fallback
	const image = (
		<img className="server-logo" src={read.src} alt={read.alt} onError={() => setFailed(true)} />
	)
	if (read.link === null) return image
	return (
		<a className="server-logo-link" href={read.link} target="_blank" rel="noopener noreferrer">
			{image}
		</a>
	)
}
