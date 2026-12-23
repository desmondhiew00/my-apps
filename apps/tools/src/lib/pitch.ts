// Monophonic pitch detection (YIN) for a guitar note, plus a mic hook that reports stable notes.
import { useEffect, useRef, useState } from "react";

const MIN_HZ = 70; // below low E (82 Hz) with margin
const MAX_HZ = 1400; // above 24th fret high e (1319 Hz)

/** Fundamental frequency of `buf`, or null when silent / unpitched. */
export function detectPitch(
	buf: Float32Array,
	sampleRate: number,
	threshold = 0.15,
): number | null {
	let rms = 0;
	for (const v of buf) rms += v * v;
	if (Math.sqrt(rms / buf.length) < 0.01) return null;

	const half = buf.length >> 1;
	const minTau = Math.floor(sampleRate / MAX_HZ);
	const maxTau = Math.min(half - 1, Math.ceil(sampleRate / MIN_HZ));
	// Cumulative mean normalised difference
	const d = new Float32Array(maxTau + 1);
	let sum = 0;
	d[0] = 1;
	for (let tau = 1; tau <= maxTau; tau++) {
		let diff = 0;
		for (let i = 0; i < half; i++) {
			const x = buf[i] - buf[i + tau];
			diff += x * x;
		}
		sum += diff;
		d[tau] = sum ? (diff * tau) / sum : 1;
	}
	for (let tau = minTau; tau < maxTau; tau++) {
		if (d[tau] >= threshold) continue;
		while (tau + 1 < maxTau && d[tau + 1] < d[tau]) tau++;
		// Parabolic interpolation around the dip for sub-sample accuracy
		const [a, b, c] = [d[tau - 1], d[tau], d[tau + 1]];
		const shift = (a - c) / (2 * (a - 2 * b + c)) || 0;
		return sampleRate / (tau + shift);
	}
	return null;
}

export const hzToMidi = (hz: number) => Math.round(69 + 12 * Math.log2(hz / 440));

const STABLE_MS = 150;

/**
 * While `on`, listens to the default audio input and calls `onNote(midi)` once each time a
 * new note has held steady for STABLE_MS. Returns the note currently heard (for display).
 */
export function useMicNotes(on: boolean, onNote: (midi: number) => void) {
	const [heard, setHeard] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);
	const cb = useRef(onNote);
	cb.current = onNote;

	useEffect(() => {
		if (!on) return;
		let stop = false;
		let raf = 0;
		let stream: MediaStream | undefined;
		let ctx: AudioContext | undefined;
		(async () => {
			try {
				// Browser voice processing distorts pitch: turn it all off.
				stream = await navigator.mediaDevices.getUserMedia({
					audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
				});
			} catch {
				setError("Microphone blocked. Allow it in the browser's site settings.");
				return;
			}
			if (stop) {
				for (const t of stream.getTracks()) t.stop();
				return;
			}
			setError(null);
			ctx = new AudioContext();
			await ctx.resume();
			const analyser = ctx.createAnalyser();
			analyser.fftSize = 2048;
			ctx.createMediaStreamSource(stream).connect(analyser);
			const buf = new Float32Array(analyser.fftSize);
			let cand: number | null = null;
			let since = 0;
			let fired: number | null = null;
			const loop = () => {
				if (stop || !ctx) return;
				analyser.getFloatTimeDomainData(buf);
				const hz = detectPitch(buf, ctx.sampleRate);
				const midi = hz ? hzToMidi(hz) : null;
				const now = performance.now();
				if (midi !== cand) {
					cand = midi;
					since = now;
					if (midi === null) fired = null; // silence re-arms the same note
				} else if (midi !== null && midi !== fired && now - since >= STABLE_MS) {
					fired = midi;
					setHeard(midi);
					cb.current(midi);
				}
				raf = requestAnimationFrame(loop);
			};
			loop();
		})();
		return () => {
			stop = true;
			cancelAnimationFrame(raf);
			for (const t of stream?.getTracks() ?? []) t.stop();
			ctx?.close();
			setHeard(null);
		};
	}, [on]);

	return { heard, error };
}
