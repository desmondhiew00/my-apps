import { describe, expect, it } from "vitest";
import type { Entry, Preset } from "../../shared/schema";
import {
	activityStats,
	facts,
	intensity,
	isAchieved,
	onThisDay,
	periodRange,
	totalsByDate,
	weeklyMinutes,
} from "./stats";

const e = (date: string, minutes: number, color = "#ff0000", presetId = "p"): Entry => ({
	id: `${date}${minutes}${color}${presetId}`,
	presetId,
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

describe("periodRange", () => {
	it("starts weeks on Sunday and covers month, year, all time", () => {
		expect(periodRange("week", "2026-12-23")).toEqual(["2026-12-20", "2026-12-23"]); // Wed
		expect(periodRange("week", "2026-12-26")).toEqual(["2026-12-20", "2026-12-26"]); // Sat
		expect(periodRange("week", "2026-12-27")).toEqual(["2026-12-27", "2026-12-27"]); // Sun
		expect(periodRange("month", "2026-12-23")).toEqual(["2026-12-01", "2026-12-23"]);
		expect(periodRange("year", "2026-12-23")).toEqual(["2026-01-01", "2026-12-23"]);
		expect(periodRange("all", "2026-12-23")[0] < "1900").toBe(true);
	});
});

describe("activityStats", () => {
	it("totals per activity with days logged and average per logged day", () => {
		const stats = activityStats([
			e("2026-12-01", 30, "#f00", "guitar"),
			e("2026-12-01", 15, "#f00", "guitar"),
			e("2026-12-03", 30, "#f00", "guitar"),
			e("2026-12-02", 100, "#0f0", "gym"),
			e("2026-12-02", 0, "#00f", "coffee"),
			e("2026-12-02", 0, "#00f", "coffee"),
		]);
		expect(stats).toEqual([
			{ presetId: "gym", total: 100, count: 1, days: 1, avgPerDay: 100 },
			{ presetId: "guitar", total: 75, count: 3, days: 2, avgPerDay: 38 },
			{ presetId: "coffee", total: 0, count: 2, days: 1, avgPerDay: 0 },
		]);
	});
});

describe("weeklyMinutes", () => {
	it("buckets into Sunday-start weeks ending this week, ignoring older entries", () => {
		const w = weeklyMinutes(
			[e("2026-12-21", 10), e("2026-12-26", 5), e("2026-12-19", 7), e("2026-01-01", 99)],
			"2026-12-23",
			3,
		);
		expect(w).toEqual([
			{ weekStart: "2026-12-06", minutes: 0 },
			{ weekStart: "2026-12-13", minutes: 7 },
			{ weekStart: "2026-12-20", minutes: 15 },
		]);
	});
});

describe("isAchieved", () => {
	// 2026-12-21 is a Monday.
	const p = (id: string, days: number[], extra: Partial<Preset> = {}): Preset => ({
		id,
		groupId: "g",
		name: id,
		color: "#ff0000",
		icon: "",
		defaultMin: 0,
		days,
		note: "",
		sort: 0,
		archived: 0,
		deleted: 0,
		createdAt: 0,
		updatedAt: 0,
		...extra,
	});
	const mon = "2026-12-21";
	const presets = [p("a", [1]), p("b", [1, 2]), p("c", [2])];

	it("needs every scheduled preset logged", () => {
		expect(isAchieved(mon, presets, [e(mon, 10, "#ff0000", "a")])).toBe(false);
		expect(isAchieved(mon, presets, [e(mon, 10, "#ff0000", "a"), e(mon, 0, "#ff0000", "b")])).toBe(
			true,
		);
	});

	it("is never achieved with nothing scheduled", () => {
		expect(isAchieved("2026-12-20", presets, [])).toBe(false);
	});

	it("ignores archived, deleted and later-created presets", () => {
		const later = new Date("2026-12-22T12:00:00").getTime();
		const extra = [
			p("x", [1], { archived: 1 }),
			p("y", [1], { deleted: 1 }),
			p("z", [1], { createdAt: later }),
		];
		const logged = [e(mon, 10, "#ff0000", "a"), e(mon, 10, "#ff0000", "b")];
		expect(isAchieved(mon, [...presets, ...extra], logged)).toBe(true);
	});

	it("ignores entries on other days", () => {
		expect(isAchieved(mon, [p("a", [1])], [e("2026-12-14", 10, "#ff0000", "a")])).toBe(false);
	});
});

describe("facts", () => {
	it("lists activities most logged first with summed number and time", () => {
		const run = (minutes: number, value: number) => ({
			...e("2026-12-01", minutes, "#f00", "run"),
			name: "Run",
			id: `${minutes}${value}`,
			value,
		});
		const out = facts(
			[run(30, 5), run(20, 2.5), { ...e("2026-12-02", 0, "#f00", "read"), name: "Read" }],
			(id) => (id === "run" ? "km" : ""),
		);
		expect(out.map((f) => f.text)).toEqual(["Run ×2 · 7.5 km · 50m", "Read ×1"]);
	});
});

describe("onThisDay", () => {
	it("goes back a week, a month and a year", () => {
		expect(onThisDay("2026-03-31").map((d) => d.date)).toEqual([
			"2026-03-24",
			"2026-02-28",
			"2025-03-31",
		]);
	});
});
