import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { Entry, Group, Preset, PullResponse, Todo } from "../shared/schema";
import { hashToken } from "../worker/auth";

const COOKIE = "sid=sync-test";

const call = (path: string, init: RequestInit = {}, cookie = COOKIE) =>
	exports.default.fetch(
		new Request(`http://localhost/api${path}`, {
			...init,
			headers: { "content-type": "application/json", cookie },
		}),
	);
const push = (body: unknown) => call("/sync", { method: "POST", body: JSON.stringify(body) });
const pull = async (since = 0) => (await call(`/sync?since=${since}`)).json<PullResponse>();

const group = (o: Partial<Group> = {}): Group => ({
	id: "g1",
	name: "Personal",
	emoji: "🏠",
	sort: 0,
	archived: 0,
	deleted: 0,
	createdAt: 1,
	updatedAt: 100,
	...o,
});
const preset = (o: Partial<Preset> = {}): Preset => ({
	id: "p1",
	groupId: "g1",
	name: "Workout",
	color: "#ff9500",
	icon: "🏋️",
	defaultMin: 50,
	days: [1, 2, 4, 5],
	note: "- [ ] squats",
	unit: "",
	sort: 0,
	archived: 0,
	deleted: 0,
	createdAt: 1,
	updatedAt: 100,
	...o,
});
const entry = (o: Partial<Entry> = {}): Entry => ({
	id: "e1",
	presetId: "p1",
	name: "Workout",
	color: "#ff9500",
	date: "2026-12-21",
	minutes: 50,
	timeFrom: "",
	timeTo: "",
	value: 0,
	note: "",
	deleted: 0,
	createdAt: 1,
	updatedAt: 100,
	...o,
});
const todo = (o: Partial<Todo> = {}): Todo => ({
	id: "t1",
	groupId: "g1",
	date: "2026-12-22",
	text: "Morning jog",
	done: 1,
	presetId: "p1",
	entryId: "e1",
	note: "",
	place: "Tokyo Tower",
	deleted: 0,
	createdAt: 1,
	updatedAt: 100,
	...o,
});

beforeEach(async () => {
	await env.DB.batch([
		env.DB.prepare("DELETE FROM groups"),
		env.DB.prepare("DELETE FROM presets"),
		env.DB.prepare("DELETE FROM entries"),
		env.DB.prepare("DELETE FROM todos"),
		env.DB.prepare("DELETE FROM sessions"),
		env.DB.prepare("INSERT INTO sessions (id, created_at, expires_at) VALUES (?, 0, ?)").bind(
			await hashToken("sync-test"),
			Date.now() + 86_400_000,
		),
	]);
});

describe("sync", () => {
	it("requires a session", async () => {
		expect((await call("/sync", {}, "")).status).toBe(401);
		expect((await call("/sync", { method: "POST", body: "{}" }, "")).status).toBe(401);
	});

	it("round-trips rows, including the days array", async () => {
		expect(
			(await push({ groups: [group()], presets: [preset()], entries: [entry()], todos: [todo()] }))
				.status,
		).toBe(200);
		const res = await pull();
		expect(res.todos).toEqual([todo()]);
		expect(res.groups).toEqual([group()]);
		expect(res.presets).toEqual([preset()]);
		expect(res.entries).toEqual([entry()]);
	});

	it("accepts entries from older clients without times or value", async () => {
		const { timeFrom, timeTo, value, ...old } = entry({ value: 5.5 });
		expect((await push({ entries: [old] })).status).toBe(200);
		expect((await pull()).entries).toEqual([entry()]);
		await push({ entries: [entry({ value: 5.5, updatedAt: 200 })] });
		expect((await pull()).entries[0].value).toBe(5.5);
	});

	it("keeps the newer write (last-write-wins)", async () => {
		await push({ groups: [group({ name: "New", updatedAt: 200 })] });
		await push({ groups: [group({ name: "Old", updatedAt: 150 })] });
		expect((await pull()).groups[0].name).toBe("New");
		await push({ groups: [group({ name: "Newer", updatedAt: 300 })] });
		expect((await pull()).groups[0].name).toBe("Newer");
	});

	it("returns only changes after the cursor, including tombstones", async () => {
		await push({ entries: [entry(), entry({ id: "e2" })] });
		const first = await pull();
		expect(first.entries).toHaveLength(2);

		const empty = await pull(first.cursor);
		expect(empty.entries).toHaveLength(0);
		expect(empty.cursor).toBe(first.cursor);

		await push({ entries: [entry({ id: "e2", deleted: 1, updatedAt: 200 })] });
		const next = await pull(first.cursor);
		expect(next.entries).toEqual([entry({ id: "e2", deleted: 1, updatedAt: 200 })]);
		expect(next.cursor).toBeGreaterThan(first.cursor);
	});

	it("does not advance a row's seq when the write loses", async () => {
		await push({ groups: [group({ updatedAt: 200 })] });
		const { cursor } = await pull();
		await push({ groups: [group({ name: "stale", updatedAt: 100 })] });
		expect((await pull(cursor)).groups).toHaveLength(0);
	});

	it("rejects invalid rows and stores nothing from that push", async () => {
		const bad = [
			{ groups: [{ ...group(), name: 5 }] },
			{ entries: [entry({ date: "21/12/2026" })] },
			{ entries: [entry({ minutes: -1 })] },
			{ entries: [entry({ timeFrom: "25:00" })] },
			{ todos: [todo({ done: 2 as never })] },
			{ presets: [preset({ days: [7] })] },
			{ presets: [preset({ color: "red" })] },
			{ entries: [entry({ note: "x".repeat(20_001) })] },
			{ groups: "nope" },
		];
		for (const body of bad) expect((await push({ groups: [group()], ...body })).status).toBe(400);
		expect((await pull()).groups).toHaveLength(0);
	});

	it("ignores unknown fields", async () => {
		await push({ groups: [{ ...group(), evil: "x", seq: 999 }] });
		expect((await pull()).groups[0]).toEqual(group());
	});
});
