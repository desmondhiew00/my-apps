import { expect, test } from "vitest";
import { keyToPc, nextUnsolved, noteAt, targets, weightedPick } from "./fretboard";

test("note math", () => {
	expect(noteAt(5, 0)).toBe(4); // low E
	expect(noteAt(5, 3)).toBe(7); // G
	expect(noteAt(4, 2)).toBe(11); // A string → B
	expect(noteAt(2, 2)).toBe(9); // G string → A
	expect(noteAt(0, 12)).toBe(4); // octave
});

test("keyToPc", () => {
	expect(keyToPc("C", false)).toBe(0);
	expect(keyToPc("c", true)).toBe(1);
	expect(keyToPc("b", true)).toBe(0);
	expect(keyToPc("x", false)).toBeNull();
});

test("targets: naturals only, string filter", () => {
	expect(targets(0, 12, false, [0, 0, 0, 0, 0, 1])).toEqual([
		"5-0",
		"5-1",
		"5-3",
		"5-5",
		"5-7",
		"5-8",
		"5-10",
		"5-12",
	]);
	expect(targets(0, 12, false)).toHaveLength(48);
	expect(targets(12, 0, true)).toHaveLength(78);
});

test("nextUnsolved wraps and ends", () => {
	const list = targets(0, 1, false, [0, 0, 0, 0, 0, 1]); // 5-0, 5-1
	expect(nextUnsolved(list, "5-1", () => false)).toBe("5-0");
	expect(nextUnsolved(list, "5-0", (k) => k === "5-0")).toBe("5-1");
	expect(nextUnsolved(list, "5-0", () => true)).toBeUndefined();
});

test("weightedPick favours misses and skips last", () => {
	const pool = ["0-0", "0-1"] as const;
	expect(weightedPick([...pool], {}, "0-0")).toBe("0-1");
	// weights 1 vs 10: r just past the first weight lands on the missed spot
	const misses = { "0-1": 3 };
	expect(weightedPick([...pool], misses, null, () => 0.05)).toBe("0-0");
	expect(weightedPick([...pool], misses, null, () => 0.5)).toBe("0-1");
});
