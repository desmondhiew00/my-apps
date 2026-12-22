// Row shapes shared by the client (Dexie) and the Worker (D1). Booleans are 0/1 so they
// index in IndexedDB and map directly to SQLite. `updatedAt` drives last-write-wins.

type Flag = 0 | 1;

type Base = { id: string; createdAt: number; updatedAt: number; deleted: Flag };

export type Group = Base & { name: string; emoji: string; sort: number; archived: Flag };

export type Preset = Base & {
	groupId: string;
	name: string;
	color: string;
	icon: string;
	defaultMin: number;
	/** 0=Sun..6=Sat */
	days: number[];
	/** Markdown template copied into new entries. */
	note: string;
	/** Unit of an optional number logged per entry ("km", "pages"); "" or missing = none. */
	unit?: string;
	sort: number;
	archived: Flag;
};

export type Entry = Base & {
	presetId: string;
	/** name/color copied from the preset so history survives renames. */
	name: string;
	color: string;
	/** YYYY-MM-DD, device-local date. */
	date: string;
	/** 0 = no duration; the entry just counts an occurrence. */
	minutes: number;
	/** Optional "HH:MM" clock range; "" or missing (older rows) = not set. */
	timeFrom?: string;
	timeTo?: string;
	/** Number in the preset's unit (e.g. 5.2 km); 0 or missing = not set. */
	value?: number;
	note: string;
};

export type Todo = Base & {
	groupId: string;
	/** YYYY-MM-DD the item is planned for. */
	date: string;
	text: string;
	done: Flag;
	/** Activity logged when checked; "" = plain todo. */
	presetId: string;
	/** Entry created by checking it, removed again on uncheck; "" = none. */
	entryId: string;
	/** Optional; "" or missing (older rows) = not set. */
	note?: string;
	/** Address, place name or maps URL; opened in Google Maps. */
	place?: string;
};

export type Tables = { groups: Group; presets: Preset; entries: Entry; todos: Todo };
export type TableName = keyof Tables;
export type AnyRow = Tables[TableName];
export const TABLES = ["groups", "presets", "entries", "todos"] as const satisfies TableName[];

export type SyncPayload = { [K in TableName]?: Tables[K][] };
export type PullResponse = { cursor: number } & { [K in TableName]: Tables[K][] };

/** Column order for SQL; also acts as the allow-list of fields the server stores. */
export const COLUMNS: { [K in TableName]: (keyof Tables[K])[] } = {
	groups: ["id", "name", "emoji", "sort", "archived", "deleted", "createdAt", "updatedAt"],
	presets: [
		"id",
		"groupId",
		"name",
		"color",
		"icon",
		"defaultMin",
		"days",
		"note",
		"unit",
		"sort",
		"archived",
		"deleted",
		"createdAt",
		"updatedAt",
	],
	entries: [
		"id",
		"presetId",
		"name",
		"color",
		"date",
		"minutes",
		"timeFrom",
		"timeTo",
		"value",
		"note",
		"deleted",
		"createdAt",
		"updatedAt",
	],
	todos: [
		"id",
		"groupId",
		"date",
		"text",
		"done",
		"presetId",
		"entryId",
		"note",
		"place",
		"deleted",
		"createdAt",
		"updatedAt",
	],
};

export const MAX_NOTE = 20_000;
export const MAX_PUSH_ROWS = 500;

// biome-ignore lint/suspicious/noExplicitAny: validating untrusted input
type R = any;
const str = (v: unknown, max: number) => typeof v === "string" && v.length <= max;
const id = (v: unknown) => str(v, 64) && (v as string).length > 0;
const int = (v: unknown, min: number, max: number) =>
	Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const flag = (v: unknown) => v === 0 || v === 1;
const ts = (v: unknown) => int(v, 0, 8.64e15);
const time = (v: unknown) =>
	v === undefined || v === "" || (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v));
const opt = (v: unknown, max: number) => v === undefined || str(v, max);
const num = (v: unknown) =>
	v === undefined || (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e9);
const date = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const color = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const base = (r: R) => id(r.id) && ts(r.createdAt) && ts(r.updatedAt) && flag(r.deleted);

export const isValid: { [K in TableName]: (r: R) => r is Tables[K] } = {
	groups: (r): r is Group =>
		base(r) && str(r.name, 50) && str(r.emoji, 16) && int(r.sort, -1e9, 1e9) && flag(r.archived),
	presets: (r): r is Preset =>
		base(r) &&
		id(r.groupId) &&
		str(r.name, 50) &&
		color(r.color) &&
		str(r.icon, 16) &&
		int(r.defaultMin, 0, 1440) &&
		Array.isArray(r.days) &&
		r.days.length <= 7 &&
		r.days.every((d: unknown) => int(d, 0, 6)) &&
		str(r.note, MAX_NOTE) &&
		opt(r.unit, 16) &&
		int(r.sort, -1e9, 1e9) &&
		flag(r.archived),
	entries: (r): r is Entry =>
		base(r) &&
		id(r.presetId) &&
		str(r.name, 50) &&
		color(r.color) &&
		date(r.date) &&
		int(r.minutes, 0, 1440) &&
		time(r.timeFrom) &&
		time(r.timeTo) &&
		num(r.value) &&
		str(r.note, MAX_NOTE),
	todos: (r): r is Todo =>
		base(r) &&
		id(r.groupId) &&
		date(r.date) &&
		str(r.text, 500) &&
		flag(r.done) &&
		str(r.presetId, 64) &&
		str(r.entryId, 64) &&
		opt(r.note, MAX_NOTE) &&
		opt(r.place, 2000),
};
