import { useLiveQuery } from "dexie-react-hooks";
import { useSyncExternalStore } from "react";
import type { Group } from "../../shared/schema";
import { todayStr } from "./dates";
import { db } from "./db";

/** All non-deleted groups (archived included), in display order. */
export const useGroups = () =>
	useLiveQuery(
		() =>
			db.groups
				.orderBy("sort")
				.filter((g) => !g.deleted)
				.toArray(),
		[],
	);

export const useGroup = (id: string) => useLiveQuery(() => db.groups.get(id), [id]);
export const usePreset = (id: string) => useLiveQuery(() => db.presets.get(id), [id]);

/** Non-deleted presets of a group (archived included), in display order. */
export const usePresets = (groupId: string | undefined) =>
	useLiveQuery(
		() =>
			groupId
				? db.presets
						.where("groupId")
						.equals(groupId)
						.filter((p) => !p.deleted)
						.sortBy("sort")
				: [],
		[groupId],
	);

// Active group: remembered per device in localStorage.
const KEY = "track.activeGroup";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
	listeners.add(l);
	return () => listeners.delete(l);
};
export function setActiveGroup(id: string) {
	localStorage.setItem(KEY, id);
	for (const l of listeners) l();
}

/** The remembered group if it still exists and isn't archived, else the first usable one. */
export function useActiveGroup(): Group | undefined {
	const id = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY));
	const groups = useGroups()?.filter((g) => !g.archived);
	return groups?.find((g) => g.id === id) ?? groups?.[0];
}

/** Non-deleted entries on a date, oldest first. */
export const useEntriesOn = (date: string) =>
	useLiveQuery(
		() =>
			db.entries
				.where("date")
				.equals(date)
				.filter((e) => !e.deleted)
				.sortBy("createdAt"),
		[date],
	);

export const useEntry = (id: string) => useLiveQuery(() => db.entries.get(id), [id]);

/** All presets by id (including archived/deleted) for looking up icons and groups of entries. */
export const usePresetMap = () =>
	useLiveQuery(async () => new Map((await db.presets.toArray()).map((p) => [p.id, p])), []);

/** Non-deleted entries with from <= date <= to. */
export const useEntriesBetween = (from: string, to: string) =>
	useLiveQuery(
		() =>
			db.entries
				.where("date")
				.between(from, to, true, true)
				.filter((e) => !e.deleted)
				.toArray(),
		[from, to],
	);

/**
 * A group's todos for a date, in the order added. On today, unfinished todos from earlier
 * days roll over silently: no "overdue", they just keep showing until checked.
 */
export const useTodos = (groupId: string | undefined, date: string) =>
	useLiveQuery(() => {
		const today = date === todayStr();
		return db.todos
			.where("date")
			.between(today ? "" : date, date, true, true)
			.filter((t) => !t.deleted && t.groupId === groupId && (t.date === date || !t.done))
			.sortBy("createdAt");
	}, [groupId, date]);

/** Non-deleted todos (all groups) with from <= date <= to. */
export const useTodosBetween = (from: string, to: string) =>
	useLiveQuery(
		() =>
			db.todos
				.where("date")
				.between(from, to, true, true)
				.filter((t) => !t.deleted)
				.toArray(),
		[from, to],
	);

/** Entries whose name or note contains `text` (case-insensitive), newest first. */
export const useEntrySearch = (text: string) =>
	useLiveQuery(async () => {
		const q = text.trim().toLowerCase();
		if (!q) return [];
		// ponytail: full scan; fine for years of personal logs, add a word index if it lags.
		const hits = await db.entries
			.filter((e) => !e.deleted && `${e.name}\n${e.note}`.toLowerCase().includes(q))
			.toArray();
		return hits.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
	}, [text]);
