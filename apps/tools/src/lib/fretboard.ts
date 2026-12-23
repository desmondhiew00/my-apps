// Pure fretboard logic. Strings indexed 0 = high e … 5 = low E, frets 0–24.

export const STRINGS = 6;
export const FRETS = 24;
export const OPEN_MIDI = [64, 59, 55, 50, 45, 40];
export const STRING_NAMES = ["e", "B", "G", "D", "A", "E"];
export const stringLabel = (s: number) =>
	s === 0 ? "high e" : s === 5 ? "low E" : STRING_NAMES[s];
const SHARP = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const FLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const NATURAL: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const COLOR: Record<number, string> = {
	0: "#ea938c",
	2: "#e2e28c",
	4: "#90d98f",
	5: "#9fe6c6",
	7: "#9db8e8",
	9: "#b99de8",
	11: "#e89dc6",
};

export type Key = `${number}-${number}`;
export const key = (s: number, f: number): Key => `${s}-${f}`;
export const parseKey = (k: Key) => k.split("-").map(Number) as [number, number];

export const isAccidental = (pc: number) => !(pc in COLOR);
export const noteColor = (pc: number) => COLOR[pc] ?? "#c9ccd1";
export const midiAt = (s: number, f: number) => OPEN_MIDI[s] + f;
export const noteAt = (s: number, f: number) => midiAt(s, f) % 12;
export const shortName = (pc: number) => SHARP[pc];
/** Note with octave, e.g. 45 → "A2". */
export const midiName = (m: number) => `${SHARP[m % 12]}${Math.floor(m / 12) - 1}`;
export const fullName = (pc: number) => (isAccidental(pc) ? `${SHARP[pc]}/${FLAT[pc]}` : SHARP[pc]);
export const pitchClasses = (acc: boolean) =>
	[...Array(12).keys()].filter((pc) => acc || !isAccidental(pc));

/** Keyboard letter → pitch class; Shift raises a semitone. Null for non-note keys. */
export function keyToPc(letter: string, shift: boolean): number | null {
	const pc = NATURAL[letter.toLowerCase()];
	return pc === undefined ? null : shift ? (pc + 1) % 12 : pc;
}

/** Quiz positions in fret range, string by string; naturals only unless acc. */
export function targets(from: number, to: number, acc: boolean, strings = [1, 1, 1, 1, 1, 1]) {
	const [a, b] = [Math.min(from, to), Math.max(from, to)];
	const out: Key[] = [];
	for (let s = 0; s < STRINGS; s++) {
		if (!strings[s]) continue;
		for (let f = a; f <= b; f++) if (acc || !isAccidental(noteAt(s, f))) out.push(key(s, f));
	}
	return out;
}

/** Next position after k (wrapping) that isn't solved yet; undefined when all solved. */
export function nextUnsolved(list: Key[], k: Key, solved: (k: Key) => boolean) {
	const i = list.indexOf(k);
	return [...list.slice(i + 1), ...list.slice(0, i + 1)].find((x) => !solved(x));
}

/** Weighted random pick: each past miss triples-ish the odds. Avoids repeating `last`. */
export function weightedPick(
	pool: Key[],
	misses: Record<string, number>,
	last: Key | null,
	rand = Math.random,
) {
	const p = pool.length > 1 ? pool.filter((k) => k !== last) : pool;
	const w = p.map((k) => 1 + 3 * (misses[k] ?? 0));
	let r = rand() * w.reduce((x, y) => x + y, 0);
	for (let i = 0; i < p.length; i++) {
		r -= w[i];
		if (r < 0) return p[i];
	}
	return p[p.length - 1];
}
