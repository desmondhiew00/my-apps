import { Dexie, type EntityTable } from "dexie";
import type { Entry, Group, Preset, TableName, Tables, Todo } from "../../shared/schema";

/** A pending local change. Keyed per row so repeated edits collapse into one push. */
export type OutboxItem = { key: string; table: TableName; id: string; updatedAt: number };

export const db = new Dexie("track") as Dexie & {
	groups: EntityTable<Group, "id">;
	presets: EntityTable<Preset, "id">;
	entries: EntityTable<Entry, "id">;
	todos: EntityTable<Todo, "id">;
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
db.version(2).stores({ todos: "id, date" });

let onWrite = () => {};
/** sync.ts registers itself here so writes trigger a push without a circular import. */
export const setOnWrite = (fn: () => void) => {
	onWrite = fn;
};

/**
 * The only way the app writes synced data: stamps updatedAt, queues the row for push.
 * `build` gets the row as currently stored, inside the transaction, so concurrent edits to
 * different fields don't overwrite each other. updatedAt always moves forward.
 */
async function write<T extends TableName>(
	table: T,
	id: string,
	build: (prev: Tables[T] | undefined) => Tables[T] | undefined,
): Promise<Tables[T] | undefined> {
	const saved = await db.transaction("rw", db.table(table), db.outbox, async () => {
		const prev = (await db.table(table).get(id)) as Tables[T] | undefined;
		const row = build(prev);
		if (!row) return undefined;
		const next = { ...row, updatedAt: Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1) };
		await db.table(table).put(next);
		await db.outbox.put({ key: `${table}:${id}`, table, id, updatedAt: next.updatedAt });
		return next;
	});
	if (saved) onWrite();
	return saved;
}

/** Writes a whole row (new rows, imports). */
export const save = <T extends TableName>(table: T, row: Tables[T]) =>
	write(table, row.id, () => row) as Promise<Tables[T]>;

/** Merges changes onto the latest stored row. Use this for edits. */
export const update = <T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) =>
	write(table, id, (prev) => prev && { ...prev, ...patch });

/** Soft delete: tombstones sync so other devices delete too. */
export const remove = (table: TableName, id: string) => update(table, id, { deleted: 1 });

export async function wipeLocal() {
	await db.transaction("rw", db.tables, () => Promise.all(db.tables.map((t) => t.clear())));
}
