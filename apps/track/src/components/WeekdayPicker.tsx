// Like the iPhone alarm "Repeat" selector. Displayed Mon-first; stored 0=Sun..6=Sat.
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const LABELS = ["S", "M", "T", "W", "T", "F", "S"];
const SHORTCUTS = [
	{ label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
	{ label: "Weekdays", days: [1, 2, 3, 4, 5] },
	{ label: "Weekends", days: [0, 6] },
	{ label: "None", days: [] },
];

const same = (a: number[], b: number[]) => a.length === b.length && b.every((d) => a.includes(d));

export function WeekdayPicker({
	value,
	onChange,
}: {
	value: number[];
	onChange: (days: number[]) => void;
}) {
	const toggle = (d: number) =>
		onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort());
	return (
		<div className="p-4">
			<div className="flex justify-between">
				{ORDER.map((d) => (
					<button
						key={d}
						type="button"
						aria-pressed={value.includes(d)}
						onClick={() => toggle(d)}
						className={`size-11 rounded-full font-semibold ${
							value.includes(d) ? "bg-accent text-white" : "bg-bg text-label-2"
						}`}
					>
						{LABELS[d]}
					</button>
				))}
			</div>
			<div className="mt-3 flex flex-wrap gap-2">
				{SHORTCUTS.map((s) => (
					<button
						key={s.label}
						type="button"
						onClick={() => onChange(s.days)}
						className={`min-h-9 rounded-full px-3 text-sm ${
							same(value, s.days) ? "bg-accent text-white" : "bg-bg text-label"
						}`}
					>
						{s.label}
					</button>
				))}
			</div>
		</div>
	);
}
