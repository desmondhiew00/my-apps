import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { useRef, useState } from "react";
import { AddEntrySheet } from "../../components/AddEntrySheet";
import { EntryList } from "../../components/EntryList";
import { ALL, GroupSwitcher } from "../../components/GroupSwitcher";
import { TodoList } from "../../components/TodoList";
import { Badge, daySummary, SectionTitle } from "../../components/ui";
import { formatMinutes, monthGrid, parseDate, shiftMonth, todayStr } from "../../lib/dates";
import {
	useActiveGroup,
	useEntriesBetween,
	useEntriesOn,
	useEntrySearch,
	usePresetMap,
	useTodosBetween,
} from "../../lib/queries";
import { facts, intensity, isAchieved, onThisDay, totalsByDate } from "../../lib/stats";

// month/day/group/preset live in the URL so Back from an entry returns to the same view.
type Search = { month?: string; day?: string; group?: string; preset?: string; q?: string };

export const Route = createFileRoute("/_app/calendar")({
	validateSearch: (s: Record<string, unknown>): Search => ({
		month: typeof s.month === "string" && /^\d{4}-\d{2}$/.test(s.month) ? s.month : undefined,
		day: typeof s.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.day) ? s.day : undefined,
		group: typeof s.group === "string" ? s.group : undefined,
		preset: typeof s.preset === "string" ? s.preset : undefined,
		q: typeof s.q === "string" && s.q ? s.q : undefined,
	}),
	component: Calendar,
});

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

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
	const todos = useTodosBetween(days[0], days[days.length - 1])?.filter(
		(t) => scope === ALL || t.groupId === scope,
	);
	const results = useEntrySearch(search.q ?? "");
	const monthEntries = entries?.filter((e) => e.date.startsWith(month));
	const monthDays = new Set(monthEntries?.map((e) => e.date)).size;
	const monthFacts = facts(monthEntries ?? [], (id) => presets?.get(id)?.unit ?? "");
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
		"grid size-11 place-items-center rounded-full text-2xl text-accent transition-opacity hover:opacity-60";
	const dayEntries = entries
		?.filter((e) => e.date === day)
		.sort((a, b) => a.createdAt - b.createdAt);

	return (
		<>
			<header className="mb-3 flex items-end justify-between">
				<div>
					<p className="text-sm font-semibold tracking-wide text-accent uppercase">Look back</p>
					<h1 className="font-serif text-[34px] leading-tight font-bold">
						{format(parseDate(`${month}-01`), "MMMM yyyy")}
					</h1>
				</div>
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

			<input
				type="search"
				defaultValue={search.q}
				onChange={(e) => set({ q: e.target.value || undefined })}
				placeholder="Search titles and notes"
				aria-label="Search entries"
				className="mb-3 min-h-11 w-full rounded-2xl bg-cell px-4 text-label outline-none placeholder:text-label-2 focus-visible:ring-2 focus-visible:ring-accent"
			/>

			{search.q ? (
				<EntryList entries={results} empty="No matches." showDate />
			) : (
				<>
					<GroupSwitcher
						allowAll
						value={scope}
						onChange={(g) => set({ group: g, preset: undefined })}
					/>

					<select
						value={search.preset ?? ""}
						onChange={(e) => set({ preset: e.target.value || undefined })}
						className="mt-3 min-h-11 w-full rounded-2xl bg-cell pl-4 text-label"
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
						className="mt-3 rounded-2xl bg-cell p-2"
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
								const dayTodos = todos?.filter((x) => x.date === d) ?? [];
								return (
									<button
										key={d}
										type="button"
										onClick={() => set({ day: d })}
										aria-label={`${d}${t ? `, ${formatMinutes(t.total)}` : ""}${achieved ? ", all done" : ""}${dayTodos.length ? `, ${dayTodos.length} todo` : ""}`}
										aria-pressed={d === day}
										className={`relative flex aspect-square flex-col items-center justify-center rounded-xl ${
											inMonth ? "" : "opacity-30"
										} ${d === day ? "bg-fill-2" : ""}`}
									>
										{level > 0 && filterPreset && (
											<span
												className="absolute inset-0 rounded-xl"
												style={{ background: filterPreset.color, opacity: level * 0.22 }}
											/>
										)}
										<span
											className={`relative grid size-7 place-items-center rounded-full text-sm tabular-nums ${
												d === today
													? "bg-accent font-bold text-white"
													: achieved
														? "bg-accent/18 font-semibold text-accent"
														: ""
											}`}
										>
											{Number(d.slice(8))}
										</span>
										<span className="relative mt-0.5 flex h-2 items-center gap-0.5">
											{!filterPreset &&
												t?.colors
													.slice(0, 3)
													.map((c) => (
														<span
															key={c}
															className="size-1.5 rounded-full"
															style={{ background: c }}
														/>
													))}
											{dayTodos.length > 0 && (
												<span
													className={`grid size-2 place-items-center rounded-[2px] border border-label-2 text-[6px] leading-none ${
														dayTodos.every((x) => x.done) ? "bg-label-2" : ""
													}`}
												/>
											)}
										</span>
									</button>
								);
							})}
						</div>
					</div>

					{day && (
						<section className="mt-6">
							<SectionTitle
								end={
									day <= today && (
										<button
											type="button"
											onClick={() => setAdding(true)}
											className="min-h-9 px-1 font-medium text-accent hover:opacity-70"
										>
											Add
										</button>
									)
								}
							>
								<span className="font-serif">{format(parseDate(day), "EEE d MMM")}</span>
								<span className="ml-2 text-sm font-normal text-label-2">
									{daySummary(dayEntries, false)}
								</span>
							</SectionTitle>
							<EntryList entries={dayEntries} empty="Nothing logged." />
							<AddEntrySheet
								open={adding}
								onClose={() => setAdding(false)}
								date={day}
								groupId={scope === ALL ? undefined : scope}
							/>
						</section>
					)}

					{day && todoGroup && (
						<div className="mt-6">
							<TodoList groupId={todoGroup} today={today} date={day} />
						</div>
					)}

					<section className="mt-6">
						<SectionTitle>This month</SectionTitle>
						<div className="rounded-2xl bg-cell px-4 py-3">
							{monthFacts.length === 0 ? (
								<p className="text-label-2">Nothing logged yet.</p>
							) : (
								<>
									<p className="mb-2 text-sm text-label-2">
										{monthEntries?.length} {monthEntries?.length === 1 ? "entry" : "entries"} on{" "}
										{monthDays === 1 ? "1 day" : `${monthDays} days`}
									</p>
									<ul className="space-y-1.5">
										{monthFacts.map((f) => {
											const p = presets?.get(f.presetId);
											return (
												<li key={f.presetId} className="flex items-center gap-2.5">
													<Badge
														icon={p?.icon ?? ""}
														name={f.text}
														color={p?.color ?? "#7a7068"}
														className="size-7 text-sm"
													/>
													<span className="tabular-nums">{f.text}</span>
												</li>
											);
										})}
									</ul>
								</>
							)}
						</div>
					</section>

					<OnThisDay today={today} />
				</>
			)}
		</>
	);
}

