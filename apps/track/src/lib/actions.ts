import type { Group, Preset, Todo } from "../../shared/schema";
import { todayStr } from "./dates";
import { db, remove, save, update } from "./db";
import { uncheckAll } from "./tasks";

const now = () => Date.now();
const base = () => ({
	id: crypto.randomUUID(),
	createdAt: now(),
	updatedAt: now(),
	deleted: 0 as const,
});

const nextSort = (rows: { sort: number }[]) => Math.max(-1, ...rows.map((r) => r.sort)) + 1;

export async function createGroup() {
	const groups = await db.groups.toArray();
	return save("groups", {
		...base(),
		name: "New group",
		emoji: "📁",
		sort: nextSort(groups),
		archived: 0,
	});
}

export async function createPreset(groupId: string, patch: Partial<Preset> = {}) {
	const presets = await db.presets.where("groupId").equals(groupId).toArray();
	return save("presets", {
		...base(),
		groupId,
		name: "New activity",
		color: "#007aff",
		icon: "⭐️",
		defaultMin: 30,
		days: [],
		note: "",
		sort: nextSort(presets),
		archived: 0,
		...patch,
	});
}

/** Updates a preset; name/color edits carry over to its logged entries. */
export async function updatePreset(id: string, patch: Partial<Preset>) {
	await update("presets", id, patch);
	const { name, color } = patch;
	if (name === undefined && color === undefined) return;
	const entries = await db.entries.where("presetId").equals(id).toArray();
	for (const e of entries)
		if (!e.deleted)
			await update("entries", e.id, { ...(name && { name }), ...(color && { color }) });
}

/** Swaps an item with its neighbour in the given direction. */
export async function move<T extends "groups" | "presets">(
	table: T,
	list: (T extends "groups" ? Group : Preset)[],
	index: number,
	dir: -1 | 1,
) {
	const a = list[index];
	const b = list[index + dir];
	if (!a || !b) return;
	// Equal sorts (e.g. after concurrent inserts) wouldn't swap; fall back to positions.
	const [sa, sb] = a.sort === b.sort ? [index, index + dir] : [a.sort, b.sort];
	await update(table, a.id, { sort: sb } as Partial<Group & Preset>);
	await update(table, b.id, { sort: sa } as Partial<Group & Preset>);
}

async function deleteEntriesOf(presetIds: string[]) {
	const entries = await db.entries.where("presetId").anyOf(presetIds).toArray();
	for (const e of entries) if (!e.deleted) await remove("entries", e.id);
}

/** Tombstones the preset and its entries. */
export async function deletePreset(preset: Preset) {
	await deleteEntriesOf([preset.id]);
	await remove("presets", preset.id);
}

/** Tombstones the group, its presets and their entries. */
export async function deleteGroup(group: Group) {
	const presets = await db.presets.where("groupId").equals(group.id).toArray();
	await deleteEntriesOf(presets.map((p) => p.id));
	for (const p of presets) if (!p.deleted) await remove("presets", p.id);
	await remove("groups", group.id);
}

export const countEntries = (presetIds: string[]) =>
	db.entries
		.where("presetId")
		.anyOf(presetIds)
		.filter((e) => !e.deleted)
		.count();

export const addTodo = (groupId: string, date: string, text: string, presetId: string) =>
	save("todos", { ...base(), groupId, date, text, presetId, done: 0, entryId: "" });

/** Checking a todo linked to an activity logs it; unchecking deletes that entry again. */
export async function toggleTodo(todo: Todo) {
	if (todo.done) {
		if (todo.entryId) await remove("entries", todo.entryId);
		return update("todos", todo.id, { done: 0, entryId: "" });
	}
	const p = todo.presetId ? await db.presets.get(todo.presetId) : undefined;
	let entryId = "";
	if (p && !p.deleted) {
		// Ticking tomorrow's item early means it was done today.
		const today = todayStr();
		const entry = await save("entries", {
			...base(),
			presetId: p.id,
			name: p.name,
			color: p.color,
			date: todo.date > today ? today : todo.date,
			minutes: p.defaultMin,
			timeFrom: "",
			timeTo: "",
			note: todo.text === p.name ? uncheckAll(p.note) : todo.text,
		});
		entryId = entry.id;
	}
	return update("todos", todo.id, { done: 1, entryId });
}

/** Moves the group's unchecked todos from earlier days onto `date`; returns how many. */
export async function moveUnfinished(groupId: string, date: string) {
	const open = await db.todos
		.where("date")
		.below(date)
		.filter((t) => !t.deleted && !t.done && t.groupId === groupId)
		.toArray();
	for (const t of open) await update("todos", t.id, { date });
	return open.length;
}

/** Google Maps link for a todo's place: pasted http(s) links open as-is, anything else is searched. */
export const mapsUrl = (place: string) =>
	/^https?:\/\//i.test(place)
		? place
		: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
