import { afterEach, expect, it } from "vitest";
import { createPreset, updatePreset } from "./actions";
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
