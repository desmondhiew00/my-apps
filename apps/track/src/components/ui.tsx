import type { ComponentProps, ReactNode } from "react";
import { formatMinutes } from "../lib/dates";
import { splitNote } from "../lib/tasks";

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
			{title && <SectionTitle>{title}</SectionTitle>}
			<ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-cell">{children}</ul>
			{footer && <p className="mt-1 px-4 text-xs text-label-2">{footer}</p>}
		</section>
	);
}

export const cellClass = "flex min-h-11 w-full items-center gap-3 px-4 text-left";

/** Row holding a link/button plus other buttons: the whole row tints on hover, so its
 * main control opts out of the global hover tint (any `hover:` class does). */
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
			<h1 className="font-serif text-3xl font-bold">{title}</h1>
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

/** Section heading: prominent, like a journal's sub-heading. */
export function SectionTitle({ children, end }: { children: ReactNode; end?: ReactNode }) {
	return (
		<div className="mb-1.5 flex min-h-7 items-center justify-between gap-2 px-1">
			<h2 className="flex items-center gap-2 text-[17px] font-semibold">{children}</h2>
			{end}
		</div>
	);
}

/** An activity's colour lives here only: tinted circle with its emoji, or its initial. */
export function Badge({
	icon,
	name,
	color,
	className = "size-10 text-xl",
}: {
	icon: string;
	name: string;
	color: string;
	className?: string;
}) {
	return (
		<span
			aria-hidden
			className={`grid shrink-0 place-items-center rounded-full font-semibold ${className}`}
			style={{
				background: `color-mix(in srgb, ${color} 22%, transparent)`,
				color: icon ? undefined : color,
			}}
		>
			{icon || name.slice(0, 1).toUpperCase() || "·"}
		</span>
	);
}

/** Big serif date with a quiet one-line summary, like the top of a journal page. */
export function DayHeader({
	date,
	summary,
	end,
}: {
	date: Date;
	summary: ReactNode;
	end?: ReactNode;
}) {
	const sameYear = date.getFullYear() === new Date().getFullYear();
	return (
		<header className="mb-4 flex items-end justify-between gap-3">
			<div>
				<p className="text-sm font-semibold tracking-wide text-accent uppercase">
					{date.toLocaleDateString(undefined, { weekday: "long" })}
				</p>
				<h1 className="font-serif text-[34px] leading-tight font-bold">
					{date.toLocaleDateString(undefined, {
						month: "long",
						day: "numeric",
						...(!sameYear && { year: "numeric" }),
					})}
				</h1>
				<p className="text-sm text-label-2">{summary}</p>
			</div>
			{end}
		</header>
	);
}

/** "3 logged · 1h 20m", or a calm empty line. */
export function daySummary(entries: { minutes: number }[] | undefined, isToday: boolean) {
	if (!entries?.length) return isToday ? "Nothing logged yet" : "Nothing logged.";
	const min = entries.reduce((s, e) => s + e.minutes, 0);
	return `${entries.length} logged${min ? ` · ${formatMinutes(min)}` : ""}`;
}

/** Section progress: dashed ring while pending, green check once everything is done. */
export function ProgressIcon({ done, total, what }: { done: number; total: number; what: string }) {
	const all = done === total;
	const label = all ? `All ${what} done` : `${done} of ${total} ${what} done`;
	return (
		<span
			role="img"
			aria-label={label}
			title={label}
			className={all ? "text-success" : "text-label-2"}
		>
			<svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
				{all ? (
					<>
						<circle cx="12" cy="12" r="10" fill="currentColor" />
						<path
							d="m7.5 12.5 3 3 6-6.5"
							stroke="white"
							strokeWidth={2.4}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</>
				) : (
					<circle
						cx="12"
						cy="12"
						r="9"
						stroke="currentColor"
						strokeWidth={2}
						strokeDasharray="3 3"
					/>
				)}
			</svg>
		</span>
	);
}

const Glyph = ({ className, children }: { className: string; children: ReactNode }) => (
	<svg
		viewBox="0 0 24 24"
		className={className}
		fill="none"
		stroke="currentColor"
		strokeWidth={2}
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden
	>
		{children}
	</svg>
);

export const LinkIcon = ({ className }: { className: string }) => (
	<Glyph className={className}>
		<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
		<path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
	</Glyph>
);

/**
 * Small hints that a note has something inside, so it isn't forgotten: checklist (green once all ticked),
 * link count and a note mark (with its first line when `text`).
 */
export function NoteBadges({
	md,
	text = false,
	compact = false,
}: {
	md: string | undefined;
	text?: boolean;
	/** Icons only (activity tiles). */
	compact?: boolean;
}) {
	if (!md?.trim()) return null;
	const { items, links, text: body } = splitNote(md);
	const done = items.filter((i) => i.done).length;
	const icon = "size-3.5 shrink-0";
	return (
		<span
			className={`flex min-w-0 items-center text-xs text-label-2 tabular-nums ${compact ? "gap-1.5" : "gap-2"}`}
		>
			{items.length > 0 && (
				<span
					className={`flex shrink-0 items-center gap-0.5 ${done === items.length ? "text-success" : ""}`}
					role="img"
					aria-label={`Checklist ${done} of ${items.length}`}
				>
					<Glyph className={icon}>
						<rect x="3.5" y="3.5" width="17" height="17" rx="4" />
						<path d="m8 12 3 3 5-6" />
					</Glyph>
				</span>
			)}
			{links.length > 0 && (
				<span
					className="flex shrink-0 items-center gap-0.5"
					role="img"
					aria-label={`${links.length} link${links.length > 1 ? "s" : ""}`}
				>
					<LinkIcon className={icon} />
					{links.length > 1 && !compact && <span aria-hidden>{links.length}</span>}
				</span>
			)}
			{body && (
				<span className="flex min-w-0 items-center gap-1" role="img" aria-label="Has a note">
					<Glyph className={icon}>
						<path d="M5 6h14M5 12h14M5 18h9" />
					</Glyph>
					{text && (
						<span className="truncate" aria-hidden>
							{body.split("\n")[0]}
						</span>
					)}
				</span>
			)}
		</span>
	);
}
