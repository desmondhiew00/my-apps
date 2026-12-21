import {
	addMonths,
	eachDayOfInterval,
	endOfMonth,
	endOfWeek,
	format,
	parseISO,
	startOfWeek,
} from "date-fns";

/** Entries store device-local calendar dates as YYYY-MM-DD. */
export const toDateStr = (d: Date) => format(d, "yyyy-MM-dd");
export const todayStr = () => toDateStr(new Date());
export const parseDate = (s: string) => parseISO(s);
/** 0=Sun..6=Sat, matching Preset.days. */
export const weekdayOf = (s: string) => parseDate(s).getDay();

/** 0 → "0m", 45 → "45m", 750 → "12h 30m", 120 → "2h". */
export function formatMinutes(min: number) {
	const h = Math.floor(min / 60);
	const m = min % 60;
	if (!h) return `${m}m`;
	return m ? `${h}h ${m}m` : `${h}h`;
}

/** Days shown for a month view: whole Monday-start weeks covering the month. */
export function monthGrid(month: string /* YYYY-MM */) {
	const first = parseDate(`${month}-01`);
	return eachDayOfInterval({
		start: startOfWeek(first, { weekStartsOn: 1 }),
		end: endOfWeek(endOfMonth(first), { weekStartsOn: 1 }),
	}).map(toDateStr);
}

export const shiftMonth = (month: string, by: number) =>
	format(addMonths(parseDate(`${month}-01`), by), "yyyy-MM");
