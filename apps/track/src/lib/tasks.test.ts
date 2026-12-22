import { describe, expect, it } from "vitest";
import { joinNote, notePreview, splitNote, taskCounts, toLink, uncheckAll } from "./tasks";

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

	it("clears every checkbox except inside code fences", () => {
		const out = uncheckAll(md);
		expect(taskCounts(out)).toEqual({ done: 0, total: 5 });
		expect(out).toContain("# Workout");
	});
});

describe("note parts", () => {
	it("splits checklist, link-only lines and text; code fences stay text", () => {
		const p = splitNote(
			`${md}\nhttps://example.com/a\n[Map](https://maps.app.goo.gl/x)\nsee https://x.com inline`,
		);
		expect(p.items.map((i) => i.text)).toEqual(["squats", "bench", "nested", "numbered", "star"]);
		expect(p.items.map((i) => i.done)).toEqual([false, true, false, false, true]);
		expect(p.links).toEqual(["https://example.com/a", "[Map](https://maps.app.goo.gl/x)"]);
		expect(p.text).toBe("# Workout\n```\n- [ ] in code, not a task\n```\nsee https://x.com inline");
	});

	it("joins back to markdown and round-trips", () => {
		const parts = {
			text: "Leg day",
			items: [
				{ text: "squats", done: true },
				{ text: " ", done: false },
			],
			links: ["https://a.com"],
		};
		const out = joinNote(parts);
		expect(out).toBe("Leg day\n\n- [x] squats\n\nhttps://a.com");
		expect(splitNote(out)).toEqual({ ...parts, items: [parts.items[0]] });
	});

	it("accepts pasted web links only", () => {
		expect(toLink(" maps.app.goo.gl/x ")).toBe("https://maps.app.goo.gl/x");
		expect(toLink("http://a.com")).toBe("http://a.com");
		expect(toLink("javascript:alert(1)")).toBeUndefined();
		expect(toLink("not a link")).toBeUndefined();
		expect(toLink("localhost")).toBeUndefined();
		expect(toLink("http://localhost:5199/settings")).toBe("http://localhost:5199/settings");
	});

	it("previews counts and the first text line", () => {
		expect(notePreview("Hi\nthere\n- [x] a\n- [ ] b\nhttps://a.com")).toBe(
			"1/2 checked · 1 link · Hi",
		);
		expect(notePreview("")).toBe("");
	});
});
