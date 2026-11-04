// Finds the old product name in the files of the repository (spec `desktop-packaging`, "The old
// product name does not come back", change `app-name`, design D6).

export interface Match {
	/** The path of the file, relative to the root given. */
	file: string
	/** The 1-based number of the line. */
	line: number
}

/** The paths (relative to `root`) of the text files the guard reads. */
export function repositoryFiles(_root: string): string[] {
	throw new Error('not implemented')
}

/** Every line of `paths` (relative to `root`) that holds the old product name, in any capitalisation. */
export function findOldName(_root: string, _paths: readonly string[]): Match[] {
	throw new Error('not implemented')
}
