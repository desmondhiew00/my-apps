// Tap days on/off, like the iPhone alarm "Repeat" selector. Sun-first, like the calendars; stored 0=Sun..6=Sat.
const ORDER = [0, 1, 2, 3, 4, 5, 6];
const LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
