import { describe, expect, it } from "vitest";
import { formatMinutes, toDateStr, weekdayOf } from "./dates";

describe("dates", () => {
	it("formats local dates without UTC shifts", () => {
		expect(toDateStr(new Date(2026, 0, 1, 23, 59))).toBe("2026-01-01");
		expect(toDateStr(new Date(2026, 11, 31, 0, 1))).toBe("2026-12-31");
	});

	it("gets the weekday of a date string in local time", () => {
		expect(weekdayOf("2026-12-21")).toBe(1); // Monday
		expect(weekdayOf("2026-12-27")).toBe(0); // Sunday
	});

	it("formats minutes", () => {
		expect(formatMinutes(0)).toBe("0m");
		expect(formatMinutes(45)).toBe("45m");
		expect(formatMinutes(60)).toBe("1h");
		expect(formatMinutes(750)).toBe("12h 30m");
	});
});
