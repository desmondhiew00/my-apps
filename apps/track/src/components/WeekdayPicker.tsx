// Like the iPhone alarm "Repeat" selector. Displayed Mon-first; stored 0=Sun..6=Sat.
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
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
		<div className="space-y-3 p-4">
			{/* Same segmented control as the Stats period switcher. */}
			<div className="grid grid-cols-4 rounded-lg bg-bg p-0.5">
				{SHORTCUTS.map((s) => {
					const on = same(value, s.days);
					return (
						<button
							key={s.label}
							type="button"
							aria-pressed={on}
							onClick={() => onChange(s.days)}
							className={`min-h-9 rounded-md text-sm transition-colors ${
								on ? "bg-accent font-semibold text-white" : "text-label"
							}`}
						>
							{s.label}
						</button>
					);
				})}
			</div>
			<div className="grid grid-cols-7 gap-1.5">
				{ORDER.map((d) => {
					const on = value.includes(d);
					return (
						<button
							key={d}
							type="button"
							aria-pressed={on}
							aria-label={LABELS[d]}
							onClick={() => toggle(d)}
							className={`min-h-11 rounded-lg text-sm font-medium transition-colors ${
								on ? "bg-accent text-white" : "bg-bg text-label-2"
							}`}
						>
							<span className="sm:hidden">{LABELS[d][0]}</span>
							<span className="hidden sm:inline">{LABELS[d]}</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
