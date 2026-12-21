import { lazy, Suspense } from "react";

// Lazy so the markdown renderer only loads when a note is shown.
const NoteEditor = lazy(() => import("./NoteEditor"));

export function Note(props: {
	value: string;
	onChange: (md: string) => void;
	placeholder?: string;
}) {
	return (
		<Suspense fallback={<p className="p-4 text-sm text-label-2">Loading…</p>}>
			<NoteEditor {...props} />
		</Suspense>
	);
}
