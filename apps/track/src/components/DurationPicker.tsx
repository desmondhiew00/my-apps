import { formatMinutes } from "../lib/dates";

const CHIPS = [10, 15, 20, 30, 45, 60, 90];
const clamp = (n: number) => Math.min(1440, Math.max(0, Math.round(n)));

export function DurationPicker({
	value,
	onChange,
}: {
	value: number;
	onChange: (min: number) => void;
}) {
	const step = "grid size-12 place-items-center rounded-full bg-bg text-2xl text-accent";
	return (
		<div className="p-4">
			<div className="flex items-center justify-between">
				<button
					type="button"
					className={step}
					onClick={() => onChange(clamp(value - 5))}
					aria-label="Minus 5 minutes"
				>
					−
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
						minutes{value >= 60 ? ` · ${formatMinutes(value)}` : ""}
					</span>
				</label>
				<button
					type="button"
					className={step}
					onClick={() => onChange(clamp(value + 5))}
					aria-label="Plus 5 minutes"
				>
					+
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
						{m}
					</button>
				))}
			</div>
		</div>
	);
}
