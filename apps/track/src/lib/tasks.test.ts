import { describe, expect, it } from "vitest";
import { taskCounts, toggleTask, uncheckAll } from "./tasks";

const md = `# Workout
- [ ] squats
- [x] bench
  - [ ] nested
1. [ ] numbered
\`\`\`
- [ ] in code, not a task
\`\`\`
* [X] star`;

describe("tasks", () => {
	it("counts tasks outside code fences", () => {
		expect(taskCounts(md)).toEqual({ done: 2, total: 5 });
		expect(taskCounts("no tasks")).toEqual({ done: 0, total: 0 });
	});

	it("toggles by render index, skipping fenced code", () => {
		expect(toggleTask(md, 0)).toContain("- [x] squats");
		expect(toggleTask(md, 1)).toContain("- [ ] bench");
		expect(toggleTask(md, 2)).toContain("  - [x] nested");
		expect(toggleTask(md, 3)).toContain("1. [x] numbered");
		const last = toggleTask(md, 4);
		expect(last).toContain("* [ ] star");
		expect(last).toContain("- [ ] in code, not a task");
	});

	it("clears every checkbox except inside code fences", () => {
		const out = uncheckAll(md);
		expect(taskCounts(out)).toEqual({ done: 0, total: 5 });
		expect(out).toContain("# Workout");
	});

	it("ignores out-of-range indexes", () => {
		expect(toggleTask(md, 99)).toBe(md);
	});
});
