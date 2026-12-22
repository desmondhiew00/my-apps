import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { subWeeks } from "date-fns";
import { BarChart } from "../../components/BarChart";
import { ALL, GroupSwitcher } from "../../components/GroupSwitcher";
import { DateField } from "../../components/Pickers";
import { formatMinutes, parseDate, toDateStr, todayStr } from "../../lib/dates";
import { useActiveGroup, useEntriesBetween, usePresetMap } from "../../lib/queries";
import { activityStats, type Period, periodRange, weeklyMinutes } from "../../lib/stats";

type Metric = "time" | "count";
type Search = {
	period?: Period | "custom";
	group?: string;
	preset?: string;
	metric?: Metric;
	/** Custom range, YYYY-MM-DD inclusive. */
	from?: string;
	to?: string;
};
const PERIODS: { id: Period | "custom"; label: string }[] = [
	{ id: "week", label: "Week" },
	{ id: "month", label: "Month" },
	{ id: "year", label: "Year" },
	{ id: "all", label: "All" },
	{ id: "custom", label: "Custom" },
];
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const METRICS: { id: Metric; label: string }[] = [
	{ id: "time", label: "Duration" },
	{ id: "count", label: "Times" },
];
const WEEKS = 12;

export const Route = createFileRoute("/_app/stats")({
	validateSearch: (s: Record<string, unknown>): Search => ({
		period: PERIODS.some((p) => p.id === s.period) ? (s.period as Period) : undefined,
		group: typeof s.group === "string" ? s.group : undefined,
		preset: typeof s.preset === "string" ? s.preset : undefined,
		metric: s.metric === "count" ? "count" : undefined,
		from: isDate(s.from) ? s.from : undefined,
		to: isDate(s.to) ? s.to : undefined,
	}),
	component: Stats,
});

