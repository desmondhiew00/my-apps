import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Entry, Group, Preset } from "../../shared/schema";
import { buildBackup, importBackup, parseBackup, toCsv } from "./backup";
import { db, remove, save, wipeLocal } from "./db";

const g: Group = {
	id: "g",
	name: "Personal",
	emoji: "🏠",
	sort: 0,
	archived: 0,
	deleted: 0,
	createdAt: 1,
	updatedAt: 1,
};
const p: Preset = {
	id: "p",
	groupId: "g",
	name: "Guitar",
	color: "#af52de",
	icon: "🎸",
	defaultMin: 30,
	days: [],
	note: "",
	sort: 0,
	archived: 0,
	deleted: 0,
	createdAt: 1,
	updatedAt: 1,
};
const e = (id: string, date: string, note = ""): Entry => ({
	id,
	presetId: "p",
	name: "Guitar",
	color: "#af52de",
	date,
	minutes: 30,
	note,
	deleted: 0,
	createdAt: 1,
	updatedAt: 1,
});

beforeEach(async () => {
	vi.stubGlobal("navigator", { onLine: false });
	await wipeLocal();
});

describe("toCsv", () => {
	it("sorts by date and quotes commas, quotes and newlines", () => {
		const csv = toCsv({
			groups: [g],
			presets: [p],
			entries: [e("2", "2026-12-02", 'say "hi", ok\n- [x] a'), e("1", "2026-12-01")],
		});
		expect(csv.split("\n")[0]).toBe("date,group,activity,minutes,note");
		expect(csv.split("\n")[1]).toBe("2026-12-01,Personal,Guitar,30,");
		expect(csv).toContain('2026-12-02,Personal,Guitar,30,"say ""hi"", ok\n- [x] a"');
	});
});

describe("backup round trip", () => {
	it("exports live rows and restores them, including ones deleted since", async () => {
		await save("groups", g);
		await save("presets", p);
		await save("entries", e("1", "2026-12-01"));
		const backup = JSON.parse(JSON.stringify(await buildBackup()));
		expect(backup.entries).toHaveLength(1);

		await remove("entries", "1");
		await save("entries", e("2", "2026-12-02")); // created after the backup: untouched
		const n = await importBackup(parseBackup(backup));
		expect(n).toBe(3);
		expect((await db.entries.get("1"))?.deleted).toBe(0);
		expect(await db.entries.get("2")).toBeDefined();

		// safe to repeat
		await importBackup(parseBackup(backup));
		expect(await db.entries.count()).toBe(2);
	});

	it("rejects foreign or corrupt files", () => {
		expect(() => parseBackup({ foo: 1 })).toThrow("Not a Logpile (track) backup");
		expect(() =>
			parseBackup({
				app: "track",
				version: 1,
				groups: [g],
				presets: [],
				entries: [{ ...e("1", "bad-date") }],
			}),
		).toThrow("Invalid entries row #1");
	});
});
