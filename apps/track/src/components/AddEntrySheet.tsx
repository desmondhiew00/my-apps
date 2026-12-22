import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import type { Preset } from "../../shared/schema";
import { createPreset } from "../lib/actions";
import { todayStr, weekdayOf } from "../lib/dates";
import { db, save } from "../lib/db";
import { taskCounts, uncheckAll } from "../lib/tasks";
import { DurationPicker, TimeRange } from "./DurationPicker";
import { Note } from "./Note";
import { DateField } from "./Pickers";
import { Sheet } from "./Sheet";
import { inputClass } from "./ui";

type Props = {
	open: boolean;
	onClose: () => void;
	/** Skip the picker and start with this preset. */
	presetId?: string;
	date?: string;
	/** Limit the picker to one group; undefined = all groups. */
	groupId?: string;
};

/** Presets loggable in a group: not archived/deleted, in a group that isn't archived/deleted. */
function useLoggablePresets(groupId: string | undefined, date: string) {
	return useLiveQuery(async () => {
		const groups = await db.groups.filter((g) => !g.deleted && !g.archived).toArray();
		const groupIds = new Set(groups.map((g) => g.id));
		const groupSort = new Map(groups.map((g) => [g.id, g.sort]));
		const presets = await db.presets
			.filter(
				(p) =>
					!p.deleted &&
					!p.archived &&
					groupIds.has(p.groupId) &&
					(!groupId || p.groupId === groupId),
			)
			.toArray();
		const wd = weekdayOf(date);
		const scheduled = (p: Preset) => (p.days.includes(wd) ? 0 : 1);
		return presets.sort(
			(a, b) =>
				scheduled(a) - scheduled(b) ||
				(groupSort.get(a.groupId) ?? 0) - (groupSort.get(b.groupId) ?? 0) ||
				a.sort - b.sort,
		);
	}, [groupId, date]);
}

export function AddEntrySheet({ open, onClose, presetId, date: initialDate, groupId }: Props) {
	const [date, setDate] = useState(initialDate ?? todayStr());
	const [preset, setPreset] = useState<Preset>();
	const [minutes, setMinutes] = useState(0);
	const [times, setTimes] = useState({ timeFrom: "", timeTo: "" });
	const [newName, setNewName] = useState("");
	const [note, setNote] = useState("");
	const [showNote, setShowNote] = useState(false);
	const presets = useLoggablePresets(groupId, date);

	const pick = (p: Preset, day = date) => {
		setPreset(p);
		setMinutes(p.defaultMin);
		// Stamp the log time when logging for today; clearable in the time row.
		setTimes({ timeFrom: day === todayStr() ? format(new Date(), "HH:mm") : "", timeTo: "" });
		setNote(uncheckAll(p.note));
	};

	/** Logs something without a preset: reuses a same-named one, else adds it to the group. */
	const pickNew = async () => {
		const name = newName.trim();
		if (!name) return;
		const existing = presets?.find((p) => p.name.toLowerCase() === name.toLowerCase());
		if (existing) return pick(existing);
		const gid =
			groupId ?? (await db.groups.filter((g) => !g.deleted && !g.archived).sortBy("sort"))[0]?.id;
		if (!gid) return alert("Add a group in Settings first.");
		pick(await createPreset(gid, { name, icon: "", defaultMin: 0 }));
	};

	// Reset each time the sheet opens.
	// biome-ignore lint/correctness/useExhaustiveDependencies: only on open
	useEffect(() => {
		if (!open) return;
		setDate(initialDate ?? todayStr());
		setShowNote(false);
		setNewName("");
		setPreset(undefined);
		if (presetId) db.presets.get(presetId).then((p) => p && pick(p, initialDate ?? todayStr()));
	}, [open]);

	const submit = async () => {
		if (!preset) return;
		const now = Date.now();
		await save("entries", {
			id: crypto.randomUUID(),
			presetId: preset.id,
			name: preset.name,
			color: preset.color,
			date,
			minutes,
			...times,
			note,
			deleted: 0,
			createdAt: now,
			updatedAt: now,
		});
		onClose();
	};

	const tasks = taskCounts(note);

	return (
		<Sheet
			open={open}
			onClose={onClose}
			title={preset ? `${preset.icon} ${preset.name}`.trim() : "Log activity"}
		>
			{!preset ? (
				<ul className="mt-2 divide-y divide-separator overflow-hidden rounded-xl bg-cell">
					<li>
						<form
							className="flex items-center"
							onSubmit={(e) => {
								e.preventDefault();
								pickNew();
							}}
						>
							<input
								value={newName}
								onChange={(e) => setNewName(e.target.value)}
								maxLength={50}
								placeholder="New activity…"
								aria-label="New activity name"
								className={inputClass}
							/>
							{newName.trim() && (
								<button
									type="submit"
									className="min-h-11 px-4 text-accent transition-opacity hover:opacity-60"
								>
									Log
								</button>
							)}
						</form>
					</li>
					{presets?.map((p) => (
						<li key={p.id}>
							<button
								type="button"
								onClick={() => pick(p)}
								className="flex min-h-12 w-full items-center gap-3 px-4 text-left"
							>
								<span className="size-3 shrink-0 rounded-full" style={{ background: p.color }} />
								<span className="flex-1 truncate">{`${p.icon} ${p.name}`.trim()}</span>
								<span className="text-sm text-label-2">
									{p.defaultMin ? `${p.defaultMin}m` : "count"}
								</span>
							</button>
						</li>
					))}
				</ul>
			) : (
				<>
					<div className="mt-2 overflow-hidden rounded-xl bg-cell">
						<DurationPicker value={minutes} onChange={setMinutes} />
						<div className="border-t border-separator">
							<TimeRange
								{...times}
								onChange={({ minutes: m, ...t }) => {
									setTimes(t);
									if (m !== undefined) setMinutes(m);
								}}
							/>
						</div>
					</div>

					<div className="mt-4 overflow-hidden rounded-xl bg-cell">
						<button
							type="button"
							onClick={() => setShowNote(!showNote)}
							className="flex min-h-11 w-full items-center justify-between px-4"
						>
							<span>{tasks.total ? `Checklist (${tasks.total})` : "Note"}</span>
							<span className="text-label-2">
								{showNote ? "Hide" : note.trim() ? "Show" : "Add"}
							</span>
						</button>
						{showNote && (
							<div className="border-t border-separator">
								<Note value={note} onChange={setNote} />
							</div>
						)}
					</div>

					<div className="mt-4 flex min-h-11 items-center justify-between rounded-xl bg-cell px-4">
						<span>Date</span>
						<DateField value={date} max={todayStr()} onChange={setDate} />
					</div>

					<div className="mt-4 flex gap-3">
						{!presetId && (
							<button
								type="button"
								onClick={() => setPreset(undefined)}
								className="min-h-12 flex-1 rounded-xl bg-cell"
							>
								Back
							</button>
						)}
						<button
							type="button"
							onClick={submit}
							className="min-h-12 flex-[2] rounded-xl bg-accent font-semibold text-white"
						>
							Save
						</button>
					</div>
				</>
			)}
		</Sheet>
	);
}
