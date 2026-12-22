import { Hono } from "hono";
import {
	type AnyRow,
	COLUMNS,
	isValid,
	MAX_PUSH_ROWS,
	type PullResponse,
	TABLES,
	type TableName,
} from "../shared/schema";
import { type AppEnv, requireSession } from "./auth";

// days is the only non-scalar column: JSON text in D1. Optional columns (from older clients)
// arrive undefined and are stored as "", or 0 for the numeric `value`.
const toDb = (col: string, v: unknown) =>
	col === "days" ? JSON.stringify(v) : (v ?? (col === "value" ? 0 : ""));
const fromDb = (row: Record<string, unknown>) =>
	"days" in row ? { ...row, days: JSON.parse(row.days as string) } : row;

/** Upsert, keeping whichever version has the newer updatedAt (last-write-wins). */
function upsertSql(table: TableName) {
	const cols = COLUMNS[table] as string[];
	const updates = cols
		.filter((c) => c !== "id" && c !== "createdAt")
		.map((c) => `${c} = excluded.${c}`);
	return `INSERT INTO ${table} (${cols.join(", ")}, seq)
		VALUES (${cols.map(() => "?").join(", ")}, (SELECT v FROM seq))
		ON CONFLICT (id) DO UPDATE SET ${updates.join(", ")}, seq = excluded.seq
		WHERE excluded.updatedAt > ${table}.updatedAt`;
}

export const sync = new Hono<AppEnv>()
	.use(requireSession)
	.get("/", async (c) => {
		const since = Number(c.req.query("since") ?? 0);
		if (!Number.isInteger(since) || since < 0) return c.json({ error: "bad since" }, 400);
		const db = c.env.DB;
		// One batch = one transaction, so the cursor matches the rows returned.
		const [cursor, ...rows] = await db.batch<Record<string, unknown>>([
			db.prepare("SELECT v FROM seq"),
			...TABLES.map((t) =>
				db.prepare(`SELECT ${COLUMNS[t].join(", ")} FROM ${t} WHERE seq > ?`).bind(since),
			),
		]);
		const body = { cursor: cursor.results[0].v } as PullResponse;
		TABLES.forEach((t, i) => {
			body[t] = rows[i].results.map(fromDb) as never;
		});
		return c.json(body);
	})
	.post("/", async (c) => {
		const payload = await c.req.json<Record<string, unknown>>().catch(() => null);
		if (!payload || typeof payload !== "object") return c.json({ error: "bad payload" }, 400);

		const statements: D1PreparedStatement[] = [];
		for (const t of TABLES) {
			const rows = payload[t];
			if (rows === undefined) continue;
			if (!Array.isArray(rows)) return c.json({ error: `${t} must be an array` }, 400);
			const sql = upsertSql(t);
			for (const row of rows) {
				if (!isValid[t](row)) return c.json({ error: `invalid ${t} row` }, 400);
				const cols = COLUMNS[t] as (keyof AnyRow)[];
				statements.push(
					c.env.DB.prepare(sql).bind(...cols.map((col) => toDb(col, (row as AnyRow)[col]))),
				);
			}
		}
		if (statements.length > MAX_PUSH_ROWS) return c.json({ error: "too many rows" }, 413);
		if (statements.length) {
			await c.env.DB.batch([c.env.DB.prepare("UPDATE seq SET v = v + 1"), ...statements]);
		}
		return c.json({ ok: true });
	});
