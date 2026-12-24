// Rewrite Google CDN image URLs to the requested size (default 544px for retina clarity).
export function thumb(
	url: string | undefined | null,
	px: number = 544,
	_exact: boolean = false
): string | undefined {
	if (!url) return undefined;
	if (/=w\d+-h\d+/.test(url)) return url.replace(/=w\d+-h\d+/, `=w${px}-h${px}`);
	if (/=s\d+/.test(url)) return url.replace(/=s\d+/, `=s${px}`);
	return url;
}
