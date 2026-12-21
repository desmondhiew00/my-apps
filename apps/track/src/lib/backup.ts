import { type AnyRow, isValid, TABLES, type Tables } from "../../shared/schema";
import { db, save } from "./db";

export type Backup = { app: "track"; version: 1; exportedAt: string } & {
	[K in keyof Tables]: Tables[K][];
};

export async function buildBackup(): Promise<Backup> {
	const [groups, presets, entries] = await Promise.all(
		TABLES.map((t) =>
			db
				.table(t)
				.filter((r: AnyRow) => !r.deleted)
				.toArray(),
		),
	);
	return {
		app: "track",
		version: 1,
		exportedAt: new Date().toISOString(),
		groups,
		presets,
		entries,
	};
}

const csvCell = (v: string | number) => {
	const s = String(v);
	return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Entries as CSV, oldest first: date, group, activity, minutes, note. */
export function toCsv(b: Pick<Backup, "groups" | "presets" | "entries">) {
	const groups = new Map(b.groups.map((g) => [g.id, g.name]));
	const presetGroup = new Map(b.presets.map((p) => [p.id, groups.get(p.groupId) ?? ""]));
	const rows = [...b.entries]
		.sort((x, y) => x.date.localeCompare(y.date) || x.createdAt - y.createdAt)
		.map((e) =>
			[e.date, presetGroup.get(e.presetId) ?? "", e.name, e.minutes, e.note].map(csvCell).join(","),
		);
	return ["date,group,activity,minutes,note", ...rows].join("\n");
}

/** Validates a parsed backup; returns the rows to import or throws with a readable reason. */
export function parseBackup(data: unknown): Pick<Backup, "groups" | "presets" | "entries"> {
	const d = data as Partial<Backup> | null;
	if (d?.app !== "track" || d.version !== 1) throw new Error("Not a Track backup file.");
	for (const t of TABLES) {
		const rows = d[t];
		if (!Array.isArray(rows)) throw new Error(`Backup is missing ${t}.`);
		const bad = rows.findIndex((r) => !isValid[t](r));
		if (bad >= 0) throw new Error(`Invalid ${t} row #${bad + 1}.`);
	}
	return { groups: d.groups ?? [], presets: d.presets ?? [], entries: d.entries ?? [] };
}

/**
 * Restores rows by id: backup versions replace current ones (including deleted ones), other
 * data is untouched. Saved with fresh timestamps so the restore syncs out and wins.
 */
export async function importBackup(b: Pick<Backup, "groups" | "presets" | "entries">) {
	for (const t of TABLES) for (const row of b[t]) await save(t, { ...row, deleted: 0 } as never);
	return b.groups.length + b.presets.length + b.entries.length;
}

export function download(name: string, content: string, type: string) {
	const url = URL.createObjectURL(new Blob([content], { type }));
	const a = Object.assign(document.createElement("a"), { href: url, download: name });
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
