// Browsers manage page zoom natively; kept as a no-op hook for layout compatibility.
export function initZoom(): () => void {
	return () => {};
}
