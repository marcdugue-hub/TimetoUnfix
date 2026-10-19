import { useEffect, useRef, useState } from 'react'
import { detectLanguage, type Key, type Language, translate } from '../i18n'
import { BoardGateway } from './board/gateway'
import { DEMO_DOCUMENT } from './demo-document'
import { exposeE2E, isE2E } from './e2e-hook'
import { Toolbar } from './Toolbar'

export function BoardPage() {
	const svgRef = useRef<SVGSVGElement>(null)
	const gateway = useRef<BoardGateway | null>(null)
	const [nonOverlap, setNonOverlap] = useState(true)
	const [kinds, setKinds] = useState<{ key: string; nameKey: string }[]>([])
	const [tool, setTool] = useState<string | null>(null)
	// The language is session state of the page: outside the document, the core and the history.
	const [language, setLanguage] = useState<Language>(() => detectLanguage(navigator.language))
	const t = (key: Key) => translate(language, key)

	useEffect(() => {
		document.documentElement.lang = language
	}, [language])

	useEffect(() => {
		const root = svgRef.current
		if (!root) return
		let detach: (() => void) | undefined
		let unsubscribe: (() => void) | undefined
		let cancelled = false
		BoardGateway.create(root).then((c) => {
			if (cancelled) return
			gateway.current = c
			setKinds(c.definitions.map((d) => ({ key: d.key, nameKey: d.nameKey })))
			unsubscribe = c.subscribe((s) => {
				setNonOverlap(s.nonOverlap)
				setTool(s.tool)
			})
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
				aria-label={t('board.label')}
				style={{
					display: 'block',
					width: '100%',
					height: '100%',
					background: '#f2f2f2',
					touchAction: 'none',
				}}
			/>
			<Toolbar
				language={language}
				t={t}
				kinds={kinds}
				tool={tool}
				onTool={(kind) => gateway.current?.setTool(kind)}
				nonOverlap={nonOverlap}
				onNonOverlap={(enabled) => gateway.current?.setNonOverlap(enabled)}
				onLanguage={setLanguage}
			/>
		</div>
	)
}
