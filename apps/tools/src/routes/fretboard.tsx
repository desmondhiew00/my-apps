import { createFileRoute, Link } from "@tanstack/react-router";
import { type ReactNode, useEffect, useReducer, useRef, useState } from "react";
import { Neck, type Spot } from "../components/Neck";
import {
	FRETS,
	fullName,
	isAccidental,
	type Key,
	key,
	keyToPc,
	midiAt,
	midiName,
	nextUnsolved,
	noteAt,
	noteColor,
	parseKey,
	pitchClasses,
	STRING_NAMES,
	shortName,
	stringLabel,
	targets,
	weightedPick,
} from "../lib/fretboard";
import { useMicNotes } from "../lib/pitch";
import { pluck } from "../lib/pluck";
import { chime, speak, spokenQuestion } from "../lib/sfx";
import { useTitle } from "../lib/title";

const MODES = ["cheat", "fill", "random", "find"] as const;
type Mode = (typeof MODES)[number];
const MODE_LABEL: Record<Mode, string> = {
	cheat: "Cheat sheet",
	fill: "Fill",
	random: "Random",
	find: "Find",
};

export const Route = createFileRoute("/fretboard")({
	validateSearch: (s: Record<string, unknown>): { mode?: Mode } => ({
		mode: MODES.includes(s.mode as Mode) ? (s.mode as Mode) : undefined,
	}),
	component: Fretboard,
});