function Stats() {
	const search = Route.useSearch();
	const navigate = useNavigate({ from: Route.fullPath });
	const set = (patch: Search) => navigate({ search: (s) => ({ ...s, ...patch }), replace: true });

	const today = todayStr();
	const period = search.period ?? "week";
	const byCount = search.metric === "count";
	const active = useActiveGroup();
	const scope = search.group ?? active?.id ?? ALL;
	const presets = usePresetMap();

	const [from, to] =
		period === "custom"
			? ([search.from ?? today, search.to ?? today].sort() as [string, string])
			: periodRange(period, today);
	// One query covers both the period cards and the 12-week chart ending at `to`.
	const chartFrom = toDateStr(subWeeks(parseDate(to), WEEKS));
	const all = useEntriesBetween(from < chartFrom ? from : chartFrom, to)?.filter(
		(e) => scope === ALL || presets?.get(e.presetId)?.groupId === scope,
	);
	const inPeriod = all?.filter((e) => e.date >= from) ?? [];
	const stats = activityStats(inPeriod);
	if (byCount) stats.sort((a, b) => b.count - a.count);
	const total = stats.reduce((s, a) => s + a.total, 0);

	const selected =
		search.preset && stats.some((s) => s.presetId === search.preset)
			? search.preset
			: stats[0]?.presetId;
	const selectedPreset = selected ? presets?.get(selected) : undefined;
	// Times view, or activities logged without duration, chart entry counts.
	const countOnly = byCount || stats.find((s) => s.presetId === selected)?.total === 0;
	const weekly = selected
		? weeklyMinutes(
				all
					?.filter((e) => e.presetId === selected)
					.map((e) => (countOnly ? { ...e, minutes: 1 } : e)) ?? [],
				to,
				WEEKS,
			)
		: [];

	return (
		<>
			<header className="mb-4">
				<p className="text-sm font-semibold tracking-wide text-accent uppercase">
					Total · {PERIODS.find((p) => p.id === period)?.label}
				</p>
				<h1 className="font-serif text-[34px] leading-tight font-bold tabular-nums">
					{byCount ? `×${inPeriod.length}` : formatMinutes(total)}
				</h1>
				<p className="text-sm text-label-2">Totals and trends only. No goals, no misses.</p>
			</header>

			<div className="mb-3 grid grid-cols-5 rounded-xl bg-fill p-0.5" role="tablist">
				{PERIODS.map((p) => (
					<button
						key={p.id}
						type="button"
						role="tab"
						aria-selected={p.id === period}
						// Custom starts from the range currently shown.
						onClick={() =>
							set(
								p.id === "custom"
									? {
											period: p.id,
											from: period === "all" ? `${today.slice(0, 4)}-01-01` : from,
											to,
										}
									: { period: p.id },
							)
						}
						className={`min-h-9 rounded-[10px] text-sm ${p.id === period ? "bg-cell font-semibold shadow-sm" : "text-label-2"}`}
					>
						{p.label}
					</button>
				))}
			</div>

			{period === "custom" && (
				<div className="mb-3 flex min-h-11 items-center justify-between rounded-2xl bg-cell px-4">
					<DateField value={from} max={to} onChange={(from) => set({ from })} ariaLabel="From" />
					<span className="text-label-2">–</span>
					<DateField
						value={to}
						min={from}
						max={today}
						onChange={(to) => set({ to })}
						ariaLabel="To"
					/>
				</div>
			)}

			<div className="mb-3 grid grid-cols-2 rounded-xl bg-fill p-0.5" role="tablist">
				{METRICS.map((m) => {
					const on = m.id === (search.metric ?? "time");
					return (
						<button
							key={m.id}
							type="button"
							role="tab"
							aria-selected={on}
							onClick={() => set({ metric: m.id === "count" ? "count" : undefined })}
							className={`min-h-9 rounded-[10px] text-sm ${on ? "bg-cell font-semibold shadow-sm" : "text-label-2"}`}
						>
							{m.label}
						</button>
					);
				})}
			</div>

			<GroupSwitcher
				allowAll
				value={scope}
				onChange={(g) => set({ group: g, preset: undefined })}
			/>

			{all === undefined ? null : stats.length === 0 ? (
				<p className="mt-6 rounded-2xl bg-cell p-4 text-label-2">Nothing logged in this period.</p>
			) : (
				<>
					{selectedPreset && (
						<section className="mt-4 overflow-hidden rounded-2xl bg-cell">
							<h2 className="px-4 pt-3 font-serif font-semibold">
								{`${selectedPreset.icon} ${selectedPreset.name}`} · last 12 weeks
							</h2>
							<BarChart data={weekly} color={selectedPreset.color} count={countOnly} />
						</section>
					)}

					<ul className="mt-4 grid gap-2 sm:grid-cols-2">
						{stats.map((s) => {
							const p = presets?.get(s.presetId);
							const isSel = s.presetId === selected;
							return (
								<li key={s.presetId}>
									<button
										type="button"
										onClick={() => set({ preset: s.presetId })}
										aria-pressed={isSel}
										className="flex w-full items-center gap-3 rounded-2xl bg-cell px-3 py-2.5 text-left transition-colors"
										style={
											isSel && p
												? {
														background: `color-mix(in srgb, ${p.color} 16%, var(--color-cell))`,
														boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${p.color} 55%, transparent)`,
													}
												: undefined
										}
									>
										<span
											className="grid size-9 shrink-0 place-items-center rounded-full text-lg"
											style={{
												background: `color-mix(in srgb, ${p?.color ?? "gray"} 18%, transparent)`,
											}}
										>
											{p?.icon || (
												<span className="size-2.5 rounded-full" style={{ background: p?.color }} />
											)}
										</span>
										<span className="min-w-0 flex-1">
											<span className="flex items-baseline justify-between gap-2">
												<span className="truncate font-medium">
													{p?.name ?? "Deleted activity"}
												</span>
												<span className="font-semibold tabular-nums">
													{byCount || !s.total ? `×${s.count}` : formatMinutes(s.total)}
												</span>
											</span>
											<span className="block truncate text-xs text-label-2">
												{s.total > 0 &&
													(byCount ? `${formatMinutes(s.total)} · ` : `×${s.count} · `)}
												{s.days} {s.days === 1 ? "day" : "days"}
												{s.total > 0 && ` · avg ${formatMinutes(s.avgPerDay)}/day`}
											</span>
										</span>
									</button>
								</li>
							);
						})}
					</ul>
				</>
			)}
		</>
	);
}
