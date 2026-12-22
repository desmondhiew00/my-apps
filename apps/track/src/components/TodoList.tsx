import { addDays, format } from "date-fns";
import { useEffect, useState } from "react";
import type { Todo } from "../../shared/schema";
import { addTodo, mapsUrl, moveUnfinished, toggleTodo } from "../lib/actions";
import { parseDate, toDateStr } from "../lib/dates";
import { remove, update } from "../lib/db";
import { usePresetMap, usePresets, useTodos, useUnfinishedBefore } from "../lib/queries";
import { Sheet } from "./Sheet";
import { inputClass } from "./ui";

/**
 * Day plan for one group: Today, or Tomorrow for planning the night before.
 * With `date` set (calendar), shows that day only.
 */
export function TodoList({
	groupId,
	today,
	date: fixedDate,
}: {
	groupId: string;
	today: string;
	date?: string;
}) {
	const [tomorrow, setTomorrow] = useState(false);
	const date = fixedDate ?? (tomorrow ? toDateStr(addDays(parseDate(today), 1)) : today);
	const [editing, setEditing] = useState<Todo | null>(null);
	const todos = useTodos(groupId, date);
	const leftover = useUnfinishedBefore(groupId, date);
	const presets = usePresets(groupId)?.filter((p) => !p.archived);
	const presetMap = usePresetMap();
	const [text, setText] = useState("");
	const [presetId, setPresetId] = useState("");

	const add = async () => {
		if (!text.trim()) return;
		await addTodo(groupId, date, text.trim(), presetId);
		setText("");
		setPresetId("");
	};

	const tab = (on: boolean) =>
		`min-h-7 cursor-pointer rounded-md px-2.5 transition-colors ${on ? "bg-cell font-semibold text-label shadow-sm" : "text-label-2"}`;

	return (
		<section className="mb-6">
			<div className="mb-1 flex items-center justify-between px-4">
				<h2 className="text-xs text-label-2 uppercase">Todo</h2>
				{!fixedDate && (
					<div className="flex rounded-lg bg-fill p-0.5 text-xs">
						<button type="button" className={tab(!tomorrow)} onClick={() => setTomorrow(false)}>
							Today
						</button>
						<button type="button" className={tab(tomorrow)} onClick={() => setTomorrow(true)}>
							Tomorrow
						</button>
					</div>
				)}
			</div>
			<ul className="divide-y divide-separator overflow-hidden rounded-xl bg-cell">
				{todos?.map((t) => {
					const p = t.presetId ? presetMap?.get(t.presetId) : undefined;
					return (
						<li key={t.id} className="flex min-h-12 items-center">
							<button
								type="button"
								onClick={() => toggleTodo(t)}
								aria-label={t.done ? `Uncheck ${t.text}` : `Check ${t.text}`}
								aria-pressed={!!t.done}
								className="grid min-h-12 shrink-0 cursor-pointer place-items-center pr-3 pl-4"
							>
								<span
									className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
										t.done ? "border-[#34c759] bg-[#34c759] text-white" : "border-label-2"
									}`}
								>
									{!!t.done && (
										<svg
											viewBox="0 0 24 24"
											className="size-3.5"
											fill="none"
											stroke="currentColor"
											strokeWidth={3}
											strokeLinecap="round"
											strokeLinejoin="round"
											aria-hidden
										>
											<path d="m5 12 5 5L20 7" />
										</svg>
									)}
								</span>
							</button>
							<button
								type="button"
								onClick={() => setEditing(t)}
								aria-label={`Edit ${t.text}`}
								className="min-h-12 min-w-0 flex-1 cursor-pointer py-1.5 text-left"
							>
								<span className={`block truncate ${t.done ? "text-label-2 line-through" : ""}`}>
									{t.text}
								</span>
								{p && (
									<span className="block truncate text-xs text-label-2">
										{t.done ? "logged" : "logs"} {`${p.icon} ${p.name}`.trim()}
										{p.defaultMin ? ` · ${p.defaultMin}m` : ""}
									</span>
								)}
								{t.note && <span className="block truncate text-xs text-label-2">{t.note}</span>}
							</button>
							{t.place && (
								<a
									href={mapsUrl(t.place)}
									target="_blank"
									rel="noreferrer"
									aria-label={`Open ${t.place} in Google Maps`}
									className="grid size-11 shrink-0 place-items-center transition-opacity hover:opacity-60"
								>
									📍
								</a>
							)}
							<button
								type="button"
								onClick={() => remove("todos", t.id)}
								aria-label={`Delete ${t.text}`}
								className="grid size-11 shrink-0 cursor-pointer place-items-center text-label-2 transition-colors hover:text-danger"
							>
								×
							</button>
						</li>
					);
				})}
				<li>
					<form
						className="flex items-center"
						onSubmit={(e) => {
							e.preventDefault();
							add();
						}}
					>
						<input
							value={text}
							onChange={(e) => setText(e.target.value)}
							maxLength={500}
							placeholder={tomorrow ? "Plan for tomorrow…" : "Add todo…"}
							aria-label="New todo"
							className={inputClass}
						/>
						{text.trim() && (
							<>
								<select
									value={presetId}
									onChange={(e) => setPresetId(e.target.value)}
									aria-label="Log as activity"
									className="max-w-32 min-h-11 shrink-0 cursor-pointer bg-transparent text-sm text-label-2 outline-none"
								>
									<option value="">No activity</option>
									{presets?.map((p) => (
										<option key={p.id} value={p.id}>
											{`${p.icon} ${p.name}`.trim()}
										</option>
									))}
								</select>
								<button
									type="submit"
									className="min-h-11 shrink-0 cursor-pointer px-4 text-accent transition-opacity hover:opacity-60"
								>
									Add
								</button>
							</>
						)}
					</form>
				</li>
			</ul>
			{leftover > 0 && date >= today && (
				<button
					type="button"
					onClick={() => moveUnfinished(groupId, date)}
					className="mt-1 min-h-8 cursor-pointer px-4 text-sm text-accent transition-opacity hover:opacity-60"
				>
					Move {leftover} unfinished from earlier days here
				</button>
			)}
			<TodoSheet todo={editing} onClose={() => setEditing(null)} />
		</section>
	);
}

/** Edits text, note and place; shares to the iOS share sheet (Apple Reminders lives there). */
function TodoSheet({ todo, onClose }: { todo: Todo | null; onClose: () => void }) {
	const [text, setText] = useState("");
	const [note, setNote] = useState("");
	const [place, setPlace] = useState("");
	useEffect(() => {
		if (!todo) return;
		setText(todo.text);
		setNote(todo.note ?? "");
		setPlace(todo.place ?? "");
	}, [todo]);

	const save = async () => {
		if (todo && text.trim())
			await update("todos", todo.id, { text: text.trim(), note, place: place.trim() });
		onClose();
	};
	const share = () =>
		navigator
			.share({
				title: text,
				text: [
					text,
					`Due ${format(parseDate(todo?.date ?? ""), "EEE d MMM")}`,
					note,
					place && mapsUrl(place.trim()),
				]
					.filter(Boolean)
					.join("\n"),
			})
			.catch(() => {}); // user cancelled

	const field = "rounded-xl bg-cell";
	return (
		<Sheet open={todo !== null} onClose={onClose} title="Todo">
			<div className={`mt-2 ${field}`}>
				<input
					value={text}
					onChange={(e) => setText(e.target.value)}
					maxLength={500}
					aria-label="Todo"
					className={inputClass}
				/>
			</div>
			<textarea
				value={note}
				onChange={(e) => setNote(e.target.value)}
				maxLength={20_000}
				rows={4}
				placeholder="Note"
				aria-label="Note"
				className={`mt-4 block w-full p-4 text-label outline-none ${field}`}
			/>
			<div className={`mt-4 flex items-center ${field}`}>
				<input
					value={place}
					onChange={(e) => setPlace(e.target.value)}
					maxLength={2000}
					placeholder="Place or Google Maps link"
					aria-label="Place"
					className={inputClass}
				/>
				{place.trim() && (
					<a
						href={mapsUrl(place.trim())}
						target="_blank"
						rel="noreferrer"
						className="min-h-11 shrink-0 content-center px-4 text-accent transition-opacity hover:opacity-60"
					>
						Open
					</a>
				)}
			</div>
			{"share" in navigator && (
				<button
					type="button"
					onClick={share}
					className={`mt-4 min-h-11 w-full px-4 text-left text-accent ${field}`}
				>
					Share to Reminders…
				</button>
			)}
			<div className="mt-4 flex gap-3">
				<button type="button" onClick={onClose} className="min-h-12 flex-1 rounded-xl bg-cell">
					Cancel
				</button>
				<button
					type="button"
					onClick={save}
					className="min-h-12 flex-[2] rounded-xl bg-accent font-semibold text-white"
				>
					Save
				</button>
			</div>
		</Sheet>
	);
}
