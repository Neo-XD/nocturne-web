<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/icon.png';
	import { ModeWatcher } from 'mode-watcher';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import {
		CheckmarkCircle02Icon,
		AlertCircleIcon,
		InformationCircleIcon
	} from '@hugeicons/core-free-icons';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { fly, slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { theme, appearance, applyArtworkAccent, prewarmArtworkAccent, initTheme } from '$lib/theme.svelte';
	import { thumb } from '$lib/thumb';
	import { blockForeignDrag, dragScroll } from '$lib/dnd';
	import { suppressNative } from '$lib/menu';
	import Sidebar from '$lib/components/Sidebar.svelte';
	import Titlebar from '$lib/components/Titlebar.svelte';
	import PlayerBar from '$lib/components/PlayerBar.svelte';
	import QueuePanel from '$lib/components/QueuePanel.svelte';
	import LyricsPanel from '$lib/components/LyricsPanel.svelte';
	import AddToPlaylist from '$lib/components/AddToPlaylist.svelte';
	import SettingsDialog from '$lib/components/SettingsDialog.svelte';
	import ShareDialog from '$lib/components/ShareDialog.svelte';
	import ChannelPicker from '$lib/components/ChannelPicker.svelte';
	import ListenTogether from '$lib/components/ListenTogether.svelte';
	import LinkDialog from '$lib/components/LinkDialog.svelte';
	import LoginModal from '$lib/components/LoginModal.svelte';
	import NowPlaying from '$lib/components/NowPlaying.svelte';
	import NowPlayingSidebar from '$lib/components/NowPlayingSidebar.svelte';
	import FullscreenPlayer from '$lib/components/FullscreenPlayer.svelte';
	import AnimatedArtwork from '$lib/components/AnimatedArtwork.svelte';
	import VideoSurface from '$lib/components/VideoSurface.svelte';
	import MobileNav from '$lib/components/MobileNav.svelte';
	import MobilePlayerBar from '$lib/components/MobilePlayerBar.svelte';
	import MobilePlayer from '$lib/components/MobilePlayer.svelte';
	import CommandPalette from '$lib/components/CommandPalette.svelte';
	import KeyboardShortcuts from '$lib/components/KeyboardShortcuts.svelte';
	import { Button } from '$lib/components/ui/button';
	import { auth, initApp, np, playback, prefs, ui } from '$lib/player.svelte';
	import { win, initWin, setWindowFullscreen, onFullscreenExit } from '$lib/win.svelte';
	import { initZoom } from '$lib/zoom';
	import { initShortcuts } from '$lib/shortcuts.svelte';
	import { openExternal } from '$lib/api';

	let { children } = $props();
	const tabbed = $derived(np.open && appearance.tabbedPlayer);

	const pageTitle = $derived(
		playback.now
			? `${playback.now.title} - ${playback.now.artists || 'Unknown Artist'}`
			: 'Nocturne Music'
	);

	// Right sidebar: only 1 right sidebar can be active at a time.
	// Closing a sidebar cleanly closes it without resurrecting any previous sidebar.
	type RightSidebarId = 'np' | 'queue' | 'lyrics' | 'devices';
	let activeRightSidebar = $state<RightSidebarId | null>(np.sidebarOpen ? 'np' : null);

	function toggleRightSidebar(id: RightSidebarId) {
		if (tabbed && (id === 'queue' || id === 'lyrics')) {
			np.tab = id;
			return;
		}
		if (id === 'np') {
			np.open = false;
		}
		if (activeRightSidebar === id) {
			if (id === 'np') np.sidebarOpen = false;
			activeRightSidebar = null;
		} else {
			if (id === 'np') np.sidebarOpen = true;
			else np.sidebarOpen = false;
			activeRightSidebar = id;
		}
	}

	function closeRightSidebar(id?: RightSidebarId) {
		if (!id || activeRightSidebar === id) {
			if (activeRightSidebar === 'np') {
				np.sidebarOpen = false;
			}
			activeRightSidebar = null;
		}
	}

	let npSidebarWidth = $state(
		browser
			? Math.min(650, Math.max(280, parseInt(localStorage.getItem('nowPlayingSidebarWidth') || '384', 10) || 384))
			: 384
	);
	let isResizingSidebar = $state(false);

	const currentSidebarWidth = $derived.by(() => {
		if (!activeRightSidebar) return 0;
		if (activeRightSidebar === 'np') return npSidebarWidth;
		if (activeRightSidebar === 'devices') return 352;
		return 320; // queue & lyrics
	});

	const queueOpen = $derived(!tabbed && activeRightSidebar === 'queue');
	const lyricsOpen = $derived(!tabbed && activeRightSidebar === 'lyrics');
	const devicesOpen = $derived(activeRightSidebar === 'devices');
	const npSidebarOpen = $derived(activeRightSidebar === 'np' && !np.open);

	$effect(() => {
		if (np.sidebarOpen && activeRightSidebar === null && !np.open) {
			activeRightSidebar = 'np';
		} else {
			np.sidebarOpen = npSidebarOpen;
		}
	});
	$effect(() => {
		np.devicesOpen = devicesOpen;
	});

	// "Adapt colors to artwork": re-run on every track change and on the toggle itself. The 120px
	// cover is the one the player bar has already loaded, so this costs no extra request.
	$effect(() => {
		applyArtworkAccent(
			appearance.artworkAccent ? thumb(playback.now?.thumbnail, 120) : null
		);
	});
	// Same colour, one track early. Reading it off the queue instead of the track change means the
	// palette starts moving on the frame the artwork swaps, not after a fetch and a decode.
	$effect(() => {
		if (!appearance.artworkAccent) return;
		const q = playback.queue;
		prewarmArtworkAccent(thumb(q.items[q.currentIndex + 1]?.thumbnail, 120));
	});

	// Apply the saved accent color before the first paint (ssr=false -> nothing renders until now).
	if (browser) initTheme();

	// Keep the browser/PWA theme-color bar aligned with the current background token.
	$effect(() => {
		if (!browser) return;
		const _themeId = theme.id;
		const _track = playback.now?.videoId;
		const meta = document.querySelector('meta[name="theme-color"]');
		if (meta) {
			const bg = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
			if (bg) meta.setAttribute('content', bg);
		}
	});

	// Mirrors the condition that renders FullscreenPlayer, so a track ending cannot leave the window fullscreen with no overlay.
	$effect(() => {
		void setWindowFullscreen(np.fullscreenOpen && !!playback.now);
	});

	onMount(() => {
		const teardownWin = initWin();
		onFullscreenExit(() => (np.fullscreenOpen = false));
		const teardownApp = initApp();
		const teardownZoom = initZoom();
		const teardownShortcuts = initShortcuts();
		return () => {
			teardownApp();
			teardownWin();
			teardownZoom();
			teardownShortcuts();
		};
	});

	function handleGlobalClick(e: MouseEvent) {
		const target = (e.target as HTMLElement)?.closest?.('a');
		if (!target) return;
		const href = target.getAttribute('href');
		if (
			href &&
			(href.startsWith('http://') || href.startsWith('https://')) &&
			(target.target === '_blank' ||
				target.getAttribute('rel')?.includes('external') ||
				target.getAttribute('rel')?.includes('noreferrer') ||
				!href.startsWith(window.location.origin))
		) {
			const spMatch = href.match(/^https?:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/([a-zA-Z0-9_]+)/);
			if (spMatch) {
				e.preventDefault();
				goto(`/playlist/sp_${spMatch[1]}`);
				return;
			}
			e.preventDefault();
			openExternal(href).catch((err) => console.error('Failed to open external URL:', err));
		}
	}
</script>

<!-- oncontextmenu: the app's own menus handle their right-click and stop the event, so anything
     that reaches the window is a place where WebKit would have offered back / reload / inspect.
     Text fields and selections keep the native menu (see `suppressNative`). -->
<svelte:window
	ondragover={blockForeignDrag}
	ondrop={blockForeignDrag}
	oncontextmenu={suppressNative}
	onclick={handleGlobalClick}
/>

<svelte:head>
	<title>{pageTitle}</title>
	<link rel="icon" href={favicon} />
</svelte:head>
<ModeWatcher />

<div class="relative flex h-screen flex-col overflow-hidden bg-background text-foreground">
		<!-- Glassy Theme: Solid Base Underlayer + Warped/Blurred Animated Album Art Background -->
		{#if theme.id === 'glassy'}
			<div class="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none bg-background">
				{#if !appearance.reduceMotion && appearance.glassyWarp > 0}
					<AnimatedArtwork
						src={playback.now?.thumbnail ? thumb(playback.now.thumbnail, 720) : null}
						class="absolute inset-0 h-full w-full scale-125 object-cover transition-all duration-700"
						style="opacity: {appearance.glassyLightness}; filter: blur({Math.min(appearance.glassyBlur, 24)}px) saturate({Math.round(appearance.glassySaturation * 100)}%);"
						intensity={appearance.glassyWarp}
						speed={appearance.glassySpeed}
					/>
				{:else if playback.now?.thumbnail}
					<img
						src={thumb(playback.now.thumbnail, 720)}
						alt=""
						class="absolute inset-0 h-full w-full object-cover scale-125 transition-all duration-700"
						style="opacity: {appearance.glassyLightness}; filter: blur({Math.min(appearance.glassyBlur, 24)}px) saturate({Math.round(appearance.glassySaturation * 100)}%);"
					/>
				{:else}
					<div
						class="absolute inset-0 bg-gradient-to-br from-primary/20 via-background to-secondary/30"
					></div>
				{/if}
				<div class="absolute inset-0 bg-background/25 dark:bg-black/25"></div>
			</div>
		{/if}

		<Titlebar />
		<!-- relative: the queue and lyrics panels are absolute overlays inside it (see QueuePanel). -->
		<div class="relative z-10 flex min-h-0 flex-1">
			<Sidebar />
			<!-- dragScroll: dragging a card up to home's Shortcuts grid has to be possible from anywhere in
			     the feed, so aiming at the top edge scrolls this container while the drag is in flight. -->
			<main class="min-w-0 flex-1 overflow-y-auto {playback.now ? 'pb-32 md:pb-0' : 'pb-16 md:pb-0'}" {@attach dragScroll}>
				<!-- Remount the current page on sign-in/out so it refetches with the new account. -->
				{#key auth.epoch}
					{@render children()}
				{/key}
			</main>
			<!-- Always mounted, unlike the player view below it: it owns the one <video> element, which
			     has to keep playing while the view is closed. It renders nothing but a zero-sized
			     parking container until the view borrows the picture. -->
			<VideoSurface />
			{#if np.open && playback.now}
				<NowPlaying {queueOpen} {lyricsOpen} />
				<MobilePlayer />
			{/if}
			{#if activeRightSidebar && (activeRightSidebar !== 'np' || (playback.now && !np.open))}
				<div
					class="relative z-20 hidden md:flex h-full shrink-0 flex-col overflow-hidden {isResizingSidebar
						? 'transition-none'
						: 'transition-[width] duration-250 ease-out'}"
					style="width: {currentSidebarWidth}px;"
					transition:slide={{ axis: 'x', duration: 250, easing: cubicOut }}
				>
					<div class="relative h-full w-full overflow-hidden">
						{#key activeRightSidebar}
							<div
								class="h-full w-full"
								in:fly={{ x: 28, duration: 220, easing: cubicOut }}
							>
								{#if activeRightSidebar === 'lyrics'}
									<LyricsPanel onClose={() => closeRightSidebar('lyrics')} />
								{:else if activeRightSidebar === 'queue'}
									<QueuePanel onClose={() => closeRightSidebar('queue')} />
								{:else if activeRightSidebar === 'np'}
									<NowPlayingSidebar
										onClose={() => closeRightSidebar('np')}
										onOpenQueue={() => toggleRightSidebar('queue')}
										onOpenLyrics={() => toggleRightSidebar('lyrics')}
										onWidthChange={(w) => (npSidebarWidth = w)}
										onResizingChange={(r) => (isResizingSidebar = r)}
									/>
								{/if}
							</div>
						{/key}
					</div>
				</div>
			{/if}
		</div>
		{#if playback.now}
			<div class="relative z-30 hidden md:block" transition:fly={{ y: 64, duration: 200, easing: cubicOut }}>
				<PlayerBar
					onToggleQueue={() => toggleRightSidebar('queue')}
					queueOpen={tabbed ? np.tab === 'queue' : queueOpen}
					onToggleLyrics={() => toggleRightSidebar('lyrics')}
					lyricsOpen={tabbed ? np.tab === 'lyrics' : lyricsOpen}
					onToggleNowPlayingSidebar={() => toggleRightSidebar('np')}
				/>
			</div>
		{/if}

		<!-- Mobile Player Bar (docked mini-player) -->
		<MobilePlayerBar />

		<!-- Mobile Bottom Navigation (Home | Library | Search) -->
		<MobileNav />
	</div>

	<CommandPalette />
	<KeyboardShortcuts />
	<AddToPlaylist />
	<ShareDialog />
	<SettingsDialog />
	<ChannelPicker />
	<ListenTogether />
	<LinkDialog />
	<LoginModal />

	{#if np.fullscreenOpen && playback.now}
		<FullscreenPlayer />
	{/if}

	{#if ui.toast}
		{@const t = ui.toast}
		<div
			transition:fly={{ y: 16, duration: 220, easing: cubicOut }}
			class="fixed bottom-40 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-lg border bg-card px-4 py-2 text-sm shadow-lg"
		>
			<!-- Three branches instead of a ternary on `icon`: HugeiconsIcon freezes `icon` at mount, so a
			     new toast replacing a visible one would keep the old glyph. -->
			{#if t.kind === 'success'}
				<HugeiconsIcon icon={CheckmarkCircle02Icon} class="h-4 w-4 shrink-0 text-primary" />
			{:else if t.kind === 'error'}
				<HugeiconsIcon icon={AlertCircleIcon} class="h-4 w-4 shrink-0 text-destructive" />
			{:else}
				<HugeiconsIcon
					icon={InformationCircleIcon}
					class="h-4 w-4 shrink-0 text-muted-foreground"
				/>
			{/if}
			{t.msg}
		</div>
	{/if}
