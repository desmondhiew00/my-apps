import { format, parseISO } from "date-fns";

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
