import type { Entry } from "../../shared/schema";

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
