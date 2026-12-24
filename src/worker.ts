import {
	YTM_CLIENT_NAME,
	YTM_CLIENT_VERSION,
	YTM_ORIGIN,
	YTM_REFERER,
	YTM_USER_AGENT
} from './lib/ytmClient';

const ALLOWED_ORIGINS = new Set(['https://nocturne-web.amritanshu-praveen.workers.dev']);

const INVIDIOUS_INSTANCES = [
	'https://invidious.f5.si',
	'https://inv.nadeko.net',
	'https://invidious.nerdvpn.de'
];

function isAllowedOrigin(origin: string | null, requestUrl: URL): boolean {
	if (!origin) return true;
	if (origin === requestUrl.origin || ALLOWED_ORIGINS.has(origin)) return true;
	try {
		const parsed = new URL(origin);
		return (
			(parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
			(parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
		);
	} catch {
		return false;
	}
}

function buildCorsHeaders(request: Request, requestUrl: URL, base?: HeadersInit): Headers {
	const headers = new Headers(base);
	const origin = request.headers.get('Origin');
	if (origin && isAllowedOrigin(origin, requestUrl)) {
		headers.set('Access-Control-Allow-Origin', origin);
		headers.set('Vary', 'Origin');
	}
	headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-ytm-cookie, Range');
	headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
	return headers;
}

function cobaltFallback(videoId: string): Response {
	return Response.redirect(
		`https://cobalt.tools/#https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
		302
	);
}

function pickBestAudioFormat(formats: unknown[]): string | null {
	const audioFormats = formats
		.filter((f: any) => (f?.type?.startsWith('audio/') || f?.mimeType?.startsWith('audio/')) && f?.url)
		.sort((a: any, b: any) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0));
	if (!audioFormats.length) return null;
	const mp4a = audioFormats.find((f: any) => (f.type || f.mimeType || '').includes('audio/mp4')) as
		| { url: string }
		| undefined;
	return mp4a?.url || (audioFormats[0] as { url: string }).url;
}

async function getSapisidHash(sapisid: string, origin = YTM_ORIGIN): Promise<string> {
	const epoch = Math.floor(Date.now() / 1000);
	const data = new TextEncoder().encode(`${epoch} ${sapisid} ${origin}`);
	const hashBuffer = await crypto.subtle.digest('SHA-1', data);
	const hashArray = Array.from(new Uint8Array(hashBuffer));
	const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
	return `SAPISIDHASH ${epoch}_${hashHex}`;
}

function extractSapisid(cookie: string): string | null {
	const parts = cookie.split(';');
	for (const part of parts) {
		const [k, v] = part.split('=').map((s) => s.trim());
		if (k === 'SAPISID' || k === '__Secure-3PAPISID') {
			return v || null;
		}
	}
	return null;
}

function createTimeoutSignal(ms: number): AbortSignal | undefined {
	if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
		return AbortSignal.timeout(ms);
	}
	const controller = new AbortController();
	setTimeout(() => controller.abort(), ms);
	return controller.signal;
}

const INNERTUBE_PLAYER_CLIENTS = [
	{
		userAgent:
			'com.google.android.apps.youtube.vr.oculus/1.43.32 (Linux; U; Android 12; en_US; Quest 3; Build/SQ3A.220605.009.A1; Cronet/107.0.5284.2)',
		client: {
			clientName: 'ANDROID_VR',
			clientVersion: '1.43.32',
			deviceMake: 'Oculus',
			deviceModel: 'Quest 3',
			osName: 'Android',
			osVersion: '12',
			hl: 'en',
			gl: 'US'
		}
	},
	{
		userAgent: 'com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X;)',
		client: {
			clientName: 'IOS',
			clientVersion: '19.29.1',
			deviceMake: 'Apple',
			deviceModel: 'iPhone16,2',
			osName: 'iPhone',
			osVersion: '17.5.1.21F90',
			hl: 'en',
			gl: 'US'
		}
	},
	{
		userAgent: 'com.google.android.apps.youtube.music/6.42.52 (Linux; U; Android 12; en_US) gzip',
		client: {
			clientName: 'ANDROID_MUSIC',
			clientVersion: '6.42.52',
			osName: 'Android',
			osVersion: '12',
			hl: 'en',
			gl: 'US'
		}
	}
];

async function resolveAudioStream(videoId: string): Promise<string | null> {
	// 1. Try Invidious instances that resolve direct googlevideo audio streams
	for (const inst of INVIDIOUS_INSTANCES) {
		try {
			const signal = createTimeoutSignal(4000);
			const invResp = await fetch(`${inst}/api/v1/videos/${encodeURIComponent(videoId)}`, {
				headers: { Accept: 'application/json' },
				signal
			});
			if (invResp.ok) {
				const data: any = await invResp.json();
				if (Array.isArray(data.adaptiveFormats)) {
					const url = pickBestAudioFormat(data.adaptiveFormats);
					if (url) return url;
				}
			}
		} catch {
			// Continue to next instance
		}
	}

	// 2. Fallback across InnerTube player clients with direct adaptive audio URLs
	for (const profile of INNERTUBE_PLAYER_CLIENTS) {
		try {
			const resp = await fetch('https://www.youtube.com/youtubei/v1/player', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'User-Agent': profile.userAgent
				},
				body: JSON.stringify({
					context: { client: profile.client },
					videoId,
					contentCheckOk: true,
					racyCheckOk: true
				}),
				signal: createTimeoutSignal(4000)
			});

			if (!resp.ok) continue;
			const data: any = await resp.json();
			if (data.playabilityStatus?.status && data.playabilityStatus.status !== 'OK') continue;
			if (!Array.isArray(data.streamingData?.adaptiveFormats)) continue;
			const url = pickBestAudioFormat(data.streamingData.adaptiveFormats);
			if (url) return url;
		} catch {
			// Continue to next client profile
		}
	}

	return null;
}

interface WorkerEnv {
	ASSETS: {
		fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
	};
}

export default {
	async fetch(request: Request, env: WorkerEnv): Promise<Response> {
		try {
			const url = new URL(request.url);

			// Reject disallowed cross-origin API requests early to prevent open-proxy abuse
			const origin = request.headers.get('Origin');
			const isApiRequest = url.pathname.startsWith('/api/');
			if (isApiRequest && !isAllowedOrigin(origin, url)) {
				return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
					status: 403,
					headers: { 'Content-Type': 'application/json' }
				});
			}

			// Handle CORS preflight
			if (request.method === 'OPTIONS') {
				if (!isAllowedOrigin(origin, url)) {
					return new Response(null, { status: 403 });
				}
				return new Response(null, {
					status: 204,
					headers: buildCorsHeaders(request, url)
				});
			}

			// Audio streaming proxy
			if (url.pathname === '/api/stream') {
				const videoId = url.searchParams.get('id');
				if (!videoId) {
					return new Response(JSON.stringify({ error: 'Missing id parameter' }), {
						status: 400,
						headers: buildCorsHeaders(request, url, { 'Content-Type': 'application/json' })
					});
				}

				const isDownload = url.searchParams.get('download') === '1';
				const audioUrl = await resolveAudioStream(videoId);

				if (!audioUrl) {
					// If stream cannot be resolved directly on datacenter IP and user wants to download,
					// redirect to Cobalt which handles browser audio extraction
					if (isDownload) {
						return cobaltFallback(videoId);
					}
					return new Response(JSON.stringify({ error: 'Audio stream not found or restricted' }), {
						status: 404,
						headers: buildCorsHeaders(request, url, { 'Content-Type': 'application/json' })
					});
				}

				const forwardHeaders = new Headers();
				const range = request.headers.get('range');
				if (range) {
					forwardHeaders.set('Range', range);
				}

				try {
					const streamResp = await fetch(audioUrl, {
						headers: forwardHeaders
					});

					if (!streamResp.ok) {
						if (isDownload) {
							return cobaltFallback(videoId);
						}
						return new Response(JSON.stringify({ error: `Upstream stream returned ${streamResp.status}` }), {
							status: streamResp.status,
							headers: buildCorsHeaders(request, url, { 'Content-Type': 'application/json' })
						});
					}

					const respHeaders = buildCorsHeaders(request, url);
					respHeaders.set('Accept-Ranges', 'bytes');
					respHeaders.set('Content-Type', streamResp.headers.get('Content-Type') || 'audio/mp4');
					if (streamResp.headers.has('Content-Length')) {
						respHeaders.set('Content-Length', streamResp.headers.get('Content-Length')!);
					}
					if (streamResp.headers.has('Content-Range')) {
						respHeaders.set('Content-Range', streamResp.headers.get('Content-Range')!);
					}

					if (isDownload) {
						const title = url.searchParams.get('title') || 'track';
						const cleanTitle = title.replace(/[^a-zA-Z0-9_\-\. ]/g, '_');
						respHeaders.set('Content-Disposition', `attachment; filename="${cleanTitle}.m4a"`);
					}

					return new Response(streamResp.body, {
						status: streamResp.status,
						statusText: streamResp.statusText,
						headers: respHeaders
					});
				} catch (err: any) {
					if (isDownload) {
						return cobaltFallback(videoId);
					}
					return new Response(JSON.stringify({ error: `Stream fetch failed: ${err?.message || err}` }), {
						status: 502,
						headers: buildCorsHeaders(request, url, { 'Content-Type': 'application/json' })
					});
				}
			}

			// Proxy YouTube Music InnerTube requests
			if (url.pathname === '/api/ytm' || url.pathname.startsWith('/api/ytm/')) {
				const subpath = url.pathname.replace(/^\/api\/ytm\/?/, '') || 'browse';
				const targetUrl = `https://music.youtube.com/youtubei/v1/${subpath}${url.search}`;

				const headers = new Headers();
				headers.set('Content-Type', 'application/json');
				headers.set('Origin', YTM_ORIGIN);
				headers.set('Referer', YTM_REFERER);
				headers.set('X-YouTube-Client-Name', YTM_CLIENT_NAME);
				headers.set('X-YouTube-Client-Version', YTM_CLIENT_VERSION);
				headers.set('User-Agent', YTM_USER_AGENT);

				// Forward cookie and SAPISIDHASH auth if present
				const authCookie = request.headers.get('x-ytm-cookie');
				if (authCookie) {
					headers.set('Cookie', authCookie);
					const sapisid = extractSapisid(authCookie);
					if (sapisid) {
						try {
							const authHeader = await getSapisidHash(sapisid);
							headers.set('Authorization', authHeader);
						} catch (e) {
							console.warn('Failed to compute SAPISIDHASH:', e);
						}
					}
				}

				// Forward incoming Authorization header only if SAPISIDHASH (InnerTube rejects OAuth Bearer tokens with 401)
				const incomingAuth = request.headers.get('Authorization') || request.headers.get('authorization');
				if (incomingAuth && !headers.has('Authorization') && incomingAuth.startsWith('SAPISIDHASH ')) {
					headers.set('Authorization', incomingAuth);
				}

				const bodyText = request.method !== 'GET' && request.method !== 'HEAD' ? await request.text() : undefined;

				const init: RequestInit = {
					method: request.method,
					headers,
					body: bodyText
				};

				try {
					const resp = await fetch(targetUrl, init);
					const respHeaders = buildCorsHeaders(request, url, resp.headers);

					return new Response(resp.body, {
						status: resp.status,
						statusText: resp.statusText,
						headers: respHeaders
					});
				} catch (proxyErr: any) {
					return new Response(JSON.stringify({ error: proxyErr?.message || 'Upstream YTM fetch failed' }), {
						status: 502,
						headers: buildCorsHeaders(request, url, { 'Content-Type': 'application/json' })
					});
				}
			}

			// Do not fall through to static assets for API routes
			if (url.pathname.startsWith('/api/')) {
				return new Response(JSON.stringify({ error: 'Endpoint not found' }), {
					status: 404,
					headers: buildCorsHeaders(request, url, { 'Content-Type': 'application/json' })
				});
			}

			// Only GET and HEAD for static assets
			if (request.method !== 'GET' && request.method !== 'HEAD') {
				return new Response('Method Not Allowed', { status: 405 });
			}

			// Serve static assets with SPA routing fallback (rewrite 404 navigation to /index.html)
			// Crucial: create a clean GET request for fallback rather than disturbing the original request stream
			let assetResp = await env.ASSETS.fetch(request);
			if (assetResp.status === 404 && !url.pathname.includes('.')) {
				const indexUrl = new URL('/index.html', request.url);
				assetResp = await env.ASSETS.fetch(new Request(indexUrl.toString(), {
					method: 'GET',
					headers: request.headers
				}));
			}
			return assetResp;
		} catch (topErr: any) {
			console.error('Unhandled worker exception:', topErr);
			return new Response(`Worker internal error: ${topErr?.message || topErr}`, {
				status: 500,
				headers: {
					'Content-Type': 'text/plain',
					'Access-Control-Allow-Origin': '*'
				}
			});
		}
	}
};
