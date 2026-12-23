import { memo } from "react";
import { FRETS, key, STRINGS } from "../lib/fretboard";

// Geometry in SVG units. Real 12-TET spacing: the 24th fret sits at 3/4 of scale length.
const W = 1600;
const NUT = 70;
const END = 1578;
const TOP = 30;
const GAP = 46;
const BOARD_H = 36 + GAP * 5;
const EDGE = 12;
const H = TOP + BOARD_H + 50;
const SCALE = (END - NUT) / 0.75;
const GAUGE = [1.3, 1.7, 2.2, 2.9, 3.5, 4.2];

const fretX = (n: number) => NUT + SCALE * (1 - 2 ** (-n / 12));
const strY = (s: number) => TOP + 18 + s * GAP;
const cellX = (f: number) => (f === 0 ? NUT - 34 : (fretX(f - 1) + fretX(f)) / 2);
const cellR = (f: number) => (f === 0 ? 14 : Math.min(15, (fretX(f) - fretX(f - 1)) * 0.4));
const range = (n: number) => [...Array(n).keys()];

export type Spot = {
	fill?: string;
	label?: string;
	state?: "dim" | "sel" | "target" | "miss" | "empty" | "empty sel";
};

type Props = {
	spot: (s: number, f: number) => Spot | null;
	/** Quiz fret range (inclusive): spots and taps only here, frets outside are shaded. Whole neck when omitted. */
	active?: [number, number];
	onSpot?: (s: number, f: number) => void;
	/** Makes every fret space in the active range tappable (answer-by-position quizzes). */
	onCell?: (s: number, f: number) => void;
	/** Highlight one string's row. */
	hiString?: number;
};

const leftOf = (f: number) => (f === 0 ? 0 : fretX(f - 1));
const rightOf = (f: number) => (f === 0 ? NUT - 9 : fretX(f));

/** Always the full 24-fret neck; scrolls sideways on narrow screens. */
export function Neck({ spot, active, onSpot, onCell, hiString }: Props) {
	const [a, b] = active ?? [0, FRETS];
	const shadeL = leftOf(a);
	const shadeR = b === FRETS ? W : rightOf(b);
	return (
		<div className="overflow-x-auto">
			<svg
				viewBox={`0 0 ${W} ${H}`}
				className="neck block h-auto w-full min-w-[900px] select-none"
				role="img"
				aria-label="Guitar fretboard"
			>
				<Board />
				{shadeL > 0 && (
					<rect
						x={0}
						y={TOP - 6}
						width={shadeL}
						height={BOARD_H + EDGE + 6}
						fill="#000"
						opacity={0.5}
					/>
				)}
				{shadeR < W && (
					<rect
						x={shadeR}
						y={TOP - 6}
						width={W - shadeR}
						height={BOARD_H + EDGE + 6}
						fill="#000"
						opacity={0.5}
					/>
				)}
				{hiString !== undefined && (
					<rect
						x={shadeL}
						y={strY(hiString) - GAP / 2 + 6}
						width={shadeR - shadeL}
						height={GAP - 12}
						rx={8}
						fill="#6fd3e0"
						opacity={0.18}
					/>
				)}
				{onCell &&
					range(STRINGS).map((s) =>
						range(b - a + 1).map((i) => {
							const f = a + i;
							return (
								// biome-ignore lint/a11y/noStaticElementInteractions: pointer-only quiz input
								<rect
									key={key(s, f)}
									data-cell={key(s, f)}
									className="hit"
									x={leftOf(f)}
									y={strY(s) - GAP / 2}
									width={rightOf(f) - leftOf(f)}
									height={GAP}
									onClick={() => onCell(s, f)}
								/>
							);
						}),
					)}
				{range(STRINGS).map((s) =>
					range(FRETS + 1).map((f) => {
						const st = f >= a && f <= b ? spot(s, f) : null;
						if (!st) return null;
						const r = cellR(f);
						const x = cellX(f);
						const y = strY(s);
						return (
							// biome-ignore lint/a11y/noStaticElementInteractions: keyboard users answer via letter keys
							<g
								key={key(s, f)}
								data-k={key(s, f)}
								className={`spot ${st.state ?? ""}`}
								onClick={() => onSpot?.(s, f)}
							>
								<circle cx={x} cy={y} r={r} style={st.fill ? { fill: st.fill } : undefined} />
								{st.label && (
									<text x={x} y={y} fontSize={r * (st.label.length > 1 ? 0.8 : 1)}>
										{st.label}
									</text>
								)}
							</g>
						);
					}),
				)}
				{range(FRETS + 1).map((f) => (
					<text
						key={f}
						x={cellX(f)}
						y={TOP + BOARD_H + EDGE + 24}
						fontSize={15}
						textAnchor="middle"
						fill={f < a || f > b ? "#3d5c69" : f % 12 === 0 && f ? "#6fd3e0" : "#87a3af"}
					>
						{f}
					</text>
				))}
			</svg>
		</div>
	);
}

