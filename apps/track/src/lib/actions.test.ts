import { afterEach, expect, it } from "vitest";
import type { Entry, Todo } from "../../shared/schema";
import {
	addTodo,
	createPreset,
	mapsUrl,
	moveUnfinished,
	toggleTodo,
	updatePreset,
} from "./actions";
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

it("moveUnfinished brings earlier open todos of the group to the date", async () => {
	const old = await addTodo("g1", "2026-12-20", "a", "");
	const doneOld = await addTodo("g1", "2026-12-20", "b", "");
	await toggleTodo(doneOld);
	const other = await addTodo("g2", "2026-12-20", "c", "");
	expect(await moveUnfinished("g1", "2026-12-22")).toBe(1);
	expect((await db.todos.get(old.id))?.date).toBe("2026-12-22");
	expect((await db.todos.get(doneOld.id))?.date).toBe("2026-12-20");
	expect((await db.todos.get(other.id))?.date).toBe("2026-12-20");
});

it("mapsUrl keeps http(s) links and searches anything else", () => {
	expect(mapsUrl("https://maps.app.goo.gl/abc")).toBe("https://maps.app.goo.gl/abc");
	expect(mapsUrl("Tokyo Tower")).toBe(
		"https://www.google.com/maps/search/?api=1&query=Tokyo%20Tower",
	);
	expect(mapsUrl("javascript:alert(1)")).toMatch(/^https:\/\/www\.google\.com\/maps\//);
});
