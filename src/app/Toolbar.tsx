import type { CSSProperties } from 'react'
import type { Key } from '../i18n'
import { BehaviorMenu } from './BehaviorMenu'
import { IconButton, UiIcon } from './IconButton'
import { AGENT_SKILL_BUTTON, FILE_COMMANDS, PRESENTATION_BUTTON, SHARE_COMMAND } from './topBar'

/** The commands that give the document as a file (change `online-import-export`, design D5). */
const SAVE_COMMANDS: ReadonlySet<string> = new Set(['save-button', 'save-as-button'])

export interface ToolbarProps {
	t: (key: Key) => string
	onNew: () => void
	onOpen: () => void
	onSave: () => void
	onSaveAs: () => void
	/** Opens the Properties dialog of the document (spec `document-properties`). */
	onProperties: () => void
	/** Opens the Export dialog (spec `export`). */
	onExport: () => void
	/** The document holds a shape: the Export command is disabled without one. */
	canExport: boolean
	/**
	 * Save and Save As are offered: false for a guest or a reader of an online board (change
	 * `online-import-export`, design D5).
	 */
	canSave: boolean
	/** The Export button, which the page focuses again when the dialog closes. */
	exportButtonRef?: React.Ref<HTMLButtonElement>
	/** The Properties button, which the page focuses again when the dialog closes. */
	propertiesButtonRef?: React.Ref<HTMLButtonElement>
	/**
	 * Opens the Share dialog (change `guest-links`), or nothing: the button is then not shown (a
	 * local document, a guest or a reader).
	 */
	onShare?: () => void
	/**
	 * The document settings are offered: Properties, the settings panel and the presentation panel.
	 * False for a guest or a reader of an online board (change `guest-links`, design D7).
	 */
	documentSettings?: boolean
	/** The Share button, which the page focuses again when the dialog closes. */
	shareButtonRef?: React.Ref<HTMLButtonElement>
	/**
	 * Opens the Templates menu (change `insert-page-template`, design D6), or nothing: the button is
	 * then not shown (a local document, a guest, a reader, an owner without a session, the template
	 * editor).
	 */
	onTemplates?: () => void
	/** The Templates button, which the menu focuses again when it closes. */
	templatesButtonRef?: React.Ref<HTMLButtonElement>
	/** The message of a refused file or of a blocked window, if one is to be shown. */
	alert: string | null
	/** A link inside the alert (the blocked window), if it has one. */
	alertLink?: { label: string; onClick: () => void }
	nonOverlap: boolean
	onNonOverlap: (enabled: boolean) => void
	memberNonOverlap: boolean
	onMemberNonOverlap: (enabled: boolean) => void
	scaleMembers: boolean
	onScaleMembers: (enabled: boolean) => void
	shadows: boolean
	onShadows: (enabled: boolean) => void
	grid: boolean
	onGrid: (enabled: boolean) => void
	snap: boolean
	onSnap: (enabled: boolean) => void
	guides: boolean
	onGuides: (enabled: boolean) => void
	/** Opens the Help dialog (change `help-dialog`). */
	onHelp: () => void
	/** The Help button, which the page focuses again when the dialog closes. */
	helpButtonRef?: React.Ref<HTMLButtonElement>
	/** The Presentation panel is open (change `presentation-sequence`, design D9). */
	presentationOpen: boolean
	/**
	 * The current page offers the Presentation family (change `page-tool-sets`, design D4): the
	 * Presentation button is shown only then.
	 */
	presentation: boolean
	/** Opens the Presentation panel when it is closed, closes it when it is open. */
	onPresentation: () => void
	/** The id of the Presentation panel, which the button controls. */
	presentationPanelId: string
	/** The Presentation button, which the page focuses again when the panel closes. */
	presentationButtonRef?: React.Ref<HTMLButtonElement>
	/**
	 * Opens the Agent skill dialog (change `agent-skill`), or nothing where the host cannot install
	 * the skill (the web build): the button is then disabled and says why.
	 */
	onAgentSkill?: () => void
	/** The Agent skill button, which the page focuses again when the dialog closes. */
	agentSkillButtonRef?: React.Ref<HTMLButtonElement>
	/** The agent badge (change `agent-mcp`), after the Display group, while an agent is connected. */
	agentBadge?: React.ReactNode
	/** The follow status of an online board (change `facilitation`), left of the Display group. */
	status?: React.ReactNode
	/** The list of the participants of an online board, which ends the row at the right edge. */
	participants?: React.ReactNode
	/**
	 * The Lead the workshop toggle of an owner of an online board (change `online-top-bar`, design
	 * D2), in the Display group after Share.
	 */
	lead?: React.ReactNode
	/** The commands of the File group left out (the template editor's, change
	 * `personal-page-templates`, design D10). */
	hiddenCommands?: ReadonlySet<string>
	/** The container of the two groups, measured by the page to place the palette under it. */
	ref?: React.Ref<HTMLDivElement>
}