/** Entries from 1 week / 1 month / 1 year ago; hidden when all three are empty. */
function OnThisDay({ today }: { today: string }) {
	const days = onThisDay(today);
	const presets = usePresetMap();
	const hits = [useEntriesOn(days[0].date), useEntriesOn(days[1].date), useEntriesOn(days[2].date)];
	const navigate = useNavigate({ from: Route.fullPath });
	if (!hits.some((h) => h?.length)) return null;
	return (
		<section className="mt-6">
			<SectionTitle>On this day</SectionTitle>
			<ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-cell">
				{days.map((d, i) =>
					hits[i]?.length ? (
						<li key={d.date}>
							<button
								type="button"
								onClick={() =>
									navigate({ search: (s) => ({ ...s, month: d.date.slice(0, 7), day: d.date }) })
								}
								className="block w-full px-4 py-2.5 text-left"
							>
								<span className="block text-xs text-label-2">
									{d.label} · {format(parseDate(d.date), "EEE d MMM")}
								</span>
								<span className="block truncate">
									{hits[i]
										?.map((e) => `${presets?.get(e.presetId)?.icon ?? ""} ${e.name}`.trim())
										.join("   ")}
								</span>
							</button>
						</li>
					) : null,
				)}
			</ul>
		</section>
	);
}
