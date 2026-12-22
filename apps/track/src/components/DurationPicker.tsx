import { useEffect, useState } from "react";
import { formatMinutes, minutesBetween } from "../lib/dates";
import { TimeField } from "./Pickers";

const CHIPS = [0, 10, 15, 20, 30, 45, 60, 90];
const clamp = (n: number) => Math.min(1440, Math.max(0, Math.round(n)));

/** SVG, not a "−"/"+" glyph: font metrics push text off-centre. */
const Sign = ({ d }: { d: string }) => (
	<svg
		viewBox="0 0 24 24"
		className="size-6"
		stroke="currentColor"
		strokeWidth={2.2}
		strokeLinecap="round"
		aria-hidden
	>
		<path d={d} />
	</svg>
);

export function DurationPicker({
	value,
	onChange,
}: {
	value: number;
	onChange: (min: number) => void;
}) {
	const step = "grid size-12 place-items-center rounded-full bg-accent/12 text-accent";
	return (
		<div className="p-4">
			<div className="flex items-center justify-between">
				<button
					type="button"
					className={step}
					onClick={() => onChange(clamp(value - 5))}
					aria-label="Minus 5 minutes"
				>
					<Sign d="M5 12h14" />
				</button>
				<label className="flex flex-col items-center">
					<input
						type="number"
						inputMode="numeric"
						min={0}
						max={1440}
						value={value}
						onChange={(e) => onChange(clamp(Number(e.target.value) || 0))}
						className="w-32 bg-transparent text-center font-serif text-6xl font-bold tabular-nums outline-none"
						aria-label="Minutes"
					/>
					<span className="text-sm text-label-2">
						{value
							? `minutes${value >= 60 ? ` · ${formatMinutes(value)}` : ""}`
							: "no duration · counted"}
					</span>
				</label>
				<button
					type="button"
					className={step}
					onClick={() => onChange(clamp(value + 5))}
					aria-label="Plus 5 minutes"
				>
					<Sign d="M12 5v14M5 12h14" />
				</button>
			</div>
			<div className="mt-4 flex flex-wrap justify-center gap-2">
				{CHIPS.map((m) => (
					<button
						key={m}
						type="button"
						onClick={() => onChange(m)}
						className={`min-h-11 min-w-12 rounded-full px-3 tabular-nums ${
							value === m ? "bg-accent font-semibold text-white" : "bg-accent/10 text-label"
						}`}
					>
						{m || "None"}
					</button>
				))}
			</div>
		</div>
	);
}

type Times = { timeFrom: string; timeTo: string };

/** Optional from/to clock times; once both are set the duration is derived from them. */
export function TimeRange({
	timeFrom = "",
	timeTo = "",
	onChange,
}: Partial<Times> & { onChange: (patch: Times & { minutes?: number }) => void }) {
	const set = (t: Times) =>
		onChange(t.timeFrom && t.timeTo ? { ...t, minutes: minutesBetween(t.timeFrom, t.timeTo) } : t);
	return (
		<div className="flex items-center justify-between gap-2 px-4">
			<span>Time</span>
			<span className="flex items-center gap-1">
				<TimeField
					value={timeFrom}
					onChange={(v) => set({ timeFrom: v, timeTo })}
					ariaLabel="From"
				/>
				<span className="text-label-2">–</span>
				<TimeField value={timeTo} onChange={(v) => set({ timeFrom, timeTo: v })} ariaLabel="To" />
				{(timeFrom || timeTo) && (
					<button
						type="button"
						onClick={() => onChange({ timeFrom: "", timeTo: "" })}
						aria-label="Clear time"
						className="-mr-2 grid size-11 cursor-pointer place-items-center text-label-2 transition-colors hover:text-label"
					>
						<svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
							<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm3.7 12.3a1 1 0 0 1-1.4 1.4L12 13.4l-2.3 2.3a1 1 0 0 1-1.4-1.4l2.3-2.3-2.3-2.3a1 1 0 0 1 1.4-1.4l2.3 2.3 2.3-2.3a1 1 0 0 1 1.4 1.4L13.4 12Z" />
						</svg>
					</button>
				)}
			</span>
		</div>
	);
}

/** Optional number in the activity's unit (5.2 km); empty = 0 = not set. */
export function NumberField({
	unit,
	value,
	onChange,
}: {
	unit: string;
	value: number;
	onChange: (v: number) => void;
}) {
	// Own text state so "5." survives while typing a decimal.
	const [text, setText] = useState(value ? String(value) : "");
	// biome-ignore lint/correctness/useExhaustiveDependencies: only outside changes (reset, other device)
	useEffect(() => {
		if ((Number(text) || 0) !== value) setText(value ? String(value) : "");
	}, [value]);
	return (
		<label className="flex min-h-11 items-center justify-between gap-2 px-4">
			<span className="capitalize">{unit}</span>
			<input
				type="number"
				inputMode="decimal"
				min={0}
				step="any"
				value={text}
				placeholder="—"
				onChange={(e) => {
					setText(e.target.value);
					const v = Number(e.target.value);
					onChange(Number.isFinite(v) && v > 0 ? Math.min(v, 1e9) : 0);
				}}
				className="min-h-11 w-28 bg-transparent text-right tabular-nums outline-none"
				aria-label={unit}
			/>
		</label>
	);
}
