import type { ComponentProps, ReactNode } from "react";

/** iOS-style grouped list section. */
export function Section({
	title,
	footer,
	children,
}: {
	title?: ReactNode;
	footer?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className="mt-6">
			{title && <h2 className="mb-1 px-4 text-xs text-label-2 uppercase">{title}</h2>}
			<ul className="divide-y divide-separator overflow-hidden rounded-xl bg-cell">{children}</ul>
			{footer && <p className="mt-1 px-4 text-xs text-label-2">{footer}</p>}
		</section>
	);
}

export const cellClass = "flex min-h-11 w-full items-center gap-3 px-4 text-left";

/** Row holding a link plus MoveButtons: the whole row tints on hover, so the link
 * opts out of the global hover tint (any `hover:` class does). */
export const sortRowClass = "flex items-center transition-colors hover:bg-fill";
export const sortLinkClass = `${cellClass} min-w-0 flex-1 hover:bg-transparent`;

export function CellButton({ className = "", ...props }: ComponentProps<"button">) {
	return (
		<li>
			<button type="button" className={`${cellClass} ${className}`} {...props} />
		</li>
	);
}

export function BackHeader({ title, onBack }: { title: string; onBack: () => void }) {
	return (
		<header className="mb-2">
			<button
				type="button"
				onClick={onBack}
				className="-ml-1 inline-flex min-h-11 items-center text-accent transition-opacity hover:opacity-60"
			>
				‹ Back
			</button>
			<h1 className="text-3xl font-bold">{title}</h1>
		</header>
	);
}

/** Up/down reorder buttons. */
export function MoveButtons({
	onMove,
	first,
	last,
}: {
	onMove: (dir: -1 | 1) => void;
	first: boolean;
	last: boolean;
}) {
	const btn =
		"grid size-11 place-items-center text-label-2 transition-colors hover:text-label disabled:opacity-25";
	return (
		<span className="flex shrink-0">
			<button
				type="button"
				className={btn}
				disabled={first}
				onClick={() => onMove(-1)}
				aria-label="Move up"
			>
				↑
			</button>
			<button
				type="button"
				className={btn}
				disabled={last}
				onClick={() => onMove(1)}
				aria-label="Move down"
			>
				↓
			</button>
		</span>
	);
}

export const inputClass = "min-h-11 w-full bg-transparent px-4 text-label outline-none";
