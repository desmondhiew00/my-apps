import type { Group, Preset } from "../../shared/schema";
import { db } from "./db";

// Fixed ids + updatedAt=1: two devices seeding at once produce identical rows that merge
// cleanly, and any real edit (updatedAt=now) wins over the seed.
const t = { createdAt: 1, updatedAt: 1, deleted: 0, archived: 0 } as const;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const groups: Group[] = [
	{ ...t, id: "seed-personal", name: "Personal", emoji: "🏠", sort: 0 },
	{ ...t, id: "seed-work", name: "Work", emoji: "💼", sort: 1 },
];

const preset = (
	p: Pick<Preset, "id" | "name" | "icon" | "color" | "defaultMin" | "days" | "sort">,
): Preset => ({
	...t,
	groupId: "seed-personal",
	note: "",
	...p,
});

const presets: Preset[] = [
	preset({
		id: "seed-workout",
		name: "Workout",
		icon: "🏋️",
		color: "#ff9500",
		defaultMin: 50,
		days: [1, 2, 4, 5],
		sort: 0,
	}),
	preset({
		id: "seed-guitar",
		name: "Guitar",
		icon: "🎸",
		color: "#af52de",
		defaultMin: 30,
		days: EVERY_DAY,
		sort: 1,
	}),
	preset({
		id: "seed-mobility",
		name: "Desk mobility",
		icon: "🧘",
		color: "#34c759",
		defaultMin: 8,
		days: EVERY_DAY,
		sort: 2,
	}),
	preset({
		id: "seed-walk",
		name: "Walk",
		icon: "🚶",
		color: "#007aff",
		defaultMin: 20,
		days: [],
		sort: 3,
	}),
];

/** Called after the first full pull: seeds only if the account has never had any group. */
export function seedIfEmpty(): Promise<boolean> {
	return db.transaction("rw", db.groups, db.presets, db.outbox, async () => {
		if ((await db.groups.count()) > 0) return false;
		await db.groups.bulkPut(groups);
		await db.presets.bulkPut(presets);
		await db.outbox.bulkPut([
			...groups.map((r) => ({
				key: `groups:${r.id}`,
				table: "groups" as const,
				id: r.id,
				updatedAt: 1,
			})),
			...presets.map((r) => ({
				key: `presets:${r.id}`,
				table: "presets" as const,
				id: r.id,
				updatedAt: 1,
			})),
		]);
		return true;
	});
}
