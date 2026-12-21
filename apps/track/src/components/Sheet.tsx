import { type ReactNode, useEffect, useRef } from "react";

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
	useEffect(() => {
		const d = ref.current;
		if (open && !d?.open) d?.showModal();
		if (!open && d?.open) d.close();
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
			{open && (
				<div className="pb-[env(safe-area-inset-bottom)]">
					<header className="sticky top-0 z-10 flex items-center justify-between bg-bg px-4 pt-2">
						<h2 className="text-lg font-semibold">{title}</h2>
						<button type="button" onClick={onClose} className="min-h-11 px-1 text-accent">
							Cancel
						</button>
					</header>
					<div className="px-4 pb-4">{children}</div>
				</div>
			)}
		</dialog>
	);
}