// ---- persisted settings + stats ----
type Settings = {
	from: number;
	to: number;
	acc: boolean;
	sound: boolean;
	strings: number[];
	/** Questions per Random round; 0 = non-stop. */
	round: number;
	/** Find: answer by playing the note into the mic. */
	mic: boolean;
	misses: Record<string, number>;
	best: Record<string, { time: number; mistakes: number }>;
};
const STORE = "fretboard-v1";
const DEFAULTS: Settings = {
	from: 0,
	to: 12,
	acc: false,
	sound: true,
	strings: [1, 1, 1, 1, 1, 1],
	round: 20,
	mic: false,
	misses: {},
	best: {},
};
type Patch = (p: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void;

function useSettings(): [Settings, Patch] {
	const [s, set] = useState<Settings>(() => ({
		...DEFAULTS,
		...JSON.parse(localStorage.getItem(STORE) ?? "{}"),
	}));
	useEffect(() => localStorage.setItem(STORE, JSON.stringify(s)), [s]);
	const patch: Patch = (p) =>
		set((prev) => ({ ...prev, ...(typeof p === "function" ? p(prev) : p) }));
	return [s, patch];
}

/** Letter keys A–G (Shift = ♯) → onNote; Space → onSpace. Always calls the latest handlers. */
function useNoteKeys(onNote: (pc: number) => void, acc: boolean, onSpace?: () => void) {
	const ref = useRef({ onNote, acc, onSpace });
	ref.current = { onNote, acc, onSpace };
	useEffect(() => {
		const h = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			if ((e.target as HTMLElement).closest("select, input:not([type=checkbox])")) return;
			const pc = keyToPc(e.key, e.shiftKey);
			if (pc !== null) {
				if (ref.current.acc || !isAccidental(pc)) ref.current.onNote(pc);
			} else if (e.key === " " && ref.current.onSpace) {
				e.preventDefault();
				ref.current.onSpace();
			}
		};
		document.addEventListener("keydown", h);
		return () => document.removeEventListener("keydown", h);
	}, []);
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

// ---- page ----
type ModeProps = {
	S: Settings;
	patch: Patch;
	view: [number, number];
	play: (s: number, f: number) => void;
	restart: () => void;
};

function Fretboard() {
	const { mode = "cheat" } = Route.useSearch();
	useTitle(`${MODE_LABEL[mode]} · Fretboard`);
	const [S, patch] = useSettings();
	const view: [number, number] = [Math.min(S.from, S.to), Math.max(S.from, S.to)];
	const play = (s: number, f: number) => S.sound && pluck(midiAt(s, f));
	const [run, setRun] = useState(0);
	const props = { S, patch, view, play, restart: () => setRun(run + 1) };
	// Remount (= fresh session) whenever the question set changes.
	const session = `${view}|${S.acc}|${run}`;

	return (
		<div className="flex min-h-dvh flex-col">
			<header className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-panel px-4 py-3 pointer-coarse:gap-x-3 pointer-coarse:py-2 pointer-coarse:text-sm">
				<Link to="/" className="text-muted hover:text-label">
					← Tools
				</Link>
				<h1 className="font-semibold">🎸 Fretboard</h1>
				<nav className="flex gap-1.5">
					{MODES.map((m) => (
						<Link key={m} to="/fretboard" search={{ mode: m }} className={chip(mode === m)}>
							{MODE_LABEL[m]}
						</Link>
					))}
				</nav>
				<div className="flex-1" />
				<div className="flex items-center gap-1.5 text-muted">
					Frets
					<FretSelect label="From fret" value={S.from} onChange={(from) => patch({ from })} />–
					<FretSelect label="To fret" value={S.to} onChange={(to) => patch({ to })} />
				</div>
				<Toggle checked={S.acc} onChange={(acc) => patch({ acc })}>
					♯/♭
				</Toggle>
				<Toggle checked={S.sound} onChange={(sound) => patch({ sound })}>
					Sound
				</Toggle>
				<button
					type="button"
					className={chip(false)}
					onClick={() =>
						confirm("Clear miss history and best times?") && patch({ misses: {}, best: {} })
					}
				>
					Reset stats
				</button>
			</header>
			<p className="hidden bg-chip px-4 py-2 text-center text-sm text-muted pointer-coarse:portrait:block">
				Rotate to landscape for a bigger neck.
			</p>
			<main className="flex flex-1 flex-col px-4 pt-4">
				{mode === "cheat" && <Cheat {...props} />}
				{mode === "fill" && <Fill key={session} {...props} />}
				{mode === "random" && <Random key={session} {...props} />}
				{mode === "find" && <Random key={session} find {...props} />}
			</main>
		</div>
	);
}

// ---- cheat sheet ----
function Cheat({ S, play }: ModeProps) {
	const [hi, setHi] = useState<number | null>(null);
	const spot = (s: number, f: number): Spot | null => {
		const pc = noteAt(s, f);
		if (!S.acc && isAccidental(pc)) return null;
		return {
			fill: noteColor(pc),
			label: shortName(pc),
			state: hi !== null && hi !== pc ? "dim" : undefined,
		};
	};
	return (
		<>
			<Neck spot={spot} onSpot={play} />
			<Footer
				palette={<Palette acc={S.acc} active={hi} onPick={(pc) => setHi(hi === pc ? null : pc)} />}
				status={
					hi === null
						? "Tap a note to highlight all its positions."
						: `All ${fullName(hi)} positions`
				}
				hint="Tap a dot to hear it."
			/>
		</>
	);
}

// ---- fill quiz ----
type Cell = { pc: number; ok: boolean };

function Fill({ S, patch, view, play, restart }: ModeProps) {
	const [list] = useState(() => targets(view[0], view[1], S.acc));
	const [cells, setCells] = useState<Record<string, Cell>>({});
	const [sel, setSel] = useState<Key | undefined>(list[0]);
	const [mistakes, setMistakes] = useState(0);
	const [start, setStart] = useState(0);
	const [end, setEnd] = useState(0);
	useTicker(start > 0 && !end);
	const bestKey = `${view.join("-")}-${S.acc ? 12 : 7}`;
	const best = S.best[bestKey];

	const answer = (pc: number) => {
		if (!sel || end) return;
		const t0 = start || Date.now();
		setStart(t0);
		const [s, f] = parseKey(sel);
		if (pc !== noteAt(s, f)) {
			setCells({ ...cells, [sel]: { pc, ok: false } });
			setMistakes(mistakes + 1);
			return;
		}
		const next = { ...cells, [sel]: { pc, ok: true } };
		setCells(next);
		play(s, f);
		const n = nextUnsolved(list, sel, (k) => !!next[k]?.ok);
		setSel(n);
		if (n) return;
		const now = Date.now();
		setEnd(now);
		const time = now - t0;
		if (!best || time < best.time)
			patch((p) => ({ best: { ...p.best, [bestKey]: { time, mistakes } } }));
	};
	useNoteKeys(answer, S.acc);

	const spot = (s: number, f: number): Spot | null => {
		const k = `${s}-${f}`;
		if (!list.includes(k as Key)) return null;
		const c = cells[k];
		const isSel = sel === k;
		if (c?.ok)
			return { fill: noteColor(c.pc), label: shortName(c.pc), state: isSel ? "sel" : undefined };
		if (c)
			return { fill: "var(--color-bad)", label: shortName(c.pc), state: isSel ? "sel" : undefined };
		return { state: isSel ? "empty sel" : "empty" };
	};
	const solved = Object.values(cells).filter((c) => c.ok).length;
	const elapsed = start ? (end || Date.now()) - start : 0;

	return (
		<>
			<Neck
				spot={spot}
				active={view}
				onSpot={(s, f) => {
					const k = `${s}-${f}` as Key;
					setSel(k);
					if (cells[k]?.ok) play(s, f);
				}}
			/>
			<Footer
				palette={<Palette acc={S.acc} onPick={answer} />}
				status={
					<>
						{end > 0 && <span className="text-good">Done! </span>}
						{solved}/{list.length} · {secs(elapsed)} ·{" "}
						<span className={mistakes ? "text-bad" : ""}>{mistakes} mistakes</span>
						{best && ` · best ${secs(best.time)} (${best.mistakes} mistakes)`}
					</>
				}
				action={<Action onClick={restart}>Restart</Action>}
				hint="Tap a spot, then type the letter (Shift = ♯) or tap a note. Fills auto-advance."
			/>
		</>
	);
}

function useTicker(running: boolean) {
	const [, tick] = useReducer((x: number) => x + 1, 0);
	useEffect(() => {
		if (!running) return;
		const id = setInterval(tick, 100);
		return () => clearInterval(id);
	}, [running]);
}

// ---- random quiz: name the highlighted spot, or (find) tap the named note on a string ----
type Round = {
	cur: Key | null;
	n: number;
	correct: number;
	times: number[];
	answered: boolean;
	ok: boolean;
	said: number | null;
	/** Find mode: the spot the user tapped. */
	tap: Key | null;
	/** Find + mic: a wrong note heard this question (MIDI). */
	wrong: number | null;
	t0: number;
};
const FRESH: Round = {
	cur: null,
	n: 0,
	correct: 0,
	times: [],
	answered: false,
	ok: false,
	said: null,
	tap: null,
	wrong: null,
	t0: 0,
};

function Random({ S, patch, view, play, find = false }: ModeProps & { find?: boolean }) {
	const [q, setQ] = useState(FRESH);
	// The mic would hear our own pluck: stay quiet while listening.
	const sound = (s: number, f: number) => !(find && S.mic) && play(s, f);
	const pool = targets(view[0], view[1], S.acc, S.strings);
	// Find asks note + string, so fret 0 and 12 of the same note are the same question: skip both.
	const same = (k: Key, last: Key) =>
		parseKey(k)[0] === parseKey(last)[0] && noteAt(...parseKey(k)) === noteAt(...parseKey(last));
	const pick = (last: Key | null) => {
		const fresh = find && last ? pool.filter((k) => !same(k, last)) : [];
		return weightedPick(fresh.length ? fresh : pool, S.misses, last);
	};
	const start = () => pool.length && setQ({ ...FRESH, cur: pick(null), t0: Date.now() });
	const stop = () => setQ({ ...q, cur: null, answered: false });

	// Find: speak each question and chime results (hands stay on the guitar). `quiet` holds
	// the mic off while we make noise, and briefly at each new question so the last note dies away.
	const quiet = useRef(0);
	const speech = useRef(0);
	const cue = (ok: boolean) => {
		if (!find || !S.sound) return;
		chime(ok);
		quiet.current = Math.max(quiet.current, Date.now() + 400);
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: once per question (t0 changes per question)
	useEffect(() => {
		if (!find || !q.cur) return;
		quiet.current = Date.now() + 800;
		if (!S.sound) return;
		const id = ++speech.current;
		quiet.current = Number.POSITIVE_INFINITY;
		speak(spokenQuestion(noteAt(...parseKey(q.cur)), parseKey(q.cur)[0])).then(() => {
			if (id === speech.current) quiet.current = Date.now() + 300;
		});
	}, [q.t0]);

	// After an answer: pause, then next question or end of round.
	// biome-ignore lint/correctness/useExhaustiveDependencies: only re-arm per answer
	useEffect(() => {
		if (!q.answered) return;
		const id = setTimeout(
			() =>
				setQ((p) =>
					(S.round && p.n >= S.round) || !pool.length
						? { ...p, cur: null, answered: false }
						: {
								...p,
								cur: pick(p.cur),
								answered: false,
								said: null,
								tap: null,
								wrong: null,
								t0: Date.now(),
							},
				),
			q.ok ? 500 : 1500,
		);
		return () => clearTimeout(id);
	}, [q.answered]);

	const settle = (ok: boolean, said: Partial<Round>) => {
		const k = q.cur;
		if (!k) return;
		patch((p) => {
			const m = p.misses[k] ?? 0;
			return { misses: { ...p.misses, [k]: ok ? Math.max(0, m - 1) : m + 1 } };
		});
		setQ({
			...q,
			...said,
			n: q.n + 1,
			correct: q.correct + (ok ? 1 : 0),
			times: [...q.times, Date.now() - q.t0],
			answered: true,
			ok,
		});
		cue(ok);
	};
	const answer = (pc: number) => {
		if (!q.cur || q.answered || find) return;
		const [s, f] = parseKey(q.cur);
		settle(pc === noteAt(s, f), { said: pc });
		sound(s, f);
	};
	// Find: any fret on the asked string with the asked note counts (e.g. 0 and 12).
	const tap = (s: number, f: number) => {
		if (!q.cur || q.answered) return;
		const [cs, cf] = parseKey(q.cur);
		settle(s === cs && noteAt(s, f) === noteAt(cs, cf), { tap: key(s, f) });
		sound(s, f);
	};
	// Mic: exact pitch of a matching fret on the asked string (string itself can't be told apart).
	// Wrong notes are flagged but keep the question open; it then counts as a miss.
	const hear = (midi: number) => {
		if (!q.cur || q.answered || Date.now() < quiet.current) return;
		const [cs, cf] = parseKey(q.cur);
		const ok = midi % 12 === noteAt(cs, cf);
		const f = ok ? range(view[0], view[1]).find((f) => midiAt(cs, f) === midi) : undefined;
		if (f === undefined) {
			setQ({ ...q, wrong: midi });
			cue(false);
		} else settle(q.wrong === null, { tap: key(cs, f) });
	};
	const micOn = find && S.mic;
	const mic = useMicNotes(micOn && !!q.cur, hear);
	useNoteKeys(answer, S.acc, q.cur ? undefined : start);

	const asked = q.cur ? parseKey(q.cur) : null;
	const askedPc = asked ? noteAt(...asked) : 0;
	const spot = (s: number, f: number): Spot | null => {
		if (!asked) return null;
		const pc = noteAt(s, f);
		if (find) {
			if (!q.answered) return null;
			if (s === asked[0] && pc === askedPc) return { fill: noteColor(pc), label: shortName(pc) };
			if (q.tap === key(s, f))
				return { fill: "var(--color-bad)", label: shortName(pc), state: "miss" };
			return null;
		}
		if (`${s}-${f}` !== q.cur) return null;
		if (!q.answered) return { state: "target" };
		return { fill: noteColor(pc), label: shortName(pc), state: q.ok ? undefined : "miss" };
	};

	const avg = q.times.length ? secs(q.times.reduce((a, b) => a + b) / q.times.length) : "–";
	const score = `${q.correct}/${q.n} · avg ${avg}`;
	let status: ReactNode;
	if (!pool.length) status = "Pick at least one string.";
	else if (!q.cur && q.n === 0)
		status = `${S.round ? `${S.round} questions` : "Non-stop"}. Press Start (or Space).`;
	else if (!q.cur)
		status = (
			<>
				<span className="text-good">Round done:</span> {score}
			</>
		);
	else
		status = (
			<>
				Q{S.round ? `${Math.min(q.n + 1, S.round)}/${S.round}` : q.n + (q.answered ? 0 : 1)} ·{" "}
				{score}
				{q.answered && q.ok && <span className="text-good"> · ✓</span>}
				{q.wrong !== null && <span className="text-bad"> · ✗ heard {midiName(q.wrong)}</span>}
				{q.answered && !q.ok && q.tap && noteAt(...parseKey(q.tap)) !== askedPc && (
					<span className="text-bad"> · ✗ that's {fullName(noteAt(...parseKey(q.tap)))}</span>
				)}
				{q.answered && !q.ok && !find && q.cur && (
					<span className="text-bad">
						{" "}
						· ✗ you said {fullName(q.said ?? 0)}, it's {fullName(noteAt(...parseKey(q.cur)))}
					</span>
				)}
			</>
		);

	return (
		<>
			{find && (
				<p className="mb-3 min-h-10 text-3xl font-semibold pointer-coarse:mb-1 pointer-coarse:min-h-7 pointer-coarse:text-xl">
					{asked ? (
						<>
							Find <span className="text-accent">{fullName(askedPc)}</span> on the{" "}
							<span className="text-accent">{stringLabel(asked[0])}</span> string
						</>
					) : (
						<span className="text-muted">Press Start (or Space)</span>
					)}
				</p>
			)}
			<Neck
				spot={spot}
				active={view}
				onCell={find && q.cur ? tap : undefined}
				hiString={find && asked ? asked[0] : undefined}
			/>
			<Footer
				palette={find ? null : <Palette acc={S.acc} onPick={answer} />}
				extra={
					<>
						<div className="flex flex-wrap items-center gap-1.5 text-muted">
							Strings:
							{STRING_NAMES.map((name, s) => (
								<button
									key={s}
									type="button"
									className={chip(!!S.strings[s])}
									onClick={() =>
										patch((p) => ({ strings: p.strings.map((v, i) => (i === s ? 1 - v : v)) }))
									}
								>
									{name}
								</button>
							))}
							<select
								aria-label="Only one string"
								value=""
								onChange={(e) =>
									patch({
										strings: STRING_NAMES.map((_, i) => (i === Number(e.target.value) ? 1 : 0)),
									})
								}
								className="rounded-md border border-line bg-chip px-1 py-1 text-label"
							>
								<option value="" disabled>
									Only…
								</option>
								{STRING_NAMES.map((name, s) => (
									<option key={s} value={s}>
										{name} ({s + 1})
									</option>
								))}
							</select>
							<button
								type="button"
								className={chip(false)}
								onClick={() => patch({ strings: [1, 1, 1, 1, 1, 1] })}
							>
								All
							</button>
						</div>
						{find && (
							<div className="flex items-center gap-1.5 text-muted">
								<button
									type="button"
									className={chip(S.mic)}
									onClick={() => patch({ mic: !S.mic })}
								>
									🎤 Mic
								</button>
								{micOn && q.cur && (
									<span className={mic.error ? "text-bad" : ""}>
										{mic.error ??
											(mic.heard === null ? "listening…" : `hearing ${midiName(mic.heard)}`)}
									</span>
								)}
							</div>
						)}
						<div className="flex items-center gap-1.5 text-muted">
							Length:
							{[20, 0].map((r) => (
								<button
									key={r}
									type="button"
									className={chip(S.round === r)}
									onClick={() => patch({ round: r })}
								>
									{r || "∞"}
								</button>
							))}
						</div>
					</>
				}
				status={status}
				action={
					q.cur ? <Action onClick={stop}>Stop</Action> : <Action onClick={start}>Start</Action>
				}
				hint={
					find
						? `${micOn ? "Play the note on your guitar (or tap it)" : "Tap the fret on the highlighted string"}. Missed spots come back more often.`
						: "Type the letter (Shift = ♯) or tap a note. Missed spots come back more often."
				}
			/>
		</>
	);
}

// ---- small UI pieces ----
const chip = (on: boolean) =>
	`rounded-lg border px-3 py-1 ${on ? "border-accent bg-accent font-semibold text-bg" : "border-line bg-chip hover:border-accent"}`;

function Footer(p: {
	palette: ReactNode;
	status: ReactNode;
	hint: string;
	action?: ReactNode;
	extra?: ReactNode;
}) {
	return (
		<>
			<div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
				<div className="text-lg">{p.status}</div>
				{p.action}
				{p.extra}
			</div>
			<p className="mt-2 text-sm text-muted pointer-coarse:hidden">{p.hint}</p>
			{/* Note buttons: inline on desktop, pinned to the bottom (thumb reach) on phones */}
			<div className="mt-3 bg-bg pointer-coarse:sticky pointer-coarse:bottom-0 pointer-coarse:mt-auto pointer-coarse:-mx-4 pointer-coarse:px-4 pointer-coarse:pt-2 pointer-coarse:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
				{p.palette}
			</div>
		</>
	);
}

function Palette({
	acc,
	active,
	onPick,
}: {
	acc: boolean;
	active?: number | null;
	onPick: (pc: number) => void;
}) {
	return (
		<div className="flex flex-wrap gap-1.5 pointer-coarse:grid pointer-coarse:grid-cols-[repeat(auto-fit,minmax(3rem,1fr))]">
			{pitchClasses(acc).map((pc) => (
				<button
					key={pc}
					type="button"
					onClick={() => onPick(pc)}
					style={{ background: noteColor(pc) }}
					className={`min-w-11 rounded-lg border-2 px-3 py-1.5 font-semibold text-[#1a1a1a] pointer-coarse:py-2 pointer-coarse:portrait:py-3 ${active === pc ? "border-white ring-2 ring-accent" : "border-transparent"}`}
				>
					{fullName(pc)}
				</button>
			))}
		</div>
	);
}

function Action({ onClick, children }: { onClick: () => void; children: ReactNode }) {
	return (
		<button type="button" onClick={onClick} className={chip(false)}>
			{children}
		</button>
	);
}

function Toggle(p: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
	return (
		<label className="flex items-center gap-1.5 text-muted">
			<input type="checkbox" checked={p.checked} onChange={(e) => p.onChange(e.target.checked)} />
			{p.children}
		</label>
	);
}

function FretSelect(p: { label: string; value: number; onChange: (v: number) => void }) {
	return (
		<select
			aria-label={p.label}
			value={p.value}
			onChange={(e) => p.onChange(Number(e.target.value))}
			className="rounded-md border border-line bg-chip px-1 py-0.5 text-label"
		>
			{Array.from({ length: FRETS + 1 }, (_, f) => (
				<option key={f}>{f}</option>
			))}
		</select>
	);
}
