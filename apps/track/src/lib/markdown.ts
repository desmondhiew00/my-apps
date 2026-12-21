import { Marked } from "marked";

const escapeHtml = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot", "'": "#39" }[c]};`,
	);

// Own instance so options don't leak. Raw HTML is shown as text, images as alt text, and only
// http(s)/mailto links are kept, so rendered notes can't inject markup or script URLs.
const marked = new Marked({
	gfm: true,
	breaks: true,
	renderer: {
		html: ({ text }) => escapeHtml(text),
		image: ({ text }) => escapeHtml(text),
		link({ href, tokens }) {
			const text = this.parser.parseInline(tokens);
			return /^(https?:|mailto:)/i.test(href)
				? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`
				: text;
		},
		checkbox: ({ checked }) => `<input type="checkbox" data-task${checked ? " checked" : ""}> `,
	},
});

export const renderMarkdown = (md: string) => marked.parse(md, { async: false });
