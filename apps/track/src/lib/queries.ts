import { useLiveQuery } from "dexie-react-hooks";
import { useSyncExternalStore } from "react";
import type { Group } from "../../shared/schema";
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
