import { useEffect, useRef, useState } from 'react'
import type { ShapeDef } from '../core-pkg/board'
import type { HostAdapter } from '../host'
import { detectLanguage, type Key, type Language, translate } from '../i18n'
import { AvatarToolbar } from './AvatarToolbar'
import { type Alert, type AvatarSession, BoardGateway, type EditSession } from './board/gateway'
import { DEMO_DOCUMENT } from './demo-document'
import { exposeE2E, isE2E } from './e2e-hook'
import { Palette } from './Palette'
import { Toolbar } from './Toolbar'
import { TextToolbar } from './text/TextToolbar'
import { ZoomControls } from './ZoomControls'

/** The board background (V1) and the width of the column on its left that the palette takes. */
const PAGE_BACKGROUND = '#f2f2f2'
const PALETTE_COLUMN = 128

/** `host` is what the shell around the page gives (`main.tsx`): the desktop shell, or a plain browser. */
export function BoardPage({ host }: { host: HostAdapter }) {
	const svgRef = useRef<SVGSVGElement>(null)
	const gateway = useRef<BoardGateway | null>(null)
	const [nonOverlap, setNonOverlap] = useState(true)
	const [memberNonOverlap, setMemberNonOverlap] = useState(true)
	const [definitions, setDefinitions] = useState<readonly ShapeDef[]>([])
	const [tool, setTool] = useState<string | null>(null)
	const [alertCode, setAlertCode] = useState<Alert | null>(null)
	const [session, setSession] = useState<EditSession | null>(null)
	const [avatar, setAvatar] = useState<AvatarSession | null>(null)
	// The zoom of the camera, published by the gateway: the controls keep no copy of the camera.
	const [zoom, setZoom] = useState(1)
	// The language is session state of the page: outside the document, the core and the history.
	const [language, setLanguage] = useState<Language>(() => detectLanguage(host.locale()))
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
		const created = BoardGateway.create(root, host)
		const initial = host.initialFile()
		Promise.all([created, initial]).then(([c, file]) => {
			if (cancelled) return
			gateway.current = c
			setDefinitions(c.definitions)
			unsubscribe = c.subscribe((s) => {
				setNonOverlap(s.nonOverlap)
				setMemberNonOverlap(s.memberNonOverlap)
				setTool(s.tool)
				setAlertCode(s.alert)
				setSession(s.editing)
				setAvatar(s.avatar)
				setZoom(s.zoom)
			})
			detach = c.attach()
			// A window opened for a document starts on it; any other starts on its own board.
			if (file) c.openInitial(file)
			else c.seed(isE2E() ? { shapes: [] } : DEMO_DOCUMENT)
			exposeE2E(c)
		})
		return () => {
			cancelled = true
			detach?.()
			unsubscribe?.()
		}
	}, [host])

	return (
		<div
			data-testid="board-page"
			style={{ position: 'fixed', inset: 0, background: PAGE_BACKGROUND }}
		>
			{/* The board has its own area, to the right of the palette column: the text editor and its
			    toolbar are placed in it, so that they follow the board and not the page. */}
			<div
				data-testid="board-area"
				style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: PALETTE_COLUMN }}
			>
				<svg
					ref={svgRef}
					data-testid="board"
					role="application"
					aria-label={t('board.label')}
					style={{
						display: 'block',
						width: '100%',
						height: '100%',
						background: PAGE_BACKGROUND,
						touchAction: 'none',
					}}
				/>
				{session && !session.plain && <TextToolbar session={session} t={t} />}
				{avatar && (
					<AvatarToolbar
						key={avatar.id}
						session={avatar}
						language={language}
						t={t}
						onFace={(face) => gateway.current?.setAvatarFace(face)}
						onRole={(lead) => gateway.current?.setAvatarLead(lead)}
						onName={() => gateway.current?.editSelection()}
						onDelete={() => gateway.current?.deleteSelection()}
					/>
				)}
				<ZoomControls zoom={zoom} t={t} onZoomTo={(level) => gateway.current?.zoomTo(level)} />
			</div>
			<Toolbar
				language={language}
				t={t}
				onOpen={() => void gateway.current?.open()}
				onSave={() => void gateway.current?.save()}
				alert={alertCode ? t(`error.${alertCode}`) : null}
				alertLink={
					alertCode === 'windowBlocked'
						? { label: t('error.windowBlockedLink'), onClick: () => gateway.current?.openBlocked() }
						: undefined
				}
				nonOverlap={nonOverlap}
				onNonOverlap={(enabled) => gateway.current?.setNonOverlap(enabled)}
				memberNonOverlap={memberNonOverlap}
				onMemberNonOverlap={(enabled) => gateway.current?.setMemberNonOverlap(enabled)}
				onLanguage={setLanguage}
			/>
			<Palette
				t={t}
				definitions={definitions}
				tool={tool}
				onTool={(kind) => gateway.current?.setTool(kind)}
			/>
		</div>
	)
}
