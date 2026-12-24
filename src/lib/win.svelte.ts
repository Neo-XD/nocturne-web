// Browser fullscreen state wrapper replacing Tauri's window API.
export const win = $state({ maximized: false, fullscreen: false });

let started = false;
let exitHandler: (() => void) | null = null;

export function onFullscreenExit(cb: () => void): void {
	exitHandler = cb;
}

export async function setWindowFullscreen(on: boolean): Promise<void> {
	if (typeof document === 'undefined') return;
	const isFs = Boolean(document.fullscreenElement);
	if (on === isFs) {
		win.fullscreen = isFs;
		return;
	}
	try {
		if (on) {
			await document.documentElement.requestFullscreen();
		} else {
			await document.exitFullscreen();
		}
		win.fullscreen = Boolean(document.fullscreenElement);
	} catch (e) {
		console.warn('Fullscreen toggle failed:', e);
		win.fullscreen = Boolean(document.fullscreenElement);
	}
}

export function initWin(): () => void {
	if (started || typeof document === 'undefined') return () => {};
	started = true;
	const sync = () => {
		const isFs = Boolean(document.fullscreenElement);
		const left = win.fullscreen && !isFs;
		win.fullscreen = isFs;
		if (left) exitHandler?.();
	};
	sync();
	document.addEventListener('fullscreenchange', sync);
	return () => {
		document.removeEventListener('fullscreenchange', sync);
		started = false;
	};
}
