import { useLiveQuery } from "dexie-react-hooks";
import { useSyncExternalStore } from "react";
import { type AnyRow, MAX_PUSH_ROWS, type PullResponse, TABLES } from "../../shared/schema";
import { ApiError, api } from "./api";
import { db, type OutboxItem, setOnWrite } from "./db";
import { seedIfEmpty } from "./seed";

/** Last-write-wins. Ties keep local: same updatedAt means it's the same write echoed back. */
export const remoteWins = (local: AnyRow | undefined, remote: AnyRow) =>
	!local || remote.updatedAt > local.updatedAt;

/** Outbox items to clear after a push: only those not edited again while the push was in flight. */
export const sentKeys = (current: (OutboxItem | undefined)[], sent: Map<string, number>) =>
	current.filter((o): o is OutboxItem => !!o && sent.get(o.key) === o.updatedAt).map((o) => o.key);

async function push() {
	for (;;) {
		const items = await db.outbox.limit(MAX_PUSH_ROWS).toArray();
		if (!items.length) return;
		const payload: Record<string, AnyRow[]> = {};
		const sent = new Map<string, number>();
		for (const item of items) {
			const row = (await db.table(item.table).get(item.id)) as AnyRow | undefined;
			if (!row) continue;
			const list = payload[item.table] ?? [];
			list.push(row);
			payload[item.table] = list;
			sent.set(item.key, row.updatedAt);
		}
		await api("/sync", { body: payload });
		await db.transaction("rw", db.outbox, async () => {
			const current = await db.outbox.bulkGet([...sent.keys()]);
			await db.outbox.bulkDelete(sentKeys(current, sent));
		});
		if (items.length < MAX_PUSH_ROWS) return;
	}
}

async function pull() {
	const since = (await db.meta.get("cursor"))?.value ?? 0;
	const res = await api<PullResponse>(`/sync?since=${since}`);
	await db.transaction("rw", [db.groups, db.presets, db.entries, db.meta], async () => {
		for (const t of TABLES) {
			const rows: AnyRow[] = res[t];
			if (!rows.length) continue;
			const locals = (await db.table(t).bulkGet(rows.map((r) => r.id))) as (AnyRow | undefined)[];
			await db.table(t).bulkPut(rows.filter((r, i) => remoteWins(locals[i], r)));
		}
		await db.meta.put({ key: "cursor", value: res.cursor });
	});
	// Seed rows sit in the outbox; run again to push them.
	if (since === 0 && (await seedIfEmpty())) again = true;
}

// --- status store -------------------------------------------------------------------------

export type SyncState = "idle" | "syncing" | "offline" | "signed-out" | "error";
let state: SyncState = "idle";
const listeners = new Set<() => void>();
const setState = (s: SyncState) => {
	state = s;
	for (const l of listeners) l();
};
export const getSyncState = () => state;
const subscribe = (l: () => void) => {
	listeners.add(l);
	return () => listeners.delete(l);
};

/** Sync state plus number of local changes not yet pushed. */
export function useSyncStatus() {
	const s = useSyncExternalStore(subscribe, getSyncState);
	const pending = useLiveQuery(() => db.outbox.count(), [], 0);
	return { state: s, pending };
}

// --- runner -------------------------------------------------------------------------------

let running: Promise<void> | null = null;
let again = false;

async function syncOnce() {
	if (!navigator.onLine) return setState("offline");
	setState("syncing");
	try {
		await push();
		await pull();
		setState("idle");
	} catch (e) {
		// fetch rejects (TypeError) when the network is unreachable, even if navigator.onLine says otherwise.
		if (!(e instanceof ApiError)) setState("offline");
		else setState(e.status === 401 ? "signed-out" : "error");
	}
}

/** Push then pull. Calls during a run are coalesced into one more run afterwards. */
export function requestSync(): Promise<void> {
	if (running) {
		again = true;
		return running;
	}
	running = (async () => {
		do {
			again = false;
			await syncOnce();
		} while (again && state !== "signed-out");
	})().finally(() => {
		running = null;
	});
	return running;
}

setOnWrite(() => {
	if (state !== "signed-out") requestSync();
});

/** Starts background sync: now, on focus, on reconnect, and every minute while visible. */
export function startSync() {
	const visible = () => document.visibilityState === "visible";
	const onVisible = () => visible() && requestSync();
	const onOffline = () => setState("offline");
	document.addEventListener("visibilitychange", onVisible);
	window.addEventListener("online", onVisible);
	window.addEventListener("offline", onOffline);
	const timer = setInterval(onVisible, 60_000);
	requestSync();
	return () => {
		document.removeEventListener("visibilitychange", onVisible);
		window.removeEventListener("online", onVisible);
		window.removeEventListener("offline", onOffline);
		clearInterval(timer);
	};
}
