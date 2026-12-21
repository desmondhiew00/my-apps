// Checklist helpers over raw markdown. Kept free of the markdown renderer so list views
// can show "3/5" badges without loading it.

const TASK = /^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/;
const FENCE = /^\s*(```|~~~)/;

/** Task lines in render order, skipping fenced code blocks (where marked renders no checkbox). */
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

/** Flips the index-th checkbox (in render order). */
export function toggleTask(md: string, index: number) {
	const lines = md.split("\n");
	const i = taskLines(lines)[index];
	if (i === undefined) return md;
	lines[i] = lines[i].replace(
		TASK,
		(_, prefix: string, mark: string) => `${prefix}[${mark === " " ? "x" : " "}]`,
	);
	return lines.join("\n");
}

/** New entries start with every checkbox cleared, whatever state the template was left in. */
export function uncheckAll(md: string) {
	const lines = md.split("\n");
	for (const i of taskLines(lines)) lines[i] = lines[i].replace(TASK, "$1[ ]");
	return lines.join("\n");
}
