export interface LyricLine {
	time_ms?: number;
	text: string;
}

export interface LyricsResult {
	source: string;
	synced: boolean;
	instrumental: boolean;
	lines: LyricLine[];
}

export async function webGetLyrics(
	title: string,
	artist: string,
	duration?: number,
	_album?: string,
	_videoId?: string
): Promise<LyricsResult | null> {
	const cleanTitle = title
		.replace(/\(Official.*?\)/gi, '')
		.replace(/\[Official.*?\]/gi, '')
		.replace(/\(Audio\)/gi, '')
		.replace(/\(Lyric.*?\)/gi, '')
		.replace(/\|.*$/g, '')
		.trim();

	const cleanArtist = artist.split(',')[0].split('•')[0].trim();

	try {
		const params = new URLSearchParams({
			track_name: cleanTitle,
			artist_name: cleanArtist
		});
		if (duration) params.set('duration', String(Math.round(duration)));

		const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
		if (res.ok) {
			const data = await res.json();
			const formatted = formatLrcResponse(data);
			if (formatted) return formatted;
		}

		// Fallback search on lrclib
		const sRes = await fetch(
			`https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${cleanArtist}`)}`
		);
		if (sRes.ok) {
			const list = await sRes.json();
			if (Array.isArray(list) && list.length > 0) {
				const formatted = formatLrcResponse(list[0]);
				if (formatted) return formatted;
			}
		}
	} catch (e) {
		console.warn('Lyrics fetch error:', e);
	}

	return null;
}

export function formatLrcResponse(data: any): LyricsResult | null {
	if (!data) return null;
	if (data.syncedLyrics) {
		const lines = data.syncedLyrics
			.split('\n')
			.map((line: string) => {
				const match = line.match(/\[(\d+):(\d+(?:\.\d+)?)\](.*)/);
				if (!match) return null;
				const min = parseInt(match[1], 10);
				const sec = parseFloat(match[2]);
				return {
					time_ms: Math.round((min * 60 + sec) * 1000),
					text: match[3].trim()
				};
			})
			.filter(Boolean) as LyricLine[];
		return {
			source: 'LRCLIB',
			synced: true,
			instrumental: Boolean(data.instrumental),
			lines
		};
	}
	if (data.plainLyrics) {
		const lines = data.plainLyrics
			.split('\n')
			.map((text: string) => ({ text: text.trim() }))
			.filter((l: LyricLine) => l.text.length > 0);
		return {
			source: 'LRCLIB',
			synced: false,
			instrumental: false,
			lines
		};
	}
	return null;
}
