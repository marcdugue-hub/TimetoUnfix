/**
 * The faces of the avatars (`assets/avatars/smyley/flat/`, Fluent Emoji Flat), indexed by file stem
 * (avatar-smileys, design D3). The model holds the name of a face and no image: the page owns the
 * images. Each file is read once as text, parsed the first time a face is drawn, and handed out as
 * a copy.
 */
const FILES = import.meta.glob('../../../assets/avatars/smyley/flat/*.svg', {
	query: '?raw',
	import: 'default',
	eager: true,
}) as Record<string, string>

const sources = new Map<string, string>()
for (const [path, source] of Object.entries(FILES)) {
	const stem = path
		.split('/')
		.pop()
		?.replace(/\.svg$/, '')
	if (stem) sources.set(stem, source)
}

const parsed = new Map<string, SVGSVGElement>()

/** Every face of the set, by file stem, in alphabetical order. */
export const FACE_KEYS: readonly string[] = [...sources.keys()].sort()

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

/** Stub (robot-avatars, task 3.1): the faces of the AI tab. */
export const AI_FACES: readonly string[] = []

/** Stub (robot-avatars, task 3.1): the faces of the People tab. */
export const PEOPLE_FACES: readonly string[] = []

/** Stub (robot-avatars, task 3.1): the tab that holds a face. */
export function faceGroup(_face: string): 'ai' | 'people' {
	throw new Error('not implemented')
}
