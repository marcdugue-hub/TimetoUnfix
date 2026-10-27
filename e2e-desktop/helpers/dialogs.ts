import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ElectronApplication } from '@playwright/test'

/** What the shell asked a native message box for, as the test can read it (change `window-lifecycle`). */
export interface MessageCall {
	/** The message box was attached to a window (the one that asked), not floating. */
	attached: boolean
	type?: string
	message?: string
	detail?: string
	buttons?: string[]
	defaultId?: number
	cancelId?: number
	noLink?: boolean
}

/** What the shell asked a native dialog for, as the test can read it. */
export interface DialogCall {
	/** The dialog was attached to a window (the one that asked), not floating. */
	attached: boolean
	title?: string
	defaultPath?: string
	filters?: { name: string; extensions: string[] }[]
	properties?: string[]
}

export interface Dialogs {
	/** A temporary folder for the files of this test, removed with `dispose`. */
	dir: string
	/** The next Open dialog answers these paths (`null` cancels), one answer per call. */
	answerOpen(...paths: (string | null)[]): Promise<void>
	/** The next Save dialog answers these paths (`null` cancels), one answer per call. */
	answerSave(...paths: (string | null)[]): Promise<void>
	/** The next message boxes answer these button indexes, one answer per call (0 by default). */
	answerMessageBox(...answers: number[]): Promise<void>
	/** Every Open dialog the shell showed, in order. */
	openCalls(): Promise<DialogCall[]>
	/** Every Save dialog the shell showed, in order. */
	saveCalls(): Promise<DialogCall[]>
	/** Every message box the shell showed, in order. */
	messageCalls(): Promise<MessageCall[]>
	/** How many of each were shown. */
	counts(): Promise<{ open: number; save: number }>
	dispose(): Promise<void>
}

interface State {
	open: DialogCall[]
	save: DialogCall[]
	message: MessageCall[]
	openAnswers: (string | null)[]
	saveAnswers: (string | null)[]
	messageAnswers: number[]
}

declare global {
	// The state lives in the main process of the app under test.
	var __ttufxDialogs: State | undefined
}

/**
 * Replaces the two native dialogs of the app under test by answers the test queues, through
 * `electronApp.evaluate` (assigning `showOpenDialog` and `showSaveDialog` on the `dialog` module,
 * as decision 0017 measured). A dialog with no answer queued is canceled, and is still counted.
 */
export async function stubDialogs(app: ElectronApplication): Promise<Dialogs> {
	const dir = await mkdtemp(join(tmpdir(), 'ttufx-desktop-'))
	await app.evaluate(({ dialog }) => {
		const state: State = {
			open: [],
			save: [],
			message: [],
			openAnswers: [],
			saveAnswers: [],
			messageAnswers: [],
		}
		globalThis.__ttufxDialogs = state
		const describe = (args: unknown[]): DialogCall => {
			const options = (args.length > 1 ? args[1] : args[0]) as Record<string, unknown> | undefined
			return {
				attached: args.length > 1 && args[0] != null,
				title: options?.title as string | undefined,
				defaultPath: options?.defaultPath as string | undefined,
				filters: options?.filters as DialogCall['filters'],
				properties: options?.properties as string[] | undefined,
			}
		}
		const d = dialog as unknown as Record<string, unknown>
		d.showOpenDialog = async (...args: unknown[]) => {
			state.open.push(describe(args))
			const answer = state.openAnswers.shift() ?? null
			return { canceled: answer === null, filePaths: answer === null ? [] : [answer] }
		}
		d.showSaveDialog = async (...args: unknown[]) => {
			state.save.push(describe(args))
			const answer = state.saveAnswers.shift() ?? null
			return { canceled: answer === null, filePath: answer ?? undefined }
		}
		d.showMessageBox = async (...args: unknown[]) => {
			const options = (args.length > 1 ? args[1] : args[0]) as Record<string, unknown> | undefined
			state.message.push({
				attached: args.length > 1 && args[0] != null,
				type: options?.type as string | undefined,
				message: options?.message as string | undefined,
				detail: options?.detail as string | undefined,
				buttons: options?.buttons as string[] | undefined,
				defaultId: options?.defaultId as number | undefined,
				cancelId: options?.cancelId as number | undefined,
				noLink: options?.noLink as boolean | undefined,
			})
			const answer = state.messageAnswers.shift() ?? 0
			return { response: answer, checkboxChecked: false }
		}
	})
	return {
		dir,
		answerOpen: (...paths) =>
			app.evaluate((_electron, p) => {
				globalThis.__ttufxDialogs?.openAnswers.push(...p)
			}, paths),
		answerSave: (...paths) =>
			app.evaluate((_electron, p) => {
				globalThis.__ttufxDialogs?.saveAnswers.push(...p)
			}, paths),
		openCalls: () => app.evaluate(() => globalThis.__ttufxDialogs?.open ?? []),
		saveCalls: () => app.evaluate(() => globalThis.__ttufxDialogs?.save ?? []),
		answerMessageBox: (...answers) =>
			app.evaluate((_electron, a) => {
				globalThis.__ttufxDialogs?.messageAnswers.push(...a)
			}, answers),
		messageCalls: () => app.evaluate(() => globalThis.__ttufxDialogs?.message ?? []),
		counts: () =>
			app.evaluate(() => ({
				open: globalThis.__ttufxDialogs?.open.length ?? 0,
				save: globalThis.__ttufxDialogs?.save.length ?? 0,
			})),
		dispose: () => rm(dir, { recursive: true, force: true }),
	}
}
