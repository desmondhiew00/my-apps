import { describe, expect, it } from "vitest";
import type { Entry } from "../../shared/schema";
import { intensity, totalsByDate } from "./stats";

const e = (date: string, minutes: number, color = "#ff0000"): Entry => ({
	id: `${date}${minutes}${color}`,
	presetId: "p",
	name: "x",
	color,
	date,
	minutes,
	note: "",
	deleted: 0,
	createdAt: 0,
	updatedAt: 0,
});

describe("totalsByDate", () => {
	it("sums minutes and collects distinct colours per day", () => {
		const m = totalsByDate([
			e("2026-12-01", 30),
			e("2026-12-01", 20, "#00ff00"),
			e("2026-12-01", 5),
			e("2026-12-02", 10),
		]);
		expect(m.get("2026-12-01")).toEqual({ total: 55, colors: ["#ff0000", "#00ff00"] });
		expect(m.get("2026-12-02")?.total).toBe(10);
	});
});

describe("intensity", () => {
	it("buckets relative to the max", () => {
		expect(intensity(0, 100)).toBe(0);
		expect(intensity(1, 100)).toBe(1);
		expect(intensity(50, 100)).toBe(2);
		expect(intensity(100, 100)).toBe(4);
		expect(intensity(10, 0)).toBe(0);
	});
});