/** The look of one group of the bar: icon buttons in a white, rounded, thin-bordered row. */
const BAR: CSSProperties = {
	display: 'flex',
	alignItems: 'center',
	gap: 4,
	padding: 6,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
}

const ALERT: CSSProperties = {
	// One line for each file a refused import names.
	whiteSpace: 'pre-line',
	padding: '8px 12px',
	background: '#fdecea',
	color: '#611a15',
	border: '1px solid #f5c6c2',
	borderRadius: 6,
}

const LINK: CSSProperties = {
	background: 'none',
	border: 'none',
	padding: 0,
	font: 'inherit',
	color: '#0b57d0',
	textDecoration: 'underline',
	cursor: 'pointer',
}

/**
 * The two groups of the top bar, each built from one ordered list of commands (change
 * `top-bar-split`, spec `icon-toolbar`, design D1 and D3): the File group at the top left, the
 * Display group at the top right. It shows no word; every button has an accessible name and a
 * tooltip. The shapes are in the palette. The container wraps the Display group under the File
 * group when one row cannot hold them, and the page measures it to place the palette below it.
 */
export function Toolbar({
	t,
	onNew,
	onOpen,
	onSave,
	onSaveAs,
	onProperties,
	onExport,
	canExport,
	canSave,
	exportButtonRef,
	propertiesButtonRef,
	onShare,
	shareButtonRef,
	onTemplates,
	templatesButtonRef,
	documentSettings = true,
	alert,
	alertLink,
	nonOverlap,
	onNonOverlap,
	memberNonOverlap,
	onMemberNonOverlap,
	scaleMembers,
	onScaleMembers,
	shadows,
	onShadows,
	grid,
	onGrid,
	snap,
	onSnap,
	guides,
	onGuides,
	onHelp,
	helpButtonRef,
	presentationOpen,
	presentation,
	onPresentation,
	presentationPanelId,
	presentationButtonRef,
	onAgentSkill,
	agentSkillButtonRef,
	agentBadge,
	lead,
	status,
	participants,
	hiddenCommands,
	ref,
}: ToolbarProps) {
	// What a command of the File group does, by its test id: a later command adds its entry here.
	const fileActions: Record<string, () => void> = {
		'new-button': onNew,
		'open-button': onOpen,
		'save-button': onSave,
		'save-as-button': onSaveAs,
		'properties-button': onProperties,
		'export-button': onExport,
		'templates-button': onTemplates ?? (() => {}),
		'help-button': onHelp,
	}
	// The state and the setter of every switch of the settings panel, by its test id.
	const switches: Record<string, { on: boolean; set: (enabled: boolean) => void }> = {
		'non-overlap-switch': { on: nonOverlap, set: onNonOverlap },
		'member-resize-switch': { on: memberNonOverlap, set: onMemberNonOverlap },
		'scale-members-switch': { on: scaleMembers, set: onScaleMembers },
		'shadows-switch': { on: shadows, set: onShadows },
		'grid-toggle': { on: grid, set: onGrid },
		'snap-toggle': { on: snap, set: onSnap },
		'guides-toggle': { on: guides, set: onGuides },
	}

	return (
		<div ref={ref} className="top-bar" data-testid="toolbar">
			<div className="top-bar-left">
				<div
					role="toolbar"
					aria-label={t('toolbar.fileGroup')}
					data-testid="file-group"
					style={BAR}
				>
					{FILE_COMMANDS.filter(
						(command) =>
							(documentSettings || command.id !== 'properties-button') &&
							(onTemplates !== undefined || command.id !== 'templates-button') &&
							!hiddenCommands?.has(command.id),
					).map((command) => (
						<IconButton
							key={command.id}
							ref={
								command.id === 'properties-button'
									? propertiesButtonRef
									: command.id === 'export-button'
										? exportButtonRef
										: command.id === 'templates-button'
											? templatesButtonRef
											: command.id === 'help-button'
												? helpButtonRef
												: undefined
							}
							label={t(command.label)}
							// An empty document has nothing to export: the button stays in its place and in
							// the keyboard path (aria-disabled), and its tooltip says why (spec `export`).
							hint={
								command.id === 'export-button' && !canExport ? t('toolbar.exportEmpty') : undefined
							}
							aria-disabled={
								(command.id === 'export-button' && !canExport) ||
								(SAVE_COMMANDS.has(command.id) && !canSave)
									? true
									: undefined
							}
							testId={command.id}
							onClick={
								(command.id === 'export-button' && !canExport) ||
								(SAVE_COMMANDS.has(command.id) && !canSave)
									? undefined
									: fileActions[command.id]
							}
						>
							<UiIcon name={command.icon} />
						</IconButton>
					))}
				</div>
				{alert && (
					<div role="alert" data-testid="file-alert" style={ALERT}>
						{alert}
						{alertLink && (
							<>
								{' '}
								<button
									type="button"
									data-testid="file-alert-link"
									style={LINK}
									onClick={alertLink.onClick}
								>
									{alertLink.label}
								</button>
							</>
						)}
					</div>
				)}
			</div>
			{/* The right cluster (change `online-top-bar`, design D1): the follow status, the Display
			group, the agent badge and the participants, ending the row at the right edge. */}
			<div className="top-bar-right">
				{status}
				<div
					role="toolbar"
					aria-label={t('toolbar.displayGroup')}
					data-testid="display-group"
					style={BAR}
				>
					{/* Without an install function (the web build) the button keeps its place and its keyboard
					path, and its tooltip says why it does nothing (spec `agent-skill`). */}
					<IconButton
						ref={agentSkillButtonRef}
						label={t(AGENT_SKILL_BUTTON.label)}
						hint={onAgentSkill ? undefined : t('toolbar.agentSkillNeedsDesktop')}
						aria-disabled={onAgentSkill ? undefined : true}
						aria-haspopup={onAgentSkill ? 'dialog' : undefined}
						testId={AGENT_SKILL_BUTTON.id}
						onClick={onAgentSkill}
					>
						<UiIcon name={AGENT_SKILL_BUTTON.icon} />
					</IconButton>
					{/* A toggle that is never shown as pressed: `aria-expanded` tells the state. */}
					{documentSettings && presentation && (
						<IconButton
							ref={presentationButtonRef}
							label={t(PRESENTATION_BUTTON.label)}
							testId={PRESENTATION_BUTTON.id}
							aria-expanded={presentationOpen}
							aria-controls={presentationPanelId}
							onClick={onPresentation}
						>
							<UiIcon name={PRESENTATION_BUTTON.icon} />
						</IconButton>
					)}
					{/* Share and Lead the workshop, for a signed-in owner online only (change
					`online-top-bar`, design D2 and D3). */}
					{onShare && (
						<IconButton
							ref={shareButtonRef}
							label={t(SHARE_COMMAND.label)}
							aria-haspopup="dialog"
							testId={SHARE_COMMAND.id}
							onClick={onShare}
						>
							<UiIcon name={SHARE_COMMAND.icon} />
						</IconButton>
					)}
					{lead}
					{documentSettings && <BehaviorMenu t={t} switches={switches} />}
				</div>
				{agentBadge}
				{participants}
			</div>
		</div>
	)
}
