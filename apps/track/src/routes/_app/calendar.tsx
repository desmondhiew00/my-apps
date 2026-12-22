import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { useRef, useState } from "react";
import { AddEntrySheet } from "../../components/AddEntrySheet";
import { EntryList } from "../../components/EntryList";
import { ALL, GroupSwitcher } from "../../components/GroupSwitcher";
import { TodoList } from "../../components/TodoList";
import { formatMinutes, monthGrid, parseDate, shiftMonth, todayStr } from "../../lib/dates";
import { useActiveGroup, useEntriesBetween, usePresetMap } from "../../lib/queries";
import { intensity, isAchieved, totalsByDate } from "../../lib/stats";

// month/day/group/preset live in the URL so Back from an entry returns to the same view.
type Search = { month?: string; day?: string; group?: string; preset?: string };

export const Route = createFileRoute("/_app/calendar")({
	validateSearch: (s: Record<string, unknown>): Search => ({
		month: typeof s.month === "string" && /^\d{4}-\d{2}$/.test(s.month) ? s.month : undefined,
		day: typeof s.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.day) ? s.day : undefined,
		group: typeof s.group === "string" ? s.group : undefined,
		preset: typeof s.preset === "string" ? s.preset : undefined,
	}),
	component: Calendar,
});

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function Calendar() {
	const search = Route.useSearch();
	const navigate = useNavigate({ from: Route.fullPath });
	const set = (patch: Search) => navigate({ search: (s) => ({ ...s, ...patch }), replace: true });

	const today = todayStr();
	const month = search.month ?? today.slice(0, 7);
	const day = search.day ?? (month === today.slice(0, 7) ? today : undefined);
	const active = useActiveGroup();
	const scope = search.group ?? active?.id ?? ALL;

	const days = monthGrid(month);
	const presets = usePresetMap();
	const entries = useEntriesBetween(days[0], days[days.length - 1])?.filter((e) => {
		const p = presets?.get(e.presetId);
		return (
			(scope === ALL || p?.groupId === scope) && (!search.preset || e.presetId === search.preset)
		);
	});
	const totals = totalsByDate(entries ?? []);
	const max = Math.max(0, ...[...totals.values()].map((t) => t.total));
	const filterPreset = search.preset ? presets?.get(search.preset) : undefined;
	const scopePresets = [...(presets?.values() ?? [])]
		.filter((p) => !p.deleted && (scope === ALL || p.groupId === scope))
		.sort((a, b) => a.sort - b.sort);

	const [adding, setAdding] = useState(false);
	// Todos belong to one group; "All" shows the active group's.
	const todoGroup = scope === ALL ? active?.id : scope;

	// Horizontal swipe changes month.
	const touch = useRef<{ x: number; y: number } | null>(null);
	const onTouchEnd = (e: React.TouchEvent) => {
		const start = touch.current;
		touch.current = null;
		if (!start) return;
		const dx = e.changedTouches[0].clientX - start.x;
		const dy = e.changedTouches[0].clientY - start.y;
		if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5)
			set({ month: shiftMonth(month, dx < 0 ? 1 : -1), day: undefined });
	};

	const nav =
		"grid size-11 place-items-center text-2xl text-accent transition-opacity hover:opacity-60";
	const dayEntries = entries
		?.filter((e) => e.date === day)
		.sort((a, b) => a.createdAt - b.createdAt);

	return (
		<>
			<header className="mb-3 flex items-center justify-between">
				<h1 className="text-3xl font-bold">{format(parseDate(`${month}-01`), "MMMM yyyy")}</h1>
				<div className="flex">
					<button
						type="button"
						className={nav}
						aria-label="Previous month"
						onClick={() => set({ month: shiftMonth(month, -1), day: undefined })}
					>
						‹
					</button>
					<button
						type="button"
						className={nav}
						aria-label="Next month"
						onClick={() => set({ month: shiftMonth(month, 1), day: undefined })}
					>
						›
					</button>
				</div>
			</header>

			<GroupSwitcher
				allowAll
				value={scope}
				onChange={(g) => set({ group: g, preset: undefined })}
			/>

			<select
				value={search.preset ?? ""}
				onChange={(e) => set({ preset: e.target.value || undefined })}
				className="mt-3 min-h-11 w-full rounded-xl bg-cell pl-4 text-label"
				aria-label="Filter by activity"
			>
				<option value="">All activities</option>
				{scopePresets.map((p) => (
					<option key={p.id} value={p.id}>
						{`${p.icon} ${p.name}`}
					</option>
				))}
			</select>

			<div
				className="mt-3 rounded-xl bg-cell p-2"
				onTouchStart={(e) => {
					touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
				}}
				onTouchEnd={onTouchEnd}
			>
				<div className="grid grid-cols-7 text-center text-xs text-label-2">
					{WEEKDAYS.map((w, i) => (
						<span key={`${w}${i}`} className="py-1">
							{w}
						</span>
					))}
				</div>
				<div className="grid grid-cols-7 gap-1">
					{days.map((d) => {
						const t = totals.get(d);
						const inMonth = d.startsWith(month);
						const level = filterPreset ? intensity(t?.total ?? 0, max) : 0;
						const achieved = !filterPreset && isAchieved(d, scopePresets, entries ?? []);
						return (
							<button
								key={d}
								type="button"
								onClick={() => set({ day: d })}
								aria-label={`${d}${t ? `, ${formatMinutes(t.total)}` : ""}${achieved ? ", all done" : ""}`}
								aria-pressed={d === day}
								className={`relative flex aspect-square flex-col items-center justify-center rounded-lg ${
									inMonth ? "" : "opacity-30"
								} ${d === day ? "ring-2 ring-accent" : ""}`}
							>
								{level > 0 && filterPreset && (
									<span
										className="absolute inset-0 rounded-lg"
										style={{ background: filterPreset.color, opacity: level * 0.22 }}
									/>
								)}
								<span
									className={`relative grid size-6 place-items-center rounded-full text-sm tabular-nums ${
										achieved ? "bg-[#34c759] font-semibold text-white" : ""
									} ${d === today ? (achieved ? "font-bold" : "font-bold text-accent") : ""}`}
								>
									{Number(d.slice(8))}
								</span>
								{!filterPreset && t && (
									<span className="relative mt-0.5 flex gap-0.5">
										{t.colors.slice(0, 4).map((c) => (
											<span key={c} className="size-1.5 rounded-full" style={{ background: c }} />
										))}
									</span>
								)}
							</button>
						);
					})}
				</div>
			</div>

			{day && todoGroup && (
				<div className="mt-6">
					<TodoList groupId={todoGroup} today={today} date={day} />
				</div>
			)}

			{day && (
				<section className="mt-6">
					<div className="mb-1 flex items-center justify-between px-4">
						<h2 className="text-xs text-label-2 uppercase">
							{format(parseDate(day), "EEEE, d MMM")}
							{totals.get(day) ? ` · ${formatMinutes(totals.get(day)?.total ?? 0)}` : ""}
						</h2>
						{day <= today && (
							<button
								type="button"
								onClick={() => setAdding(true)}
								className="min-h-11 text-accent transition-opacity hover:opacity-60"
							>
								Add
							</button>
						)}
					</div>
					<EntryList entries={dayEntries} empty="Nothing logged." />
					<AddEntrySheet
						open={adding}
						onClose={() => setAdding(false)}
						date={day}
						groupId={scope === ALL ? undefined : scope}
					/>
				</section>
			)}
		</>
	);
}
