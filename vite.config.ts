import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import {
	YTM_CLIENT_NAME,
	YTM_CLIENT_VERSION,
	YTM_ORIGIN,
	YTM_REFERER,
	YTM_USER_AGENT
} from './src/lib/ytmClient.ts';

export default defineConfig({
	server: {
		port: 5183,
		strictPort: true,
		proxy: {
			'/api/ytm': {
				target: 'https://music.youtube.com/youtubei/v1',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/api\/ytm/, ''),
				headers: {
					Origin: YTM_ORIGIN,
					Referer: YTM_REFERER,
					'X-YouTube-Client-Name': YTM_CLIENT_NAME,
					'X-YouTube-Client-Version': YTM_CLIENT_VERSION,
					'User-Agent': YTM_USER_AGENT
				}
			},
			'/api/stream': {
				target: 'https://nocturne-web.amritanshu-praveen.workers.dev',
				changeOrigin: true
			}
		}
	},
	plugins: [
		{
			name: 'nocturne-dev-referrer-policy',
			configureServer(server) {
				server.middlewares.use((_req, res, next) => {
					// Allow origin header so YouTube IFrame Player does not reject embeds with origin errors.
					res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
					next();
				});
			}
		},
		tailwindcss(),
		sveltekit({
			adapter: adapter({ fallback: 'index.html' }),
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			}
		})
	]
});
