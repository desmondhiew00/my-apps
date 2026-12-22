// Note helpers over raw markdown. A note is stored as one markdown string (sync, export and
// search stay simple) but edited and shown as three parts: checklist, links and free text.

const TASK = /^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/;
const FENCE = /^\s*(```|~~~)/;

/** Task lines in order, skipping fenced code blocks. */
function taskLines(lines: string[]) {
	const out: number[] = [];
	let inFence = false;
	lines.forEach((line, i) => {
		if (FENCE.test(line)) inFence = !inFence;
		else if (!inFence && TASK.test(line)) out.push(i);
	});
	return out;
}

export function taskCounts(md: string) {
	const lines = md.split("\n");
	const tasks = taskLines(lines);
	const done = tasks.filter((i) => /\[[xX]\]/.test(lines[i].match(TASK)?.[0] ?? "")).length;
	return { done, total: tasks.length };
}

/** New entries start with every checkbox cleared, whatever state the template was left in. */
export function uncheckAll(md: string) {
	const lines = md.split("\n");
	for (const i of taskLines(lines)) lines[i] = lines[i].replace(TASK, "$1[ ]");
	return lines.join("\n");
}

const ITEM = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s?(.*)$/;
/** A line that is only a web link: a bare URL or a markdown [label](url). */
const LINK = /^\s*(?:https?:\/\/\S+|\[[^\]]*\]\(https?:\/\/[^)\s]+\))\s*$/i;

export type ChecklistItem = { text: string; done: boolean };
export type NoteParts = { text: string; items: ChecklistItem[]; links: string[] };

/** Splits a note into checklist lines, link-only lines and the rest (code fences stay text). */
export function splitNote(md: string): NoteParts {
	const text: string[] = [];
	const items: ChecklistItem[] = [];
	const links: string[] = [];
	let inFence = false;
	for (const line of md.split("\n")) {
		if (FENCE.test(line)) inFence = !inFence;
		const m = !inFence && line.match(ITEM);
		if (m) items.push({ text: m[2], done: m[1] !== " " });
		else if (!inFence && LINK.test(line)) links.push(line.trim());
		else text.push(line);
	}
	return { text: text.join("\n").trim(), items, links };
}

/** Back to markdown: text, then the checklist, then links, blank-line separated. */
export const joinNote = ({ text, items, links }: NoteParts) =>
	[
		text.trim(),
		items
			.filter((i) => i.text.trim())
			.map((i) => `- [${i.done ? "x" : " "}] ${i.text.trim()}`)
			.join("\n"),
		links.join("\n"),
	]
		.filter(Boolean)
		.join("\n\n");

/** A pasted link: "maps.app.goo.gl/x" gets https://; anything that isn't a web address is rejected. */
export function toLink(typed: string) {
	const s = typed.trim();
	if (!s || /\s/.test(s)) return undefined;
	const full = /^[a-z][a-z\d+.-]*:/i.test(s) ? s : `https://${s}`;
	try {
		const url = new URL(full);
		// Typed with http(s):// = any host (localhost too); bare text needs a dot to be a site.
		const ok = /^https?:$/.test(url.protocol) && (full === s || url.hostname.includes("."));
		return ok && url.hostname ? full : undefined;
	} catch {
		return undefined;
	}
}

/** href and display text of a link line; the label falls back to the host + path. */
export function linkParts(line: string) {
	const md = line.match(/^\[([^\]]*)\]\(([^)\s]+)\)$/);
	const href = md ? md[2] : line;
	let label = md?.[1] ?? "";
	if (!label)
		try {
			const u = new URL(href);
			label = (u.hostname + u.pathname).replace(/^www\./, "").replace(/\/$/, "");
		} catch {
			label = href;
		}
	return { href, label };
}

/** One quiet line for list rows: "2/5 checked · 1 link · first line of text". */
export function notePreview(md: string) {
	const { text, items, links } = splitNote(md);
	const done = items.filter((i) => i.done).length;
	return [
		items.length ? `${done === items.length ? "✓ " : ""}${done}/${items.length} checked` : "",
		links.length ? `${links.length} link${links.length > 1 ? "s" : ""}` : "",
		text.split("\n")[0],
	]
		.filter(Boolean)
		.join(" · ");
}
