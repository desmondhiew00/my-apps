import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import type { Entry } from "../../shared/schema";
import { endEntry, isRunning } from "../lib/actions";
import { formatMinutes, parseDate } from "../lib/dates";
import { usePresetMap } from "../lib/queries";
import { formatNumber } from "../lib/stats";
import { notePreview } from "../lib/tasks";
import { Badge } from "./ui";

/** Logged entries; tap opens the entry (checklist, duration, delete). */
export function EntryList({
	entries,
	empty,
	showDate = false,
}: {
	entries: Entry[] | undefined;
	empty: string;
	/** Prefix the time with the day (search results). */
	showDate?: boolean;
}) {
	const presets = usePresetMap();
	if (!entries) return null;
	if (!entries.length) return <p className="rounded-2xl bg-cell p-4 text-label-2">{empty}</p>;
	return (
		<ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-cell">
			{entries.map((e) => {
				const preview = notePreview(e.note);
				const p = presets?.get(e.presetId);
				const running = isRunning(e);
				const details = [
					e.value && p?.unit ? `${formatNumber(e.value)} ${p.unit}` : "",
					running ? "running" : e.minutes ? formatMinutes(e.minutes) : "",
				]
					.filter(Boolean)
					.join(" · ");
				const when = e.timeFrom
					? `${e.timeFrom}${e.timeTo ? `–${e.timeTo}` : ""}`
					: format(e.createdAt, "HH:mm");
				return (
					// Whole row tints on hover (End included); the link opts out of the global tint.
					<li key={e.id} className="flex items-center transition-colors hover:bg-fill">
						<Link
							to="/entries/$entryId"
							params={{ entryId: e.id }}
							className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2 hover:bg-transparent"
						>
							<Badge
								icon={p?.icon ?? ""}
								name={e.name}
								color={e.color}
								className="size-9 text-lg"
							/>
							<span className="min-w-0 flex-1">
								<span className="block truncate font-medium">{e.name}</span>
								{preview && (
									<span className="block truncate text-xs text-label-2 tabular-nums">
										{preview}
									</span>
								)}
							</span>
							<span className="shrink-0 text-right">
								{details && (
									<span className="block text-sm font-medium tabular-nums">{details}</span>
								)}
								<span className="block text-xs text-label-2 tabular-nums">
									{showDate ? `${format(parseDate(e.date), "d MMM yyyy")} · ` : ""}
									{when}
								</span>
							</span>
						</Link>
						{running && (
							<button
								type="button"
								onClick={() => endEntry(e)}
								className="mr-3 min-h-9 shrink-0 rounded-full bg-accent px-3 text-sm font-semibold text-white"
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
