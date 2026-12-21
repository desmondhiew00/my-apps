import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
	it("renders tappable checkboxes", () => {
		const html = renderMarkdown("- [ ] a\n- [x] b");
		expect(html.match(/data-task/g)).toHaveLength(2);
		expect(html).not.toContain("disabled");
		expect(html).toMatch(/data-task checked/);
	});

	it("escapes raw HTML and drops images and script URLs", () => {
		const html = renderMarkdown(
			"<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n![pic](http://x/y.png)\n\n[bad](javascript:alert(1))",
		);
		expect(html).not.toMatch(/<script|<img|javascript:/);
		expect(html).toContain("&lt;script&gt;");
	});

	it("keeps http links, opening in a new tab", () => {
		expect(renderMarkdown("[ok](https://example.com)")).toContain(
			'<a href="https://example.com" target="_blank" rel="noopener noreferrer">ok</a>',
		);
	});
});
