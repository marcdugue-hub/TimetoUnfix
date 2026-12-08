/** The class of the device the page runs on (spec `touch-input`, change `mobile-touch`, design D1). */
export type DeviceClass = 'phone' | 'tablet' | 'desktop'

export interface DeviceFacts {
	/** True in the desktop shell: always a desktop. */
	shell: boolean
	/** `matchMedia('(pointer: coarse)').matches`: the primary pointer is a finger. */
	coarse: boolean
	/** The shorter side of the window, in CSS pixels. */
	shortSide: number
}

export function deviceClass(_facts: DeviceFacts): DeviceClass {
	return 'desktop'
}
