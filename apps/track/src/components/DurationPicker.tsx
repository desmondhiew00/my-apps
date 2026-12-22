import { formatMinutes, minutesBetween } from "../lib/dates";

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
	const step = "grid size-12 place-items-center rounded-full bg-bg text-accent";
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
						className="w-28 bg-transparent text-center text-5xl font-semibold tabular-nums outline-none"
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
							value === m ? "bg-accent text-white" : "bg-bg text-label"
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
	const input = "min-h-11 bg-transparent text-accent";
	return (
		<div className="flex items-center justify-between gap-2 px-4">
			<span>Time</span>
			<span className="flex items-center gap-1">
				<input
					type="time"
					value={timeFrom}
					onChange={(e) => set({ timeFrom: e.target.value, timeTo })}
					className={input}
					aria-label="From"
				/>
				<span className="text-label-2">–</span>
				<input
					type="time"
					value={timeTo}
					onChange={(e) => set({ timeFrom, timeTo: e.target.value })}
					className={input}
					aria-label="To"
				/>
			</span>
		</div>
	);
}
