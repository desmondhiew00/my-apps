import {
	type AuthenticationResponseJSON,
	type AuthenticatorTransport,
	generateAuthenticationOptions,
	generateRegistrationOptions,
	type RegistrationResponseJSON,
	verifyAuthenticationResponse,
	verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

export type AppEnv = { Bindings: Env; Variables: { sessionId: string } };
type Ctx = Context<AppEnv>;

const DAY = 86_400_000;
const SESSION_TTL = 365 * DAY;
const CHALLENGE_TTL = 5 * 60_000;
const SESSION_COOKIE = "sid";
const CHALLENGE_COOKIE = "chal";
// Single user: every passkey shares one WebAuthn user handle, so platforms treat them as one account.
const USER_ID = new TextEncoder().encode("me");

const toBase64Url = (bytes: Uint8Array) =>
	btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
const randomToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
const digest = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
// Sessions are stored hashed so a DB leak doesn't hand out live cookies.
export const hashToken = async (s: string) => toBase64Url(new Uint8Array(await digest(s)));

const cookieOpts = (c: Ctx, ttlMs: number) =>
	({
		httpOnly: true,
		secure: c.env.ORIGIN.startsWith("https:"),
		sameSite: "Lax",
		path: "/",
		maxAge: Math.floor(ttlMs / 1000),
	}) as const;

const readJson = (c: Ctx): Promise<Record<string, unknown>> =>
	c.req.json<Record<string, unknown>>().catch(() => ({}));

async function validSetupToken(c: Ctx, token: unknown) {
	if (typeof token !== "string" || !c.env.SETUP_TOKEN) return false;
	const [a, b] = await Promise.all([digest(token), digest(c.env.SETUP_TOKEN)]);
	return crypto.subtle.timingSafeEqual(a, b);
}

async function createSession(c: Ctx) {
	const token = randomToken();
	const now = Date.now();
	await c.env.DB.prepare("INSERT INTO sessions (id, created_at, expires_at) VALUES (?, ?, ?)")
		.bind(await hashToken(token), now, now + SESSION_TTL)
		.run();
	setCookie(c, SESSION_COOKIE, token, cookieOpts(c, SESSION_TTL));
}

/** Returns the hashed session id if the cookie holds a live session, sliding its expiry. */
async function currentSession(c: Ctx): Promise<string | null> {
	const token = getCookie(c, SESSION_COOKIE);
	if (!token) return null;
	const id = await hashToken(token);
	const now = Date.now();
	const row = await c.env.DB.prepare("SELECT expires_at FROM sessions WHERE id = ?")
		.bind(id)
		.first<{ expires_at: number }>();
	if (!row || row.expires_at <= now) return null;
	// Slide at most once a day to avoid a write per request.
	if (row.expires_at < now + SESSION_TTL - DAY) {
		await c.env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE id = ?")
			.bind(now + SESSION_TTL, id)
			.run();
		setCookie(c, SESSION_COOKIE, token, cookieOpts(c, SESSION_TTL));
	}
	return id;
}

export const requireSession: MiddlewareHandler<AppEnv> = async (c, next) => {
	const id = await currentSession(c);
	if (!id) return c.json({ error: "unauthorized" }, 401);
	c.set("sessionId", id);
	await next();
};

async function saveChallenge(c: Ctx, challenge: string) {
	const id = randomToken();
	const now = Date.now();
	await c.env.DB.batch([
		c.env.DB.prepare("DELETE FROM challenges WHERE expires_at < ?").bind(now),
		c.env.DB.prepare("INSERT INTO challenges (id, challenge, expires_at) VALUES (?, ?, ?)").bind(
			id,
			challenge,
			now + CHALLENGE_TTL,
		),
	]);
	setCookie(c, CHALLENGE_COOKIE, id, cookieOpts(c, CHALLENGE_TTL));
}

/** One-shot: a challenge can only be consumed once. */
async function takeChallenge(c: Ctx): Promise<string | null> {
	const id = getCookie(c, CHALLENGE_COOKIE);
	if (!id) return null;
	deleteCookie(c, CHALLENGE_COOKIE, { path: "/" });
	const row = await c.env.DB.prepare(
		"DELETE FROM challenges WHERE id = ? RETURNING challenge, expires_at",
	)
		.bind(id)
		.first<{ challenge: string; expires_at: number }>();
	return row && row.expires_at > Date.now() ? row.challenge : null;
}

type PasskeyRow = {
	id: string;
	public_key: ArrayBuffer | number[];
	counter: number;
	transports: string | null;
};

const parseTransports = (s: string | null) =>
	s ? (JSON.parse(s) as AuthenticatorTransport[]) : undefined;

/** Adding a passkey needs either the setup token (first passkey / recovery) or a live session. */
async function canRegister(c: Ctx, setupToken: unknown) {
	return (await validSetupToken(c, setupToken)) || (await currentSession(c)) !== null;
}

export const auth = new Hono<AppEnv>()
	.post("/register/options", async (c) => {
		const body = await readJson(c);
		if (!(await canRegister(c, body.setupToken))) return c.json({ error: "unauthorized" }, 401);
		const { results } = await c.env.DB.prepare("SELECT id, transports FROM passkeys").all<{
			id: string;
			transports: string | null;
		}>();
		const options = await generateRegistrationOptions({
			rpName: "Logpile",
			rpID: c.env.RP_ID,
			userName: "me",
			userDisplayName: "Logpile",
			userID: USER_ID,
			attestationType: "none",
			excludeCredentials: results.map((p) => ({
				id: p.id,
				transports: parseTransports(p.transports),
			})),
			// Discoverable credential: login needs no username.
			authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
		});
		await saveChallenge(c, options.challenge);
		return c.json(options);
	})
	.post("/register/verify", async (c) => {
		const body = await readJson(c);
		if (!(await canRegister(c, body.setupToken))) return c.json({ error: "unauthorized" }, 401);
		const expectedChallenge = await takeChallenge(c);
		if (!expectedChallenge) return c.json({ error: "challenge expired" }, 400);

		let verification: Awaited<ReturnType<typeof verifyRegistrationResponse>>;
		try {
			verification = await verifyRegistrationResponse({
				response: body.response as RegistrationResponseJSON,
				expectedChallenge,
				expectedOrigin: c.env.ORIGIN,
				expectedRPID: c.env.RP_ID,
			});
		} catch (e) {
			return c.json({ error: (e as Error).message }, 400);
		}
		if (!verification.verified) return c.json({ error: "not verified" }, 400);

		const { credential } = verification.registrationInfo;
		const name =
			typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 50) : "Passkey";
		await c.env.DB.prepare(
			"INSERT INTO passkeys (id, public_key, counter, transports, name, created_at) VALUES (?, ?, ?, ?, ?, ?)",
		)
			.bind(
				credential.id,
				credential.publicKey,
				credential.counter,
				credential.transports ? JSON.stringify(credential.transports) : null,
				name,
				Date.now(),
			)
			.run();
		if (!(await currentSession(c))) await createSession(c);
		return c.json({ ok: true });
	})
	.post("/login/options", async (c) => {
		const options = await generateAuthenticationOptions({
			rpID: c.env.RP_ID,
			userVerification: "preferred",
		});
		await saveChallenge(c, options.challenge);
		return c.json(options);
	})
	.post("/login/verify", async (c) => {
		const response = (await readJson(c)) as unknown as AuthenticationResponseJSON;
		const expectedChallenge = await takeChallenge(c);
		if (!expectedChallenge) return c.json({ error: "challenge expired" }, 400);
		const passkey = await c.env.DB.prepare(
			"SELECT id, public_key, counter, transports FROM passkeys WHERE id = ?",
		)
			.bind(response?.id ?? "")
			.first<PasskeyRow>();
		if (!passkey) return c.json({ error: "unknown passkey" }, 401);

		let verification: Awaited<ReturnType<typeof verifyAuthenticationResponse>>;
		try {
			verification = await verifyAuthenticationResponse({
				response,
				expectedChallenge,
				expectedOrigin: c.env.ORIGIN,
				expectedRPID: c.env.RP_ID,
				credential: {
					id: passkey.id,
					publicKey: new Uint8Array(passkey.public_key),
					counter: passkey.counter,
					transports: parseTransports(passkey.transports),
				},
			});
		} catch (e) {
			return c.json({ error: (e as Error).message }, 401);
		}
		if (!verification.verified) return c.json({ error: "not verified" }, 401);

		await c.env.DB.prepare("UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?")
			.bind(verification.authenticationInfo.newCounter, Date.now(), passkey.id)
			.run();
		await createSession(c);
		return c.json({ ok: true });
	})
	.get("/me", requireSession, (c) => c.json({ ok: true }))
	.post("/logout", async (c) => {
		const token = getCookie(c, SESSION_COOKIE);
		if (token) {
			await c.env.DB.prepare("DELETE FROM sessions WHERE id = ?")
				.bind(await hashToken(token))
				.run();
		}
		deleteCookie(c, SESSION_COOKIE, { path: "/" });
		return c.json({ ok: true });
	})
	.post("/logout-all", requireSession, async (c) => {
		await c.env.DB.prepare("DELETE FROM sessions").run();
		deleteCookie(c, SESSION_COOKIE, { path: "/" });
		return c.json({ ok: true });
	});

export const passkeys = new Hono<AppEnv>()
	.use(requireSession)
	.get("/", async (c) => {
		const { results } = await c.env.DB.prepare(
			"SELECT id, name, created_at AS createdAt, last_used_at AS lastUsedAt FROM passkeys ORDER BY created_at",
		).all();
		return c.json(results);
	})
	.patch("/:id", async (c) => {
		const { name } = await readJson(c);
		if (typeof name !== "string" || !name.trim()) return c.json({ error: "name required" }, 400);
		await c.env.DB.prepare("UPDATE passkeys SET name = ? WHERE id = ?")
			.bind(name.trim().slice(0, 50), c.req.param("id"))
			.run();
		return c.json({ ok: true });
	})
	.delete("/:id", async (c) => {
		// Single statement so two concurrent deletes can't both pass a separate count check.
		const { meta } = await c.env.DB.prepare(
			"DELETE FROM passkeys WHERE id = ? AND (SELECT COUNT(*) FROM passkeys) > 1",
		)
			.bind(c.req.param("id"))
			.run();
		if (meta.changes === 0) return c.json({ error: "can't remove the last passkey" }, 409);
		return c.json({ ok: true });
	});
