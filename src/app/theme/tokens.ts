// The public design tokens of the screens outside the board (decision 0132).
// Renaming or removing one breaks a server theme (#307); adding one does not.

const COLORS = [
	'background',
	'background-alt',
	'surface',
	'border',
	'border-strong',
	'divider',
	'text',
	'text-muted',
	'text-disabled',
	'link',
	'accent',
	'accent-text',
	'accent-soft',
	'hover',
	'success',
	'danger',
	'danger-text',
	'danger-soft',
	'danger-soft-text',
	'danger-soft-border',
	'notice',
	'notice-text',
	'notice-border',
	'backdrop',
].map((name) => `--ttufx-color-${name}`)

const TYPOGRAPHY = [
	'--ttufx-font-heading',
	'--ttufx-font-body',
	'--ttufx-font-mono',
	'--ttufx-font-weight-strong',
	'--ttufx-font-weight-heading',
	'--ttufx-line-height-body',
	'--ttufx-line-height-reading',
	...[
		'small',
		'body',
		'reading',
		'title',
		'section',
		'dialog-heading',
		'screen-heading',
		'page-heading',
	].map((name) => `--ttufx-font-size-${name}`),
]

const SPACING = Array.from({ length: 12 }, (_, index) => `--ttufx-space-${index + 1}`)

const RADII = ['control', 'card', 'pill', 'round'].map((name) => `--ttufx-radius-${name}`)

const SHADOWS = ['card', 'dialog', 'menu'].map((name) => `--ttufx-shadow-${name}`)

const MOTION = ['--ttufx-motion-duration', '--ttufx-motion-easing']

const BUTTONS = [
	'background',
	'text',
	'border',
	'radius',
	'padding',
	'primary-background',
	'primary-text',
	'primary-border',
].map((name) => `--ttufx-button-${name}`)

const FIELDS = ['background', 'text', 'border', 'radius', 'padding'].map(
	(name) => `--ttufx-field-${name}`,
)

const FOCUS_RING = ['--ttufx-focus-ring-color', '--ttufx-focus-ring-width']

/** Every public token name, the contract a server theme overrides. */
export const THEME_TOKENS: readonly string[] = [
	...COLORS,
	...TYPOGRAPHY,
	...SPACING,
	...RADII,
	...SHADOWS,
	...MOTION,
	...BUTTONS,
	...FIELDS,
	...FOCUS_RING,
]

/** A text colour and the background it is shown on, both token names. */
export type ColorPair = readonly [foreground: string, background: string]

/** Every text pair of the default theme, checked at WCAG AA (4.5:1), decision 0132. */
export const TEXT_PAIRS: readonly ColorPair[] = [
	['--ttufx-color-text', '--ttufx-color-surface'],
	['--ttufx-color-text', '--ttufx-color-background'],
	['--ttufx-color-text', '--ttufx-color-background-alt'],
	['--ttufx-color-text', '--ttufx-color-notice'],
	['--ttufx-color-text', '--ttufx-color-hover'],
	['--ttufx-color-text', '--ttufx-color-accent-soft'],
	['--ttufx-color-text-muted', '--ttufx-color-surface'],
	['--ttufx-color-text-muted', '--ttufx-color-background-alt'],
	['--ttufx-color-text-disabled', '--ttufx-color-surface'],
	['--ttufx-color-link', '--ttufx-color-surface'],
	['--ttufx-color-link', '--ttufx-color-accent-soft'],
	['--ttufx-color-accent-text', '--ttufx-color-accent'],
	['--ttufx-color-success', '--ttufx-color-surface'],
	['--ttufx-color-danger-text', '--ttufx-color-danger'],
	['--ttufx-color-danger-soft-text', '--ttufx-color-danger-soft'],
	['--ttufx-color-notice-text', '--ttufx-color-notice'],
	['--ttufx-button-text', '--ttufx-button-background'],
	['--ttufx-button-primary-text', '--ttufx-button-primary-background'],
	['--ttufx-field-text', '--ttufx-field-background'],
]

/** Every control boundary of the default theme and its background, checked at 3:1 (WCAG 1.4.11). */
export const BOUNDARY_PAIRS: readonly ColorPair[] = [
	['--ttufx-field-border', '--ttufx-field-background'],
	['--ttufx-field-border', '--ttufx-color-surface'],
	['--ttufx-button-border', '--ttufx-button-background'],
	['--ttufx-button-border', '--ttufx-color-surface'],
	['--ttufx-button-primary-border', '--ttufx-color-surface'],
	['--ttufx-focus-ring-color', '--ttufx-color-surface'],
	['--ttufx-focus-ring-color', '--ttufx-color-background-alt'],
]
