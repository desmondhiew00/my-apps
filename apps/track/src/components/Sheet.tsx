import { type ReactNode, useEffect, useRef, useState } from "react";

/** Bottom sheet on a native <dialog>: focus trap, Esc and backdrop close for free. */
export function Sheet({
	open,
	onClose,
	title,
	children,
}: {
	open: boolean;
	onClose: () => void;
	title: ReactNode;
	children: ReactNode;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	// Keep content mounted through the close transition (see dialog.sheet in index.css).
	const [mounted, setMounted] = useState(open);
	useEffect(() => {
		const d = ref.current;
		if (open && !d?.open) d?.showModal();
		if (!open && d?.open) d.close();
		if (open) setMounted(true);
		else {
			const t = setTimeout(() => setMounted(false), 250);
			return () => clearTimeout(t);
		}
	}, [open]);

	return (
		// Backdrop click closes; keyboard users have Esc (native dialog) and the Cancel button.
		// biome-ignore lint/a11y/useKeyWithClickEvents: see above
		<dialog
			ref={ref}
			onClose={onClose}
			onClick={(e) => e.target === e.currentTarget && onClose()}
			className="sheet bg-bg text-label"
		>
			{mounted && (
				<div className="pb-[env(safe-area-inset-bottom)]">
					<header className="sticky top-0 z-10 flex items-center justify-between bg-bg px-4 pt-2">
						<h2 className="text-lg font-semibold">{title}</h2>
						<button
							type="button"
							onClick={onClose}
							className="min-h-11 px-1 text-accent transition-opacity hover:opacity-60"
						>
							Cancel
						</button>
					</header>
					<div className="px-4 pb-4">{children}</div>
				</div>
			)}
		</dialog>
	);
}
