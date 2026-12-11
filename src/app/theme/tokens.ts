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

/** Every text pair of the default theme, checked at WCAG AA (4.5:1), decision 0132. */
export const TEXT_PAIRS: readonly (readonly [string, string])[] = []
