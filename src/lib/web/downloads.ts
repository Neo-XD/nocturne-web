import type { SongItem } from '../api';
import { getApiBaseUrl } from '../ytmusic';

function sanitizeFilename(raw: string): string {
	return raw.replace(/[^a-zA-Z0-9_\-\. ]/g, '_');
}

export function triggerTrackDownload(videoId: string, title = 'track', artist = 'Unknown Artist'): void {
	if (typeof window === 'undefined') return;
	const cleanName = sanitizeFilename(`${title} - ${artist}`);
	const apiBase = getApiBaseUrl();
	const a = document.createElement('a');
	a.href = `${apiBase}/api/stream?id=${encodeURIComponent(videoId)}&download=1&title=${encodeURIComponent(cleanName)}`;
	a.download = `${cleanName}.m4a`;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
}

export function triggerPlaylistDownload(items: SongItem[]): void {
	if (typeof window === 'undefined' || !items.length) return;
	// Stagger requests to avoid browser popup/download throttling.
	items.forEach((song, i) => {
		setTimeout(() => {
			triggerTrackDownload(song.video_id, song.title, song.artists);
		}, i * 1500);
	});
}
