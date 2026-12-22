import { afterEach, expect, it } from "vitest";
import type { Entry, Todo } from "../../shared/schema";
import {
	addTodo,
	clockRange,
	createPreset,
	endEntry,
	isRunning,
	logNow,
	mapsUrl,
	startNow,
	toggleTodo,
	updatePreset,
} from "./actions";
import { todayStr } from "./dates";
import { db, save, wipeLocal } from "./db";

afterEach(wipeLocal);

it("updatePreset carries name/color to the preset's entries", async () => {
	const { id } = await createPreset("g1", { name: "Run", color: "#007aff" });
	const entry = {
		id: "e1",
		createdAt: 1,
		updatedAt: 1,
		deleted: 0 as const,
		presetId: id,
		name: "Run",
		color: "#007aff",
		date: "2026-12-22",
		minutes: 30,
		note: "",
	};
	await save("entries", entry);
	await save("entries", { ...entry, id: "e2", presetId: "other" });

	await updatePreset(id, { color: "#ff3b30" });
	expect(await db.entries.get("e1")).toMatchObject({ name: "Run", color: "#ff3b30" });
	expect((await db.entries.get("e2"))?.color).toBe("#007aff");

	await updatePreset(id, { name: "Jog" });
	expect(await db.entries.get("e1")).toMatchObject({ name: "Jog", color: "#ff3b30" });
});

it("checking a todo logs its activity once; unchecking removes the entry", async () => {
	const p = await createPreset("g1", { name: "Jog", defaultMin: 30 });
	const plain = await addTodo("g1", "2026-12-22", "Buy milk", "");
	const jog = await addTodo("g1", "2026-12-22", "Morning jog", p.id);

	await toggleTodo(plain);
	expect(await db.entries.count()).toBe(0);

	await toggleTodo(jog);
	const done = (await db.todos.get(jog.id)) as Todo;
	const entry = (await db.entries.get(done.entryId)) as Entry;
	expect(done.done).toBe(1);
	expect(entry).toMatchObject({ presetId: p.id, name: "Jog", minutes: 30, note: "Morning jog" });

	await toggleTodo(done);
	expect(await db.todos.get(jog.id)).toMatchObject({ done: 0, entryId: "" });
	expect((await db.entries.get(entry.id))?.deleted).toBe(1);
});

it("checking a rolled-over todo moves it to today", async () => {
	const old = await addTodo("g1", "2000-01-01", "a", "");
	await toggleTodo(old);
	expect((await db.todos.get(old.id))?.date).toBe(todayStr());
});

it("logged entries never run and show only the start unless an end was set", async () => {
	const walk = await logNow(await createPreset("g1", { name: "Walk", defaultMin: 20 }));
	expect(isRunning(walk)).toBe(false);
	expect(walk.timeTo).toBe("");
	expect(clockRange(walk)).toBe(walk.timeFrom);
	// Count-only: end = start keeps it from looking like a timer, still shown as the start.
	const coffee = await logNow(await createPreset("g1", { name: "Coffee", defaultMin: 0 }));
	expect(isRunning(coffee)).toBe(false);
	expect(clockRange(coffee)).toBe(coffee.timeFrom);
	expect(clockRange({ ...walk, timeFrom: "21:00", timeTo: "22:00" })).toBe("21:00–22:00");
});

it("startNow leaves the entry running until endEntry stamps the end", async () => {
	const p = await createPreset("g1", { name: "Read", defaultMin: 30 });
	const started = await startNow(p);
	expect(started).toMatchObject({ minutes: 0, timeTo: "", date: todayStr() });
	expect(isRunning(started)).toBe(true);
	await endEntry(started);
	const ended = (await db.entries.get(started.id)) as Entry;
	expect(isRunning(ended)).toBe(false);
	expect(ended.minutes).toBeGreaterThanOrEqual(1);
});

it("mapsUrl keeps http(s) links and searches anything else", () => {
	expect(mapsUrl("https://maps.app.goo.gl/abc")).toBe("https://maps.app.goo.gl/abc");
	expect(mapsUrl("Tokyo Tower")).toBe(
		"https://www.google.com/maps/search/?api=1&query=Tokyo%20Tower",
	);
	expect(mapsUrl("javascript:alert(1)")).toMatch(/^https:\/\/www\.google\.com\/maps\//);
});
