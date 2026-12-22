import { useEffect, useMemo, useRef, useState } from "react";
import { renderMarkdown } from "../lib/markdown";
import { toggleTask } from "../lib/tasks";

type Props = { value: string; onChange: (md: string) => void; placeholder?: string };

const TOOLS = [
	{ label: "☐ Task", prefix: "- [ ] " },
	{ label: "H", prefix: "## " },
	{ label: "• List", prefix: "- " },
];

/**
 * View mode renders markdown with tappable checkboxes (saved immediately).
 * Edit mode is a plain textarea, saved when leaving edit mode or blurring.
 */
export default function NoteEditor({ value, onChange, placeholder }: Props) {
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState(value);
	const ta = useRef<HTMLTextAreaElement>(null);
	const html = useMemo(() => renderMarkdown(value), [value]);

	useEffect(() => {
		if (!editing) setDraft(value);
	}, [value, editing]);

	// Auto-grow
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when text changes
	useEffect(() => {
		if (!ta.current) return;
		ta.current.style.height = "auto";
		ta.current.style.height = `${ta.current.scrollHeight}px`;
	}, [draft, editing]);

	const commit = () => {
		if (draft !== value) onChange(draft);
	};

	const insert = (prefix: string) => {
		const el = ta.current;
		if (!el) return;
		const start = draft.lastIndexOf("\n", el.selectionStart - 1) + 1;
		const next = draft.slice(0, start) + prefix + draft.slice(start);
		setDraft(next);
		requestAnimationFrame(() => {
			el.focus();
			el.selectionStart = el.selectionEnd = start + prefix.length + (el.selectionStart - start);
		});
	};

	// The whole task row is the tap target, not just the small checkbox.
	const onViewClick = (e: React.MouseEvent<HTMLDivElement>) => {
		const target = e.target as HTMLElement;
		if (target.closest("a")) return;
		const li = target.closest("li");
		// The row's own checkbox (loose lists wrap it in <p>), not one from a nested list.
		const box = target.matches("input[data-task]")
			? target
			: [...(li?.querySelectorAll("input[data-task]") ?? [])].find((b) => b.closest("li") === li);
		if (!box) return;
		e.preventDefault();
		const boxes = [...e.currentTarget.querySelectorAll("input[data-task]")];
		onChange(toggleTask(value, boxes.indexOf(box)));
	};

	return (
		<div>
			<div className="flex items-center justify-end gap-1 border-b border-separator px-2">
				{editing &&
					TOOLS.map((t) => (
						<button
							key={t.label}
							type="button"
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => insert(t.prefix)}
							className="min-h-11 px-2 text-sm text-label-2 transition-colors hover:text-label"
						>
							{t.label}
						</button>
					))}
				<button
					type="button"
					onMouseDown={(e) => e.preventDefault()}
					onClick={() => {
						if (editing) commit();
						setEditing(!editing);
					}}
					className="min-h-11 px-2 font-semibold text-accent transition-opacity hover:opacity-60"
				>
					{editing ? "Done" : "Edit"}
				</button>
			</div>
			{editing ? (
				<textarea
					ref={ta}
					// biome-ignore lint/a11y/noAutofocus: entering edit mode is an explicit action
					autoFocus
					value={draft}
					onChange={(e) => setDraft(e.target.value)}
					onBlur={commit}
					placeholder={placeholder ?? "- [ ] first thing"}
					className="block min-h-32 w-full resize-none bg-transparent p-4 font-mono text-sm text-label outline-none"
				/>
			) : value.trim() ? (
				// Event delegation: the checkboxes inside are real inputs, so keyboard users toggle
				// them with Space, which fires the same click.
				// biome-ignore lint/a11y/useKeyWithClickEvents: see above
				// biome-ignore lint/a11y/noStaticElementInteractions: see above
				<div
					className="md p-4"
					onClick={onViewClick}
					// biome-ignore lint/security/noDangerouslySetInnerHtml: renderMarkdown escapes raw HTML and filters URLs
					dangerouslySetInnerHTML={{ __html: html }}
				/>
			) : (
				<p className="p-4 text-sm text-label-2">No notes. Tap Edit to add a checklist.</p>
			)}
		</div>
	);
}
