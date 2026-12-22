import { format } from "date-fns";
import type { Entry, Group, Preset, Todo } from "../../shared/schema";
import { minutesBetween, todayStr } from "./dates";
import { db, remove, save, update } from "./db";
import { uncheckAll } from "./tasks";

const now = () => Date.now();
const base = () => ({
	id: crypto.randomUUID(),
	createdAt: now(),
	updatedAt: now(),
	deleted: 0 as const,
});

/** Logpile's campfire colours: earthy, muted, readable on warm paper. Any other via the picker. */
export const COLORS: [string, string][] = [
	["#c4531e", "Ember"],
	["#4a6fa5", "Blue"],
	["#5e7d3a", "Green"],
	["#b97a12", "Orange"],
	["#b0432d", "Red"],
	["#7a5c8e", "Purple"],
	["#b85772", "Pink"],
	["#3a7f7a", "Teal"],
	["#7a7068", "Gray"],
];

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
		color: COLORS[0][0],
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

/** A new entry for a preset on `date`: its default minutes and a fresh copy of its checklist. */
export const entryFrom = (p: Preset, date: string, patch: Partial<Entry> = {}): Entry => ({
	...base(),
	presetId: p.id,
	name: p.name,
	color: p.color,
	date,
	minutes: p.defaultMin,
	timeFrom: "",
	timeTo: "",
	value: 0,
	note: uncheckAll(p.note),
	...patch,
});

const clock = () => format(new Date(), "HH:mm");

/** "HH:MM" shifted by `min` minutes, wrapping past midnight. */
export function shiftClock(hhmm: string, min: number) {
	const t = (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + min + 1440 * 2) % 1440;
	return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/**
 * A logged (not timed) entry: a start time alone never makes a running timer, so a missing
 * end becomes start + minutes. Only startNow leaves the end open.
 */
export const closeTimes = (e: Entry): Entry =>
	e.timeFrom && !e.timeTo ? { ...e, timeTo: shiftClock(e.timeFrom, e.minutes) } : e;

/** One tap, no sheet: finished just now, with the preset's default length. */
export const logNow = (p: Preset) =>
	save(
		"entries",
		entryFrom(p, todayStr(), { timeFrom: shiftClock(clock(), -p.defaultMin), timeTo: clock() }),
	);

/** Starts a timer: a start time with no end; End stamps the end and the minutes. */
export const startNow = (p: Preset) =>
	save("entries", entryFrom(p, todayStr(), { minutes: 0, timeFrom: clock() }));

/** Running = started today with a timer: no end and no minutes yet (older logs had a start only). */
export const isRunning = (e: Entry) =>
	!!e.timeFrom && !e.timeTo && !e.minutes && e.date === todayStr();

export function endEntry(e: Entry) {
	const timeTo = clock();
	// At least a minute, so a quick start/end still reads as timed.
	return update("entries", e.id, {
		timeTo,
		minutes: Math.max(1, minutesBetween(e.timeFrom ?? timeTo, timeTo)),
	});
}

/**
 * Checking a todo linked to an activity logs it; unchecking deletes that entry again.
 * A rolled-over todo checked today moves to today, so it stays where it was done.
 */
export async function toggleTodo(todo: Todo) {
	if (todo.done) {
		if (todo.entryId) await remove("entries", todo.entryId);
		return update("todos", todo.id, { done: 0, entryId: "" });
	}
	const today = todayStr();
	const date = todo.date < today ? today : todo.date;
	const p = todo.presetId ? await db.presets.get(todo.presetId) : undefined;
	let entryId = "";
	if (p && !p.deleted) {
		// Ticking tomorrow's item early means it was done today.
		const entry = await save(
			"entries",
			entryFrom(p, date > today ? today : date, {
				...(todo.text !== p.name && { note: todo.text }),
			}),
		);
		entryId = entry.id;
	}
	return update("todos", todo.id, { done: 1, entryId, date });
}

/** Google Maps link for a todo's place: pasted http(s) links open as-is, anything else is searched. */
export const mapsUrl = (place: string) =>
	/^https?:\/\//i.test(place)
		? place
		: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
