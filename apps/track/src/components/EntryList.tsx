import { Link } from "@tanstack/react-router";
import type { Entry } from "../../shared/schema";
import { formatMinutes } from "../lib/dates";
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
				return (
					<li key={e.id}>
						<Link
							to="/entries/$entryId"
							params={{ entryId: e.id }}
							className="flex min-h-12 items-center gap-3 px-4"
						>
							<span className="size-3 shrink-0 rounded-full" style={{ background: e.color }} />
							<span className="min-w-0 flex-1">
								<span className="block truncate">{`${icon} ${e.name}`.trim()}</span>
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
							<span className="text-right text-label-2 tabular-nums">
								{e.minutes > 0 && <span className="block">{formatMinutes(e.minutes)}</span>}
								{e.timeFrom && (
									<span className="block text-xs">
										{e.timeFrom}
										{e.timeTo && `–${e.timeTo}`}
									</span>
								)}
							</span>
						</Link>
					</li>
				);
			})}
		</ul>
	);
}
