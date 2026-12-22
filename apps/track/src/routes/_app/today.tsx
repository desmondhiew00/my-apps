import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { AddEntrySheet } from "../../components/AddEntrySheet";
import { EntryList } from "../../components/EntryList";
import { GroupSwitcher } from "../../components/GroupSwitcher";
import { SyncStatus } from "../../components/SyncStatus";
import { TodoList } from "../../components/TodoList";
import { formatMinutes, todayStr, weekdayOf } from "../../lib/dates";
import { useActiveGroup, useEntriesOn, usePresets } from "../../lib/queries";
import { isAchieved } from "../../lib/stats";

export const Route = createFileRoute("/_app/today")({ component: Today });

/** Re-renders when the local date changes (app left open past midnight). */
function useToday() {
	const [today, setToday] = useState(todayStr);
	useEffect(() => {
		const check = () => setToday(todayStr());
		const id = setInterval(check, 60_000);
		document.addEventListener("visibilitychange", check);
		return () => {
			clearInterval(id);
			document.removeEventListener("visibilitychange", check);
		};
	}, []);
	return today;
}

function Today() {
	const today = useToday();
	const group = useActiveGroup();
	const presets = usePresets(group?.id)?.filter((p) => !p.archived);
	const entriesAll = useEntriesOn(today);
	const [sheet, setSheet] = useState<{ presetId?: string } | null>(null);

	const presetIds = new Set(presets?.map((p) => p.id));
	const entries = entriesAll?.filter((e) => presetIds.has(e.presetId));
	const total = entries?.reduce((s, e) => s + e.minutes, 0) ?? 0;
	const wd = weekdayOf(today);
	const scheduled = presets?.filter((p) => p.days.includes(wd));
	const achieved = presets && entries && isAchieved(today, presets, entries);
	const logged = (id: string) => {
		const es = entries?.filter((e) => e.presetId === id) ?? [];
		const min = es.reduce((s, e) => s + e.minutes, 0);
		return !es.length ? "" : min ? `logged ${formatMinutes(min)}` : `logged ×${es.length}`;
	};

	return (
		<>
			<header className="mb-4">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<p className="text-sm text-label-2">{format(new Date(), "EEEE, d MMM")}</p>
						{achieved && (
							<span className="rounded-full bg-[#34c759] px-2 py-0.5 text-xs font-semibold text-white">
								✓ All done
							</span>
						)}
					</div>
					<span className="md:hidden">
						<SyncStatus />
					</span>
				</div>
				<div className="flex items-baseline justify-between">
					<h1 className="text-3xl font-bold">Today</h1>
					<p className="text-xl font-semibold tabular-nums">{formatMinutes(total)}</p>
				</div>
				<div className="mt-3">
					<GroupSwitcher />
				</div>
			</header>

			{group && <TodoList groupId={group.id} today={today} />}

			{scheduled && scheduled.length > 0 && (
				<>
					<h2 className="mb-1 px-4 text-xs text-label-2 uppercase">Target</h2>
					<section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
						{scheduled.map((p) => {
							const done = logged(p.id);
							return (
								<button
									key={p.id}
									type="button"
									onClick={() => setSheet({ presetId: p.id })}
									className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl bg-cell px-3 text-left transition duration-150 hover:bg-[color-mix(in_srgb,var(--color-cell),var(--color-label)_5%)] motion-safe:active:scale-[0.98]"
								>
									<span
										className="grid size-10 shrink-0 place-items-center rounded-full text-xl"
										style={{ background: `color-mix(in srgb, ${p.color} 18%, transparent)` }}
									>
										{p.icon || (
											<span className="size-2.5 rounded-full" style={{ background: p.color }} />
										)}
									</span>
									<span className="min-w-0 flex-1">
										<span className="block truncate font-medium">{p.name}</span>
										<span className="block text-xs text-label-2">
											{done || (p.defaultMin ? `${p.defaultMin}m` : "count")}
										</span>
									</span>
									{done && (
										<span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#34c759] text-white">
											<svg
												viewBox="0 0 24 24"
												className="size-3.5"
												fill="none"
												stroke="currentColor"
												strokeWidth={3}
												strokeLinecap="round"
												strokeLinejoin="round"
												aria-label="Logged"
											>
												<path d="m5 12 5 5L20 7" />
											</svg>
										</span>
									)}
								</button>
							);
						})}
					</section>
				</>
			)}

			<h2 className="mt-6 mb-1 px-4 text-xs text-label-2 uppercase">Logged</h2>
			<EntryList entries={entries} empty="Nothing logged yet today." />

			{/* Room to scroll the last row out from under the + button. */}
			<div className="h-20" />

			<DraggableFab
				onClick={() => setSheet({})}
				aria-label="Log activity"
				className="fixed right-5 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-30 grid size-14 place-items-center rounded-full bg-accent text-white shadow-lg md:bottom-8"
			>
				{/* SVG, not a "+" glyph: font metrics push text off-centre. */}
				<svg
					viewBox="0 0 24 24"
					className="size-7"
					stroke="currentColor"
					strokeWidth={2.2}
					strokeLinecap="round"
					aria-hidden
				>
					<path d="M12 5v14M5 12h14" />
				</svg>
			</DraggableFab>

			<AddEntrySheet
				open={sheet !== null}
				onClose={() => setSheet(null)}
				presetId={sheet?.presetId}
				groupId={group?.id}
			/>
		</>
	);
}

const FAB_KEY = "track:fab";

/** Button that can be dragged out of the way; its offset is remembered per device. */
function DraggableFab({ onClick, style, ...props }: ComponentProps<"button">) {
	const [pos, setPos] = useState<{ x: number; y: number }>(() => {
		try {
			return JSON.parse(localStorage.getItem(FAB_KEY) ?? "") ?? { x: 0, y: 0 };
		} catch {
			return { x: 0, y: 0 };
		}
	});
	const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(
		null,
	);

	return (
		<button
			type="button"
			{...props}
			style={{ ...style, transform: `translate(${pos.x}px, ${pos.y}px)`, touchAction: "none" }}
			onPointerDown={(e) => {
				e.currentTarget.setPointerCapture(e.pointerId);
				drag.current = { px: e.clientX, py: e.clientY, ...pos, moved: false };
			}}
			onPointerMove={(e) => {
				const d = drag.current;
				if (!d) return;
				const dx = e.clientX - d.px;
				const dy = e.clientY - d.py;
				if (!d.moved && Math.hypot(dx, dy) < 6) return;
				d.moved = true;
				// Keep it on screen: the button rests near the bottom-right corner.
				const r = e.currentTarget.getBoundingClientRect();
				const baseX = r.left - pos.x;
				const baseY = r.top - pos.y;
				setPos({
					x: Math.min(0, Math.max(-baseX + 8, d.x + dx)),
					y: Math.min(0, Math.max(-baseY + 8, d.y + dy)),
				});
			}}
			onPointerUp={() => {
				if (drag.current?.moved) localStorage.setItem(FAB_KEY, JSON.stringify(pos));
			}}
			onClick={(e) => {
				const moved = drag.current?.moved;
				drag.current = null;
				if (!moved) onClick?.(e);
			}}
		/>
	);
}
