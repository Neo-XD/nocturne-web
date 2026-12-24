import type { UnlistenFn } from '../api';

// In-memory web event bus replacing Tauri's IPC event system.
const listeners = new Map<string, Set<(e: { payload: unknown }) => void>>();

export function registerWebListener<T>(
	event: string,
	handler: (e: { payload: T }) => void
): Promise<UnlistenFn> {
	if (!listeners.has(event)) {
		listeners.set(event, new Set());
	}
	const set = listeners.get(event)!;
	set.add(handler as (e: { payload: unknown }) => void);
	return Promise.resolve(() => {
		set.delete(handler as (e: { payload: unknown }) => void);
	});
}

export function emitWebEvent(event: string, payload: unknown): void {
	const set = listeners.get(event);
	if (!set) return;
	for (const fn of set) {
		try {
			fn({ payload });
		} catch (e) {
			console.error(`Error in web event handler for ${event}:`, e);
		}
	}
}
