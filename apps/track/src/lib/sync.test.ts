import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnyRow, Group, PullResponse, SyncPayload } from "../../shared/schema";
import { db, save, update, wipeLocal } from "./db";
import { getSyncState, requestSync, sentKeys } from "./sync";

// Minimal in-memory stand-in for /api/sync with the same LWW + cursor semantics.
function fakeServer() {
	let seq = 0;
	const rows = new Map<string, AnyRow & { table: string; seq: number }>();
	const pushes: SyncPayload[] = [];
	let status = 200;
	const fetch = vi.fn(async (url: string, init?: RequestInit) => {
		if (status !== 200) return new Response("{}", { status });
		if (init?.method === "POST") {
			const body = JSON.parse(init.body as string) as SyncPayload;
			pushes.push(body);
			seq++;
			for (const [table, list] of Object.entries(body))
				for (const r of list as AnyRow[]) {
					const cur = rows.get(`${table}:${r.id}`);
					if (!cur || r.updatedAt > cur.updatedAt)
						rows.set(`${table}:${r.id}`, { ...r, table, seq });
				}
			return Response.json({ ok: true });
		}
		const since = Number(new URL(url, "http://x").searchParams.get("since"));
		const res: PullResponse = { cursor: seq, groups: [], presets: [], entries: [], todos: [] };
		for (const { table, seq: s, ...r } of rows.values())
			if (s > since) (res[table as keyof SyncPayload] as AnyRow[]).push(r as AnyRow);
		return Response.json(res);
	});
	return {
		fetch,
		pushes,
		rows,
		setStatus: (s: number) => {
			status = s;
		},
	};
}

const group = (o: Partial<Group> = {}): Group => ({
	id: "g1",
	name: "Mine",
	emoji: "⭐️",
	sort: 0,
	archived: 0,
	deleted: 0,
	createdAt: 1,
	updatedAt: 1,
	...o,
});

let server: ReturnType<typeof fakeServer>;
beforeEach(async () => {
	await wipeLocal();
	server = fakeServer();
	vi.stubGlobal("fetch", server.fetch);
	vi.stubGlobal("navigator", { onLine: true });
});
afterEach(() => vi.unstubAllGlobals());

describe("save", () => {
	it("stamps updatedAt monotonically and collapses repeat edits into one outbox item", async () => {
		const a = await save("groups", group());
		const b = await save("groups", { ...a, name: "Again" });
		expect(b.updatedAt).toBeGreaterThan(a.updatedAt);
		const outbox = await db.outbox.toArray();
		expect(outbox).toEqual([
			{ key: "groups:g1", table: "groups", id: "g1", updatedAt: b.updatedAt },
		]);
	});
});

describe("update", () => {
	it("merges concurrent edits to different fields instead of overwriting", async () => {
		await save("groups", group());
		await Promise.all([
			update("groups", "g1", { name: "Renamed" }),
			update("groups", "g1", { emoji: "🔥" }),
		]);
		const g = await db.groups.get("g1");
		expect([g?.name, g?.emoji]).toEqual(["Renamed", "🔥"]);
	});

	it("does nothing for a missing row", async () => {
		expect(await update("groups", "nope", { name: "x" })).toBeUndefined();
		expect(await db.outbox.count()).toBe(0);
	});
});

describe("requestSync", () => {
	it("seeds an empty account after the first pull and pushes the seed", async () => {
		await requestSync();
		expect(await db.groups.count()).toBe(2);
		expect(await db.presets.count()).toBe(4);
		expect(await db.outbox.count()).toBe(0);
		expect([...server.rows.keys()]).toContain("presets:seed-workout");
	});

	it("does not seed when the server already has groups", async () => {
		server.rows.set("groups:x", { ...group({ id: "x" }), table: "groups", seq: 1 });
		await requestSync();
		expect((await db.groups.toArray()).map((g) => g.id)).toEqual(["x"]);
	});

	it("pushes local changes, clears the outbox and advances the cursor", async () => {
		await requestSync(); // seed
		await save("groups", group({ name: "Local" }));
		await requestSync();
		expect(await db.outbox.count()).toBe(0);
		expect((server.rows.get("groups:g1") as Group | undefined)?.name).toBe("Local");
		expect((await db.meta.get("cursor"))?.value).toBeGreaterThan(0);
	});

	it("applies newer remote rows and keeps newer local ones", async () => {
		await requestSync();
		const local = await save("groups", group({ id: "mine", name: "local-newer" }));
		server.rows.set("groups:mine", {
			...local,
			name: "remote-older",
			updatedAt: local.updatedAt - 1,
			table: "groups",
			seq: 99,
		});
		server.rows.set("groups:theirs", {
			...group({ id: "theirs", name: "remote", updatedAt: 5 }),
			table: "groups",
			seq: 99,
		});
		await db.outbox.clear(); // simulate local change already pushed
		await requestSync();
		expect((await db.groups.get("mine"))?.name).toBe("local-newer");
		expect((await db.groups.get("theirs"))?.name).toBe("remote");
	});

	it("keeps data and reports signed-out on 401", async () => {
		await save("groups", group());
		server.setStatus(401);
		await requestSync();
		expect(await db.outbox.count()).toBe(1);
		expect(await db.groups.count()).toBe(1);
		expect(getSyncState()).toBe("signed-out");
	});
});

it("reports offline, not error, when the network is unreachable", async () => {
	vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
	await save("groups", group());
	await requestSync();
	expect(getSyncState()).toBe("offline");
	expect(await db.outbox.count()).toBe(1);
});

describe("sentKeys", () => {
	it("keeps outbox items edited again while a push was in flight", () => {
		const sent = new Map([
			["groups:a", 10],
			["groups:b", 10],
		]);
		const current = [
			{ key: "groups:a", table: "groups" as const, id: "a", updatedAt: 10 },
			{ key: "groups:b", table: "groups" as const, id: "b", updatedAt: 11 },
			undefined,
		];
		expect(sentKeys(current, sent)).toEqual(["groups:a"]);
	});
});
