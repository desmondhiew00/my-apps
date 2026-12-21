import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { subWeeks } from "date-fns";
import { BarChart } from "../../components/BarChart";
import { ALL, GroupSwitcher } from "../../components/GroupSwitcher";
import { formatMinutes, parseDate, toDateStr, todayStr } from "../../lib/dates";
import { useActiveGroup, useEntriesBetween, usePresetMap } from "../../lib/queries";
import { activityStats, type Period, periodRange, weeklyMinutes } from "../../lib/stats";

type Search = { period?: Period; group?: string; preset?: string };
const PERIODS: { id: Period; label: string }[] = [
	{ id: "week", label: "Week" },
	{ id: "month", label: "Month" },
	{ id: "year", label: "Year" },
	{ id: "all", label: "All time" },
];
const WEEKS = 12;

export const Route = createFileRoute("/_app/stats")({
	validateSearch: (s: Record<string, unknown>): Search => ({
		period: PERIODS.some((p) => p.id === s.period) ? (s.period as Period) : undefined,
		group: typeof s.group === "string" ? s.group : undefined,
		preset: typeof s.preset === "string" ? s.preset : undefined,
	}),
	component: Stats,
});

function Stats() {
	const search = Route.useSearch();
	const navigate = useNavigate({ from: Route.fullPath });
	const set = (patch: Search) => navigate({ search: (s) => ({ ...s, ...patch }), replace: true });

	const today = todayStr();
	const period = search.period ?? "week";
	const active = useActiveGroup();
	const scope = search.group ?? active?.id ?? ALL;
	const presets = usePresetMap();

	const [from] = periodRange(period, today);
	// One query covers both the period cards and the 12-week chart.
	const chartFrom = toDateStr(subWeeks(parseDate(today), WEEKS));
	const all = useEntriesBetween(from < chartFrom ? from : chartFrom, today)?.filter(
		(e) => scope === ALL || presets?.get(e.presetId)?.groupId === scope,
	);
	const inPeriod = all?.filter((e) => e.date >= from) ?? [];
	const stats = activityStats(inPeriod);
	const total = stats.reduce((s, a) => s + a.total, 0);

	const selected =
		search.preset && stats.some((s) => s.presetId === search.preset)
			? search.preset
			: stats[0]?.presetId;
	const selectedPreset = selected ? presets?.get(selected) : undefined;
	const weekly = selected
		? weeklyMinutes(all?.filter((e) => e.presetId === selected) ?? [], today, WEEKS)
		: [];

	return (
		<>
			<header className="mb-3 flex items-baseline justify-between">
				<h1 className="text-3xl font-bold">Stats</h1>
				<p className="text-xl font-semibold tabular-nums">{formatMinutes(total)}</p>
			</header>

			<div className="mb-3 grid grid-cols-4 rounded-lg bg-cell p-0.5" role="tablist">
				{PERIODS.map((p) => (
					<button
						key={p.id}
						type="button"
						role="tab"
						aria-selected={p.id === period}
						onClick={() => set({ period: p.id })}
						className={`min-h-9 rounded-md text-sm ${p.id === period ? "bg-accent font-semibold text-white" : ""}`}
					>
						{p.label}
					</button>
				))}
			</div>

			<GroupSwitcher
				allowAll
				value={scope}
				onChange={(g) => set({ group: g, preset: undefined })}
			/>

			{all === undefined ? null : stats.length === 0 ? (
				<p className="mt-6 rounded-xl bg-cell p-4 text-label-2">Nothing logged in this period.</p>
			) : (
				<>
					{selectedPreset && (
						<section className="mt-4 overflow-hidden rounded-xl bg-cell">
							<h2 className="px-4 pt-3 font-semibold">
								{`${selectedPreset.icon} ${selectedPreset.name}`} · last 12 weeks
							</h2>
							<BarChart data={weekly} color={selectedPreset.color} />
						</section>
					)}

					<ul className="mt-4 grid gap-3 sm:grid-cols-2">
						{stats.map((s) => {
							const p = presets?.get(s.presetId);
							const isSel = s.presetId === selected;
							return (
								<li key={s.presetId}>
									<button
										type="button"
										onClick={() => set({ preset: s.presetId })}
										aria-pressed={isSel}
										className={`relative w-full overflow-hidden rounded-xl bg-cell p-4 pl-5 text-left ${isSel ? "ring-2 ring-accent" : ""}`}
									>
										<span
											className="absolute inset-y-0 left-0 w-1.5"
											style={{ background: p?.color }}
										/>
										<span className="block font-semibold">{`${p?.icon ?? ""} ${p?.name ?? "Deleted activity"}`}</span>
										<span className="mt-1 block text-2xl font-semibold tabular-nums">
											{formatMinutes(s.total)}
										</span>
										<span className="text-sm text-label-2">
											{s.days} {s.days === 1 ? "day" : "days"} · avg {formatMinutes(s.avgPerDay)}
											/day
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
