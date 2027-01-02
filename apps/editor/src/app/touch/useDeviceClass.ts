import { useEffect, useState } from 'react'
import { type DeviceClass, deviceClass } from './device'

/** The facts of the window now: the primary pointer and the shorter side. */
function read(shell: boolean): DeviceClass {
	const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
	return deviceClass({ shell, coarse, shortSide: Math.min(window.innerWidth, window.innerHeight) })
}

/**
 * The class of the device (spec `touch-input`, design D1), computed at load and again on every
 * `resize` (an orientation change resizes the window). `shell` is true in the desktop shell.
 */
export function useDeviceClass(shell: boolean): DeviceClass {
	const [cls, setCls] = useState(() => read(shell))
	useEffect(() => {
		const update = () => setCls(read(shell))
		update()
		window.addEventListener('resize', update)
		return () => window.removeEventListener('resize', update)
	}, [shell])
	return cls
}
