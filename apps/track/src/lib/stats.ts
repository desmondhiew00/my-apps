import { startOfWeek, subMonths, subWeeks, subYears } from "date-fns";
import type { Entry, Preset } from "../../shared/schema";
import { formatMinutes, parseDate, toDateStr, weekdayOf } from "./dates";

export type DayTotal = { total: number; colors: string[] };

/** Per-date totals plus the distinct activity colours logged that day (for calendar dots). */
export function totalsByDate(entries: Entry[]) {
	const out = new Map<string, DayTotal>();
	for (const e of entries) {
		const d = out.get(e.date) ?? { total: 0, colors: [] };
		d.total += e.minutes;
		if (!d.colors.includes(e.color)) d.colors.push(e.color);
		out.set(e.date, d);
	}
	return out;
}

/** 0 (none) to 4 (busiest), relative to the max in view. */
export const intensity = (minutes: number, max: number) =>
	minutes <= 0 || max <= 0 ? 0 : Math.min(4, Math.ceil((minutes / max) * 4));

export type Period = "week" | "month" | "year" | "all";

/** Inclusive [from, to] date strings for a period ending today. Weeks start Monday. */
export function periodRange(period: Period, today: string): [string, string] {
	const d = parseDate(today);
	const from =
		period === "week"
			? toDateStr(startOfWeek(d, { weekStartsOn: 1 }))
			: period === "month"
				? `${today.slice(0, 7)}-01`
				: period === "year"
					? `${today.slice(0, 4)}-01-01`
					: "0000-01-01";
	return [from, today];
}

export type ActivityStat = {
	presetId: string;
	total: number;
	/** Number of entries; the headline figure for activities logged without duration. */
	count: number;
	days: number;
	avgPerDay: number;
};

/** Per-activity totals, entry count, distinct days logged and average per logged day; busiest first. */
export function activityStats(entries: Entry[]): ActivityStat[] {
	const by = new Map<string, { total: number; count: number; days: Set<string> }>();
	for (const e of entries) {
		const s = by.get(e.presetId) ?? { total: 0, count: 0, days: new Set<string>() };
		s.total += e.minutes;
		s.count++;
		s.days.add(e.date);
		by.set(e.presetId, s);
	}
	return [...by]
		.map(([presetId, s]) => ({
			presetId,
			total: s.total,
			count: s.count,
			days: s.days.size,
			avgPerDay: Math.round(s.total / s.days.size),
		}))
		.sort((a, b) => b.total - a.total || b.count - a.count);
}

/** Minutes per Monday-start week for the `weeks` weeks ending with the week of `today`. */
export function weeklyMinutes(entries: Entry[], today: string, weeks = 12) {
	const lastWeek = startOfWeek(parseDate(today), { weekStartsOn: 1 });
	const buckets = Array.from({ length: weeks }, (_, i) => ({
		weekStart: toDateStr(subWeeks(lastWeek, weeks - 1 - i)),
		minutes: 0,
	}));
	const index = new Map(buckets.map((b, i) => [b.weekStart, i]));
	for (const e of entries) {
		const i = index.get(toDateStr(startOfWeek(parseDate(e.date), { weekStartsOn: 1 })));
		if (i !== undefined) buckets[i].minutes += e.minutes;
	}
	return buckets;
}

/**
 * A day is achieved when at least one preset was scheduled for it and every scheduled one has an
 * entry. Uses presets as they are now; presets created after the day don't count against it.
 */
export function isAchieved(date: string, presets: Preset[], entries: Entry[]) {
	const wd = weekdayOf(date);
	const due = presets.filter(
		(p) =>
			!p.deleted && !p.archived && p.days.includes(wd) && toDateStr(new Date(p.createdAt)) <= date,
	);
	const logged = new Set(
		entries.filter((e) => e.date === date && !e.deleted).map((e) => e.presetId),
	);
	return due.length > 0 && due.every((p) => logged.has(p.id));
}

/** Plain facts per activity, most logged first: "Run ×12 · 42 km · 6h". Never misses. */
export function facts(entries: Entry[], unitOf: (presetId: string) => string = () => "") {
	const by = new Map<string, Entry[]>();
	for (const e of entries) by.set(e.presetId, [...(by.get(e.presetId) ?? []), e]);
	return [...by.values()]
		.sort((a, b) => b.length - a.length || a[0].name.localeCompare(b[0].name))
		.map((items) => {
			const { presetId, name } = items[items.length - 1];
			const parts = [`${name} ×${items.length}`];
			const value = items.reduce((s, e) => s + (e.value ?? 0), 0);
			const unit = unitOf(presetId);
			if (value > 0 && unit) parts.push(`${formatNumber(value)} ${unit}`);
			const minutes = items.reduce((s, e) => s + e.minutes, 0);
			if (minutes > 0) parts.push(formatMinutes(minutes));
			return { presetId, text: parts.join(" · ") };
		});
}

/** Up to 2 decimals, no trailing zeros: 5 → "5", 5.25 → "5.25". */
export const formatNumber = (n: number) => String(Math.round(n * 100) / 100);

/** "On this day": the same date 1 week, 1 month and 1 year before `today`. */
export function onThisDay(today: string) {
	const d = parseDate(today);
	return [
		{ label: "1 week ago", date: toDateStr(subWeeks(d, 1)) },
		{ label: "1 month ago", date: toDateStr(subMonths(d, 1)) },
		{ label: "1 year ago", date: toDateStr(subYears(d, 1)) },
	];
}
