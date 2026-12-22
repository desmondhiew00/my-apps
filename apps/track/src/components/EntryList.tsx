import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import type { Entry } from "../../shared/schema";
import { formatMinutes, minutesBetween, parseDate, todayStr } from "../lib/dates";
import { update } from "../lib/db";
import { usePresetMap } from "../lib/queries";
import { taskCounts } from "../lib/tasks";

/** Logged entries; tap opens the entry (checklist, duration, delete). */
export function EntryList({ entries, empty }: { entries: Entry[] | undefined; empty: string }) {
	const presets = usePresetMap();
	if (!entries) return null;
	if (!entries.length) return <p className="rounded-xl bg-cell p-4 text-label-2">{empty}</p>;
	return (
		<ul className="divide-y divide-separator overflow-hidden rounded-xl bg-cell">
			{entries.map((e) => {
				const t = taskCounts(e.note);
				const icon = presets?.get(e.presetId)?.icon ?? "";
				// Started today with no end yet: one tap stamps the end time.
				const running = e.timeFrom && !e.timeTo && e.date === todayStr();
				return (
					<li key={e.id} className="flex items-center">
						<Link
							to="/entries/$entryId"
							params={{ entryId: e.id }}
							className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-4"
						>
							<span className="size-3 shrink-0 rounded-full" style={{ background: e.color }} />
							<span className="min-w-0 flex-1">
								<span className="block truncate">{`${icon} ${e.name}`.trim()}</span>
								<span className="block truncate text-xs text-label-2 tabular-nums">
									{format(parseDate(e.date), "EEE d MMM")} ·{" "}
									{e.timeFrom
										? `${e.timeFrom}${e.timeTo ? `–${e.timeTo}` : running ? "–now" : ""}`
										: `logged ${format(e.createdAt, "HH:mm")}`}
								</span>
								{!t.total && e.note.trim() && (
									<span className="block truncate text-xs text-label-2">
										{e.note.split("\n")[0]}
									</span>
								)}
							</span>
							{t.total > 0 && (
								<span
									className={`rounded-full px-2 text-xs tabular-nums ${
										t.done === t.total ? "bg-[#34c759] text-white" : "bg-bg text-label-2"
									}`}
								>
									{t.done}/{t.total}
								</span>
							)}
							{e.minutes > 0 && (
								<span className="text-label-2 tabular-nums">{formatMinutes(e.minutes)}</span>
							)}
						</Link>
						{running && (
							<button
								type="button"
								onClick={() => {
									const timeTo = format(new Date(), "HH:mm");
									update("entries", e.id, {
										timeTo,
										minutes: minutesBetween(e.timeFrom ?? "", timeTo),
									});
								}}
								className="mr-3 min-h-9 shrink-0 cursor-pointer rounded-full bg-accent px-3 text-sm font-semibold text-white"
							>
								End
							</button>
						)}
					</li>
				);
			})}
		</ul>
	);
}
