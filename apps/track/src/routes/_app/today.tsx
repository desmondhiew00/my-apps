import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { useEffect, useState } from "react";
import { AddEntrySheet } from "../../components/AddEntrySheet";
import { EntryList } from "../../components/EntryList";
import { GroupSwitcher } from "../../components/GroupSwitcher";
import { SyncStatus } from "../../components/SyncStatus";
import { formatMinutes, todayStr, weekdayOf } from "../../lib/dates";
import { useActiveGroup, useEntriesOn, usePresets } from "../../lib/queries";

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
	const logged = (id: string) => {
		const es = entries?.filter((e) => e.presetId === id) ?? [];
		const min = es.reduce((s, e) => s + e.minutes, 0);
		return !es.length ? "" : min ? `logged ${formatMinutes(min)}` : `logged ×${es.length}`;
	};

	return (
		<>
			<header className="mb-4">
				<div className="flex items-center justify-between">
					<p className="text-sm text-label-2">{format(new Date(), "EEEE, d MMM")}</p>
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

			{scheduled && scheduled.length > 0 && (
				<section className="grid grid-cols-2 gap-3">
					{scheduled.map((p) => {
						const done = logged(p.id);
						return (
							<button
								key={p.id}
								type="button"
								onClick={() => setSheet({ presetId: p.id })}
								className="relative flex min-h-24 flex-col justify-between overflow-hidden rounded-2xl bg-cell p-3 pl-4 text-left"
							>
								<span className="absolute inset-y-0 left-0 w-1.5" style={{ background: p.color }} />
								<span className="text-2xl">{p.icon}</span>
								<span className="font-semibold">{p.name}</span>
								<span className="text-xs text-label-2">
									{done || (p.defaultMin ? `${p.defaultMin}m` : "count")}
								</span>
								{done && (
									<span className="absolute top-3 right-3 grid size-6 place-items-center rounded-full bg-[#34c759] text-xs text-white">
										✓
									</span>
								)}
							</button>
						);
					})}
				</section>
			)}

			<h2 className="mt-6 mb-1 px-4 text-xs text-label-2 uppercase">Logged</h2>
			<EntryList entries={entries} empty="Nothing logged yet today." />

			<button
				type="button"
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
			</button>

			<AddEntrySheet
				open={sheet !== null}
				onClose={() => setSheet(null)}
				presetId={sheet?.presetId}
				groupId={group?.id}
			/>
		</>
	);
}
