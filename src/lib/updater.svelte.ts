// Web builds deploy directly on Cloudflare Workers; auto-updater is a no-op stub.
export const updateState = $state({
	available: null as { version: string } | null,
	canInstall: false,
	checking: false,
	installing: false
});

export function checkForUpdatesQuiet(): void {}
export async function checkForUpdates(): Promise<void> {}
export async function checkForUpdatesInteractive(): Promise<{ message: string; error: boolean }> {
	return { message: 'Web builds update automatically.', error: false };
}
export async function installUpdate(): Promise<void> {}
export function openDownloadPage(): void {}