// Static wood, frets, inlays, nut and strings. Memoised: never changes.
const Board = memo(function Board() {
	const boardEnd = END + 14;
	return (
		<>
			<defs>
				<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#24140c" />
					<stop offset=".08" stopColor="#3d2517" />
					<stop offset=".5" stopColor="#47301f" />
					<stop offset=".92" stopColor="#3d2517" />
					<stop offset="1" stopColor="#24140c" />
				</linearGradient>
				<linearGradient id="fret" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#7c8287" />
					<stop offset=".45" stopColor="#f5f7f8" />
					<stop offset="1" stopColor="#8c9297" />
				</linearGradient>
				<linearGradient id="nut" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#cfc6b0" />
					<stop offset=".5" stopColor="#f4efe2" />
					<stop offset="1" stopColor="#bdb39a" />
				</linearGradient>
				<radialGradient id="pearl" cx=".35" cy=".35" r=".8">
					<stop offset="0" stopColor="#fffdf6" />
					<stop offset=".6" stopColor="#e6e1d4" />
					<stop offset="1" stopColor="#b9b3a3" />
				</radialGradient>
				<filter id="grain" x="0" y="0" width="1" height="1">
					<feTurbulence type="fractalNoise" baseFrequency="0.003 0.22" numOctaves={3} seed={11} />
					<feColorMatrix values="0 0 0 0 .06  0 0 0 0 .03  0 0 0 0 .01  1.5 0 0 0 -.45" />
				</filter>
			</defs>
			<rect x={0} y={TOP - 6} width={NUT - 8} height={BOARD_H + 12} rx={6} fill="#16100c" />
			<rect x={NUT} y={TOP} width={boardEnd - NUT} height={BOARD_H} fill="url(#wood)" />
			<rect x={NUT} y={TOP} width={boardEnd - NUT} height={BOARD_H} filter="url(#grain)" />
			{[3, 5, 7, 9, 15, 17, 19, 21].map((f) => (
				<Inlay key={f} f={f} y={TOP + 18 + 2.5 * GAP} />
			))}
			{[12, 24].map((f) => (
				<g key={f}>
					<Inlay f={f} y={TOP + 18 + 0.5 * GAP} />
					<Inlay f={f} y={TOP + 18 + 4.5 * GAP} />
				</g>
			))}
			{/* Neck edge facing the player, with side-marker dots */}
			<rect x={NUT} y={TOP + BOARD_H} width={boardEnd - NUT} height={EDGE} fill="#1c110a" />
			{[3, 5, 7, 9, 12, 15, 17, 19, 21, 24].map((f) =>
				(f % 12 === 0 ? [-5, 5] : [0]).map((dx) => (
					<circle
						key={`${f}${dx}`}
						cx={cellX(f) + dx}
						cy={TOP + BOARD_H + EDGE / 2}
						r={3}
						fill="url(#pearl)"
					/>
				)),
			)}
			{range(FRETS).map((i) => {
				const x = fretX(i + 1);
				return (
					<g key={i}>
						<rect x={x + 2} y={TOP} width={3} height={BOARD_H} fill="#000" opacity={0.3} />
						<rect x={x - 2.5} y={TOP} width={5} height={BOARD_H} rx={1.5} fill="url(#fret)" />
					</g>
				);
			})}
			<rect x={NUT - 9} y={TOP - 3} width={9} height={BOARD_H + 6} rx={2} fill="url(#nut)" />
			{GAUGE.map((g, s) => {
				const y = strY(s);
				return (
					<g key={s}>
						<line
							x1={0}
							x2={W}
							y1={y + 3}
							y2={y + 3}
							stroke="#000"
							strokeOpacity={0.45}
							strokeWidth={g}
						/>
						<line
							x1={0}
							x2={W}
							y1={y}
							y2={y}
							stroke={s < 3 ? "#d7dbde" : "#b9bec2"}
							strokeWidth={g}
						/>
						<line
							x1={0}
							x2={W}
							y1={y - g * 0.2}
							y2={y - g * 0.2}
							stroke="#fff"
							strokeOpacity={0.6}
							strokeWidth={g * 0.35}
						/>
						{s >= 3 && (
							<line
								x1={0}
								x2={W}
								y1={y}
								y2={y}
								stroke="#000"
								strokeOpacity={0.25}
								strokeWidth={g}
								strokeDasharray="1 1.3"
							/>
						)}
					</g>
				);
			})}
		</>
	);
});

function Inlay({ f, y }: { f: number; y: number }) {
	const r = Math.min(9, (fretX(f) - fretX(f - 1)) * 0.27);
	return <circle cx={cellX(f)} cy={y} r={r} fill="url(#pearl)" />;
}
