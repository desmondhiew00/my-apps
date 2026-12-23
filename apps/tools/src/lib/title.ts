import { useEffect } from "react";

/** Sets the tab title: "<page> · Tools", or just "Tools" on the hub. */
export function useTitle(page?: string) {
	useEffect(() => {
		document.title = page ? `${page} · Tools` : "Tools";
	}, [page]);
}
