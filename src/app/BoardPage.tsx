import { useEffect, useRef, useState } from 'react'
import { BoardGateway } from './board/gateway'
import { DEMO_DOCUMENT } from './demo-document'
import { exposeE2E, isE2E } from './e2e-hook'

export function BoardPage() {
	const svgRef = useRef<SVGSVGElement>(null)
	const gateway = useRef<BoardGateway | null>(null)
	const [nonOverlap, setNonOverlap] = useState(true)

	useEffect(() => {
		const root = svgRef.current
		if (!root) return
		let detach: (() => void) | undefined
		let unsubscribe: (() => void) | undefined
		let cancelled = false
		BoardGateway.create(root).then((c) => {
			if (cancelled) return
			gateway.current = c
			unsubscribe = c.subscribe((s) => setNonOverlap(s.nonOverlap))
			detach = c.attach()
			c.seed(isE2E() ? { shapes: [] } : DEMO_DOCUMENT)
			exposeE2E(c)
		})
		return () => {
			cancelled = true
			detach?.()
			unsubscribe?.()
		}
	}, [])

	return (
		<div data-testid="board-page" style={{ position: 'fixed', inset: 0 }}>
			<svg
				ref={svgRef}
				data-testid="board"
				role="application"
				aria-label="unFIX board"
				style={{
					display: 'block',
					width: '100%',
					height: '100%',
					background: '#f2f2f2',
					touchAction: 'none',
				}}
			/>
			<button
				type="button"
				role="switch"
				aria-checked={nonOverlap}
				data-testid="non-overlap-switch"
				onClick={() => gateway.current?.setNonOverlap(!nonOverlap)}
				style={{ position: 'absolute', top: 12, left: 12, padding: '6px 10px', cursor: 'pointer' }}
			>
				Bases do not overlap: {nonOverlap ? 'on' : 'off'}
			</button>
		</div>
	)
}
