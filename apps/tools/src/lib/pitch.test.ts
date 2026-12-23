import { expect, test } from "vitest";
import { detectPitch, hzToMidi } from "./pitch";

const SR = 48000;
// Sawtooth-ish tone (rich harmonics, like a string) at hz.
function tone(hz: number, n = 2048) {
	const b = new Float32Array(n);
	for (let i = 0; i < n; i++) {
		const t = i / SR;
		for (let h = 1; h <= 6; h++) b[i] += (0.3 / h) * Math.sin(2 * Math.PI * hz * h * t);
	}
	return b;
}

test.each([
	[82.41, 40], // low E
	[110, 45], // A
	[196, 55], // G string open
	[329.63, 64], // high e
	[1318.5, 88], // 24th fret high e
])("detects %f Hz as MIDI %i", (hz, midi) => {
	const got = detectPitch(tone(hz), SR);
	expect(got).not.toBeNull();
	expect(hzToMidi(got as number)).toBe(midi);
});

test("silence is null", () => {
	expect(detectPitch(new Float32Array(2048), SR)).toBeNull();
});
