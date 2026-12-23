import { audioCtx } from "./pluck";

/** Result cue: a rising two-note chime, or a low buzz. */
export function chime(ok: boolean) {
	const ctx = audioCtx();
	const t = ctx.currentTime;
	(ok ? [880, 1320] : [180, 150]).forEach((hz, i) => {
		const o = ctx.createOscillator();
		const g = ctx.createGain();
		const at = t + i * 0.1;
		o.type = ok ? "sine" : "square";
		o.frequency.value = hz;
		g.gain.setValueAtTime(0.0001, at);
		g.gain.exponentialRampToValueAtTime(ok ? 0.25 : 0.1, at + 0.01);
		g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
		o.connect(g).connect(ctx.destination);
		o.start(at);
		o.stop(at + 0.25);
	});
}

// Letters always end a sentence ("A." not "A string"/"A sharp"): mid-sentence, speech engines
// read a lone "A" as the article "uh", and spellings like "Ay" come out as "I".
const LETTER = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"];
const STRING = [
	"high E string.",
	"string B.",
	"string G.",
	"string D.",
	"string A.",
	"low E string.",
];
export const spokenQuestion = (pc: number, s: number) =>
	`${LETTER[pc]}.${[1, 3, 6, 8, 10].includes(pc) ? " Sharp." : ""} ${STRING[s]}`;

/** Speaks text, cancelling anything already speaking. Resolves when done (at once if unsupported). */
export function speak(text: string) {
	return new Promise<void>((done) => {
		if (!("speechSynthesis" in window)) return done();
		speechSynthesis.cancel();
		const u = new SpeechSynthesisUtterance(text);
		u.rate = 1.1;
		u.onend = u.onerror = () => done();
		speechSynthesis.speak(u);
		setTimeout(done, 3000); // never wait forever (no voices, or blocked without a tap on iOS)
	});
}
