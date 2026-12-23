let ctx: AudioContext | undefined;
export const audioCtx = () => (ctx ??= new AudioContext());

/** Karplus–Strong plucked string at a MIDI note. No samples needed. */
export function pluck(midi: number) {
	const ctx = audioCtx();
	const hz = 440 * 2 ** ((midi - 69) / 12);
	const sr = ctx.sampleRate;
	const n = Math.round(sr / hz);
	const len = Math.floor(sr * 1.6);
	const buf = ctx.createBuffer(1, len, sr);
	const d = buf.getChannelData(0);
	for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
	for (let i = n; i < len; i++) d[i] = 0.996 * 0.5 * (d[i - n] + d[i - n + 1]);
	const src = ctx.createBufferSource();
	const gain = ctx.createGain();
	gain.gain.value = 0.3;
	src.buffer = buf;
	src.connect(gain).connect(ctx.destination);
	src.start();
}
