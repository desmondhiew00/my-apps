import { addDays } from "date-fns";
import { useState } from "react";
import { addTodo, moveUnfinished, toggleTodo } from "../lib/actions";
import { parseDate, toDateStr } from "../lib/dates";
import { remove } from "../lib/db";
import { usePresetMap, usePresets, useTodos, useUnfinishedBefore } from "../lib/queries";
import { inputClass } from "./ui";

/** Day plan for one group: Today, or Tomorrow for planning the night before. */
export function TodoList({ groupId, today }: { groupId: string; today: string }) {
	const [tomorrow, setTomorrow] = useState(false);
	const date = tomorrow ? toDateStr(addDays(parseDate(today), 1)) : today;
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
				<div className="flex rounded-lg bg-fill p-0.5 text-xs">
					<button type="button" className={tab(!tomorrow)} onClick={() => setTomorrow(false)}>
						Today
					</button>
					<button type="button" className={tab(tomorrow)} onClick={() => setTomorrow(true)}>
						Tomorrow
					</button>
				</div>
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
								className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 pl-4 text-left"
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
								<span className="min-w-0 flex-1">
									<span className={`block truncate ${t.done ? "text-label-2 line-through" : ""}`}>
										{t.text}
									</span>
									{p && (
										<span className="block truncate text-xs text-label-2">
											{t.done ? "logged" : "logs"} {`${p.icon} ${p.name}`.trim()}
											{p.defaultMin ? ` · ${p.defaultMin}m` : ""}
										</span>
									)}
								</span>
							</button>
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
			{leftover > 0 && (
				<button
					type="button"
					onClick={() => moveUnfinished(groupId, date)}
					className="mt-1 min-h-8 cursor-pointer px-4 text-sm text-accent transition-opacity hover:opacity-60"
				>
					Move {leftover} unfinished from earlier days here
				</button>
			)}
		</section>
	);
}
