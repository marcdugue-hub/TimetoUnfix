/**
 * The faces of the avatars, indexed by file stem (avatar-smileys, design D3; robot-avatars, design
 * D4): the Fluent Emoji Flat set (`assets/avatars/smyley/flat/`) and the robot set
 * (`assets/avatars/robots/`). The model holds the name of a face and no image: the page owns the
 * images. Each file is read once as text, parsed the first time a face is drawn, and handed out as
 * a copy.
 */
const SMILEY_FILES = import.meta.glob('../../../assets/avatars/smyley/flat/*.svg', {
	query: '?raw',
	import: 'default',
	eager: true,
}) as Record<string, string>

const ROBOT_FILES = import.meta.glob('../../../assets/avatars/robots/*.svg', {
	query: '?raw',
	import: 'default',
	eager: true,
}) as Record<string, string>

function byStem(files: Record<string, string>): Map<string, string> {
	const found = new Map<string, string>()
	for (const [path, source] of Object.entries(files)) {
		const stem = path
			.split('/')
			.pop()
			?.replace(/\.svg$/, '')
		if (stem) found.set(stem, source)
	}
	return found
}

const smileys = byStem(SMILEY_FILES)
const robots = byStem(ROBOT_FILES)
const sources = new Map<string, string>([...smileys, ...robots])

const parsed = new Map<string, SVGSVGElement>()

/**
 * Every smiley of the Fluent set, by file stem, in alphabetical order. The single grid of the
 * avatar toolbar still reads it; the tabs of `robot-avatars` (task 6.4) replace it by
 * `PEOPLE_FACES` and `AI_FACES`.
 */
export const FACE_KEYS: readonly string[] = [...smileys.keys()].sort()

/** True when the set holds the face. */
export function hasFace(face: string): boolean {
	return sources.has(face)
}

/**
 * A copy of the face of a stem, with no size and no class so that the caller places it, or
 * `undefined` for a face the set does not hold.
 */
export function faceNode(face: string): SVGSVGElement | undefined {
	let found = parsed.get(face)
	if (!found) {
		const source = sources.get(face)
		if (source === undefined) return undefined
		const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
		if (!(root instanceof SVGSVGElement)) return undefined
		parsed.set(face, root)
		found = root
	}
	const copy = document.importNode(found, true)
	for (const name of ['class', 'width', 'height']) copy.removeAttribute(name)
	return copy
}

/** The faces of the AI tab: the twelve robots in order, then the Fluent robot. */
export const AI_FACES: readonly string[] = [...[...robots.keys()].sort(), 'robot']

/** The faces of the People tab: every smiley but the robot, alphabetically. */
export const PEOPLE_FACES: readonly string[] = [...smileys.keys()]
	.filter((stem) => stem !== 'robot')
	.sort()

/** The tab that holds a face: AI for a robot, People for any other face, known or not. */
export function faceGroup(face: string): 'ai' | 'people' {
	return AI_FACES.includes(face) ? 'ai' : 'people'
}
