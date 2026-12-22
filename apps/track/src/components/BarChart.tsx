import { format, startOfWeek } from "date-fns";
import { useState } from "react";
import { formatMinutes, parseDate, toDateStr } from "../lib/dates";

/** Minutes (or entry counts) per week as SVG bars; tap a bar to see its value. */
export function BarChart({
	data,
	color,
	count,
}: {
	data: { weekStart: string; minutes: number }[];
	color: string;
	/** Values are counts, not minutes. */
	count?: boolean;
}) {
	const [selected, setSelected] = useState<number | null>(null);
	const max = Math.max(1, ...data.map((d) => d.minutes));
	const W = 100 / data.length;
	const shown = selected ?? data.length - 1;
	const pick = data[shown];
	return (
		<div className="p-4">
			<p className="mb-2 text-sm text-label-2">
				Week of {format(parseDate(pick.weekStart), "d MMM")}:{" "}
				<span className="font-semibold text-label">
					{count ? `×${pick.minutes}` : formatMinutes(pick.minutes)}
				</span>
			</p>
			<svg
				viewBox="0 0 100 50"
				preserveAspectRatio="none"
				className="h-40 w-full"
				role="img"
				aria-label={count ? "Times per week" : "Minutes per week"}
			>
				{data.map((d, i) => {
					const h = (d.minutes / max) * 48;
					return (
						// biome-ignore lint/a11y/noStaticElementInteractions: tap-to-inspect is a visual extra; the selected value is also in the text above
						<g key={d.weekStart} onClick={() => setSelected(i)} className="cursor-pointer">
							<rect x={i * W} y={0} width={W} height={50} fill="transparent" />
							<rect
								x={i * W + W * 0.15}
								y={50 - Math.max(h, d.minutes ? 0.8 : 0.3)}
								width={W * 0.7}
								height={Math.max(h, d.minutes ? 0.8 : 0.3)}
								rx={0.8}
								fill={color}
								opacity={i === shown ? 1 : 0.45}
							/>
						</g>
					);
				})}
			</svg>
			<div className="mt-1 flex justify-between text-xs text-label-2">
				<span>{format(parseDate(data[0].weekStart), "d MMM")}</span>
				<span>
					{data.at(-1)?.weekStart === toDateStr(startOfWeek(new Date(), { weekStartsOn: 1 }))
						? "This week"
						: format(parseDate(data[data.length - 1].weekStart), "d MMM")}
				</span>
			</div>
		</div>
	);
}
