import { expect, test } from "vitest";
import { spokenQuestion } from "./sfx";

test("letters never precede a word", () => {
	expect(spokenQuestion(9, 4)).toBe("A. string A.");
	expect(spokenQuestion(10, 5)).toBe("A. Sharp. low E string.");
	expect(spokenQuestion(7, 0)).toBe("G. high E string.");
});
