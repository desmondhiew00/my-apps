import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { hashToken } from "../worker/auth";

const DAY = 86_400_000;

const api = (path: string, init: RequestInit & { cookie?: string } = {}) =>
	exports.default.fetch(
		new Request(`http://localhost/api${path}`, {
			...init,
			headers: {
				"content-type": "application/json",
				...(init.cookie ? { cookie: init.cookie } : {}),
				...init.headers,
			},
		}),
	);
const post = (path: string, body: unknown = {}, cookie?: string) =>
	api(path, { method: "POST", body: JSON.stringify(body), cookie });

async function seedSession(token: string, expiresAt = Date.now() + 100 * DAY) {
	await env.DB.prepare("INSERT INTO sessions (id, created_at, expires_at) VALUES (?, ?, ?)")
		.bind(await hashToken(token), Date.now(), expiresAt)
		.run();
	return `sid=${token}`;
}
const seedPasskey = (id: string) =>
	env.DB.prepare(
		"INSERT INTO passkeys (id, public_key, counter, name, created_at) VALUES (?, x'00', 0, ?, ?)",
	)
		.bind(id, id, Date.now())
		.run();

beforeEach(async () => {
	await env.DB.batch([
		env.DB.prepare("DELETE FROM sessions"),
		env.DB.prepare("DELETE FROM passkeys"),
		env.DB.prepare("DELETE FROM challenges"),
	]);
});

describe("setup token gate", () => {
	it("rejects registration without a token or session", async () => {
		expect((await post("/auth/register/options")).status).toBe(401);
		expect((await post("/auth/register/options", { setupToken: "nope" })).status).toBe(401);
		expect((await post("/auth/register/verify", { setupToken: "nope" })).status).toBe(401);
	});

	it("issues options and a challenge cookie with the right token", async () => {
		const res = await post("/auth/register/options", { setupToken: "test-token" });
		expect(res.status).toBe(200);
		const options = await res.json<{ challenge: string; rp: { id: string } }>();
		expect(options.rp.id).toBe("localhost");
		expect(res.headers.get("set-cookie")).toMatch(/chal=.+HttpOnly/);
	});

	it("allows adding a passkey with a live session instead of the token", async () => {
		const cookie = await seedSession("tok");
		expect((await post("/auth/register/options", {}, cookie)).status).toBe(200);
	});

	it("rejects verify when the challenge is missing", async () => {
		const res = await post("/auth/register/verify", { setupToken: "test-token", response: {} });
		expect(res.status).toBe(400);
	});
});

describe("sessions", () => {
	it("requires a valid, unexpired session", async () => {
		expect((await api("/auth/me")).status).toBe(401);
		expect((await api("/auth/me", { cookie: "sid=bogus" })).status).toBe(401);
		const expired = await seedSession("old", Date.now() - 1);
		expect((await api("/auth/me", { cookie: expired })).status).toBe(401);
		const live = await seedSession("live");
		expect((await api("/auth/me", { cookie: live })).status).toBe(200);
	});

	it("slides expiry forward and refreshes the cookie", async () => {
		const cookie = await seedSession("slide", Date.now() + 10 * DAY);
		const res = await api("/auth/me", { cookie });
		expect(res.headers.get("set-cookie")).toMatch(/sid=slide/);
		const row = await env.DB.prepare("SELECT expires_at FROM sessions").first<{
			expires_at: number;
		}>();
		expect(row?.expires_at).toBeGreaterThan(Date.now() + 360 * DAY);
	});

	it("logout removes only this session, logout-all removes every session", async () => {
		const a = await seedSession("a");
		const b = await seedSession("b");
		await post("/auth/logout", {}, a);
		expect((await api("/auth/me", { cookie: a })).status).toBe(401);
		expect((await api("/auth/me", { cookie: b })).status).toBe(200);

		const c = await seedSession("c");
		expect((await post("/auth/logout-all", {}, c)).status).toBe(200);
		expect((await api("/auth/me", { cookie: b })).status).toBe(401);
		expect((await api("/auth/me", { cookie: c })).status).toBe(401);
	});
});

describe("passkeys", () => {
	it("needs a session", async () => {
		expect((await api("/passkeys")).status).toBe(401);
	});

	it("lists, renames, and refuses to delete the last one", async () => {
		const cookie = await seedSession("s");
		await seedPasskey("one");
		await seedPasskey("two");

		await api("/passkeys/one", {
			method: "PATCH",
			body: JSON.stringify({ name: "iPhone" }),
			cookie,
		});
		const list = await (await api("/passkeys", { cookie })).json<{ id: string; name: string }[]>();
		expect(list.map((p) => p.name)).toEqual(["iPhone", "two"]);

		expect((await api("/passkeys/one", { method: "DELETE", cookie })).status).toBe(200);
		expect((await api("/passkeys/two", { method: "DELETE", cookie })).status).toBe(409);
	});
});

it("blocks cross-site form posts (CSRF)", async () => {
	const cookie = await seedSession("csrf");
	const res = await api("/auth/logout-all", {
		method: "POST",
		cookie,
		headers: { "content-type": "text/plain", origin: "https://evil.example" },
	});
	expect(res.status).toBe(403);
});
