import { useEffect, useRef, useState } from 'react'
import type { ShapeDef } from '../core-pkg/board'
import type { HostAdapter } from '../host'
import { detectLanguage, type Key, type Language, translate } from '../i18n'
import { AvatarToolbar } from './AvatarToolbar'
import { BaseToolbar } from './BaseToolbar'
import {
	type Alert,
	type AvatarSession,
	type BaseSession,
	BoardGateway,
	type CompositionSession,
	type EditSession,
} from './board/gateway'
import { CompositionPalette } from './CompositionPalette'
import { exposeE2E, isE2E, isStarterRequested } from './e2e-hook'
import { Palette } from './Palette'
import { starterDocument } from './starter'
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
	const [scaleMembers, setScaleMembers] = useState(true)
	const [shadows, setShadows] = useState(true)
	const [definitions, setDefinitions] = useState<readonly ShapeDef[]>([])
	const [tool, setTool] = useState<string | null>(null)
	const [alertCode, setAlertCode] = useState<Alert | null>(null)
	const [session, setSession] = useState<EditSession | null>(null)
	const [avatar, setAvatar] = useState<AvatarSession | null>(null)
	const [base, setBase] = useState<BaseSession | null>(null)
	const [composition, setComposition] = useState<CompositionSession | null>(null)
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
				setScaleMembers(s.scaleMembers)
				setShadows(s.shadows)
				setTool(s.tool)
				setAlertCode(s.alert)
				setSession(s.editing)
				setAvatar(s.avatar)
				setBase(s.base)
				setComposition(s.composition)
				setZoom(s.zoom)
			})
			detach = c.attach()
			// A window opened for a document starts on it; a window without a file starts on the
			// starting board (one Base, framed once), except the test hook alone, which stays empty.
			if (file) c.openInitial(file)
			else if (isE2E() && !isStarterRequested()) c.seed({ shapes: [] })
			else {
				const base = c.definitions.find((d) => d.key === 'base')
				if (base) {
					c.seed(starterDocument(base.defaultSize))
					c.startBoard(base.defaultSize)
				}
			}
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
				{base && (
					<BaseToolbar
						key={base.id}
						session={base}
						definitions={definitions}
						t={t}
						onKind={(kind) => gateway.current?.setBaseKind(kind)}
						onFill={(fill) => gateway.current?.setBaseFill(fill)}
					/>
				)}
				{composition && (
					<CompositionPalette
						session={composition}
						t={t}
						onCommand={(command) => gateway.current?.compose(command)}
						onGroup={() => gateway.current?.groupSelection()}
						onUngroup={() => gateway.current?.ungroupSelection()}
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
				scaleMembers={scaleMembers}
				onScaleMembers={(enabled) => gateway.current?.setScaleMembers(enabled)}
				shadows={shadows}
				onShadows={(enabled) => gateway.current?.setShadows(enabled)}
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
