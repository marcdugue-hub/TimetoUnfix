/** A file as the host moves it: a name and bytes. The host never knows the format. */
export interface HostFile {
	name: string
	bytes: Uint8Array
}

/**
 * What depends on the shell around the page: files, windows and the locale (foundations, design D10).
 * Pointer and keyboard input, the clock and text measurement are not here: they are the same in
 * every shell. The web implementation uses a file input and a download; the desktop shell will
 * use native dialogs behind the same interface.
 */
export interface HostAdapter {
	/** Asks the user for a file; `null` when they cancel. */
	openFile(): Promise<HostFile | null>
	saveFile(file: HostFile): Promise<void>
	/** The locale of the host, as a BCP 47 tag. */
	locale(): string
	/**
	 * Opens an address outside the page: a link of a text. The caller has checked the scheme (the
	 * core owns that rule); the host only opens what it is given, in its own way.
	 */
	openExternal(url: string): void
	/**
	 * Opens a document in a new window (document-file, "Opening a document in a new window"). The
	 * answer is `blocked` when the host refuses to open one, so that the page can offer a link that
	 * tries again from a click. In the web build the window is a new browser tab; the desktop shell
	 * gives a real window. It must open the window before it awaits anything.
	 */
	openInNewWindow(file: HostFile): Promise<'opened' | 'blocked'>
	/** The document this window was opened for, if any; `null` for a window that starts blank. */
	initialFile(): Promise<HostFile | null>
}
