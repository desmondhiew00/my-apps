import { Dexie, type EntityTable } from "dexie";
import type { Entry, Group, Preset, TableName, Tables } from "../../shared/schema";

/** A pending local change. Keyed per row so repeated edits collapse into one push. */
export type OutboxItem = { key: string; table: TableName; id: string; updatedAt: number };

export const db = new Dexie("track") as Dexie & {
	groups: EntityTable<Group, "id">;
	presets: EntityTable<Preset, "id">;
	entries: EntityTable<Entry, "id">;
	outbox: EntityTable<OutboxItem, "key">;
	meta: EntityTable<{ key: string; value: number }, "key">;
};

db.version(1).stores({
	groups: "id, sort",
	presets: "id, groupId, sort",
	entries: "id, date, presetId",
	outbox: "key",
	meta: "key",
});

let onWrite = () => {};
/** sync.ts registers itself here so writes trigger a push without a circular import. */
export const setOnWrite = (fn: () => void) => {
	onWrite = fn;
};

/**
 * The only way the app writes synced data: stamps updatedAt, queues the row for push.
 * updatedAt always moves forward, even if the clock goes backwards.
 */
export async function save<T extends TableName>(table: T, row: Tables[T]): Promise<Tables[T]> {
	const saved = await db.transaction("rw", db.table(table), db.outbox, async () => {
		const prev = (await db.table(table).get(row.id)) as Tables[T] | undefined;
		const next = { ...row, updatedAt: Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1) };
		await db.table(table).put(next);
		await db.outbox.put({
			key: `${table}:${row.id}`,
			table,
			id: row.id,
			updatedAt: next.updatedAt,
		});
		return next;
	});
	onWrite();
	return saved;
}

/** Soft delete: tombstones sync so other devices delete too. */
export async function remove<T extends TableName>(table: T, id: string) {
	const row = (await db.table(table).get(id)) as Tables[T] | undefined;
	if (row) await save(table, { ...row, deleted: 1 });
}

export async function wipeLocal() {
	await db.transaction("rw", db.tables, () => Promise.all(db.tables.map((t) => t.clear())));
}
