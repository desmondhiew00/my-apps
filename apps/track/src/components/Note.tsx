import { type ReactNode, useEffect, useRef, useState } from "react";
import { joinNote, linkParts, type NoteParts, splitNote, toLink } from "../lib/tasks";
import { inputClass, Section, sortRowClass } from "./ui";

const X = ({ label, onClick }: { label: string; onClick: () => void }) => (
	<button
		type="button"
		onClick={onClick}
		aria-label={label}
		className="grid size-11 shrink-0 place-items-center text-label-2 transition-colors hover:text-danger"
	>
		×
	</button>
);

/** Chain-link glyph for link rows. */
const LinkIcon = ({ className }: { className: string }) => (
	<svg
		viewBox="0 0 24 24"
		className={`size-[18px] ${className}`}
		fill="none"
		stroke="currentColor"
		strokeWidth={2}
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden
	>
		<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
		<path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
	</svg>
);

/** SVG, not a "+" glyph: font metrics push text off-centre. */
const PlusIcon = () => (
	<svg
		viewBox="0 0 24 24"
		className="size-5"
		stroke="currentColor"
		strokeWidth={2.2}
		strokeLinecap="round"
		aria-hidden
	>
		<path d="M12 5v14M5 12h14" />
	</svg>
);

/** Input that adds on Enter and stays clear and focused for the next one. */
function AddRow({
	placeholder,
	onAdd,
	inputMode,
	icon = <PlusIcon />,
	invalidHint,
}: {
	placeholder: string;
	/** Returns false to keep the text (e.g. not a valid link). */
	onAdd: (text: string) => boolean | undefined;
	inputMode?: "url";
	icon?: ReactNode;
	/** Shown under the input when onAdd rejects the text. */
	invalidHint?: string;
}) {
	const [text, setText] = useState("");
	const [invalid, setInvalid] = useState(false);
	const add = () => {
		if (!text.trim()) return;
		if (onAdd(text.trim()) === false) setInvalid(true);
		else setText("");
	};
	return (
		<li>
			<div className="flex items-center">
				<span className="grid w-11 shrink-0 place-items-center text-accent" aria-hidden>
					{icon}
				</span>
				<input
					value={text}
					onChange={(e) => {
						setText(e.target.value);
						setInvalid(false);
					}}
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							e.preventDefault();
							add();
						}
					}}
					onBlur={add}
					inputMode={inputMode}
					placeholder={placeholder}
					aria-label={placeholder}
					aria-invalid={invalid}
					maxLength={2000}
					className={`${inputClass} pl-0`}
				/>
			</div>
			{invalid && invalidHint && (
				<p className="-mt-1 pb-2 pl-11 text-xs text-danger" role="alert">
					{invalidHint}
				</p>
			)}
		</li>
	);
}

/**
 * A markdown note edited as three parts: checklist (ticks save at once), links and free text.
 * Stored back as one note, so sync, export and search are unchanged.
 */
export function Note({
	value,
	onChange,
	checklistHint,
}: {
	value: string;
	onChange: (md: string) => void;
	/** Footer under the checklist (e.g. "copied into each new entry"). */
	checklistHint?: string;
}) {
	const parts = splitNote(value);
	// Edits build on the last markdown sent, not the last render: saves land asynchronously, so
	// a note blur followed at once by a tick would otherwise drop the note text.
	const latest = useRef(value);
	useEffect(() => {
		latest.current = value;
	}, [value]);
	const set = (change: (p: NoteParts) => Partial<NoteParts>) => {
		const prev = splitNote(latest.current);
		const next = joinNote({ ...prev, ...change(prev) });
		if (next === latest.current) return;
		latest.current = next;
		onChange(next);
	};
	const setItem = (i: number, patch: Partial<NoteParts["items"][number]>) =>
		set((p) => ({ items: p.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));
	const removeItem = (i: number) => set((p) => ({ items: p.items.filter((_, j) => j !== i) }));

	return (
		<>
			<Section title="Checklist" footer={checklistHint}>
				{parts.items.map((it, i) => (
					// Items have no ids; index + text remounts a row's input when its text changes.
					<li key={`${i}:${it.text}`} className={sortRowClass}>
						<button
							type="button"
							onClick={() => setItem(i, { done: !it.done })}
							aria-label={it.done ? `Uncheck ${it.text}` : `Check ${it.text}`}
							aria-pressed={it.done}
							className="grid min-h-11 w-11 shrink-0 place-items-center hover:bg-transparent"
						>
							<span
								className={`grid size-5 place-items-center rounded-md border-2 text-[11px] text-white ${
									it.done ? "border-accent bg-accent" : "border-label-2"
								}`}
							>
								{it.done && "✓"}
							</span>
						</button>
						<input
							defaultValue={it.text}
							onBlur={(e) =>
								e.target.value.trim() ? setItem(i, { text: e.target.value }) : removeItem(i)
							}
							onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
							maxLength={500}
							aria-label="Checklist item"
							className={`${inputClass} pl-0 ${it.done ? "text-label-2 line-through" : ""}`}
						/>
						<X label={`Remove ${it.text}`} onClick={() => removeItem(i)} />
					</li>
				))}
				<AddRow
					placeholder="Add item"
					onAdd={(text) => {
						set((p) => ({ items: [...p.items, { text, done: false }] }));
						return true;
					}}
				/>
			</Section>

			<Section title="Links">
				{parts.links.map((line) => {
					const { href, label } = linkParts(line);
					return (
						<li key={line} className={sortRowClass}>
							<a
								href={href}
								target="_blank"
								rel="noopener noreferrer"
								className="flex min-h-11 min-w-0 flex-1 items-center gap-3 pl-3.5 text-accent hover:bg-transparent"
							>
								<LinkIcon className="shrink-0 text-label-2" />
								<span className="truncate">{label}</span>
							</a>
							<X
								label={`Remove ${label}`}
								onClick={() => set((p) => ({ links: p.links.filter((l) => l !== line) }))}
							/>
						</li>
					);
				})}
				<AddRow
					placeholder={parts.links.length ? "Add another link" : "Paste a link"}
					inputMode="url"
					icon={<LinkIcon className="" />}
					invalidHint="Not a web link. Try something like example.com/page"
					onAdd={(typed) => {
						const link = toLink(typed);
						if (!link) return false;
						set((p) => (p.links.includes(link) ? {} : { links: [...p.links, link] }));
						return true;
					}}
				/>
			</Section>

			<Section title="Note">
				<li>
					<NoteText value={parts.text} onChange={(text) => set(() => ({ text }))} />
				</li>
			</Section>
		</>
	);
}

/** Auto-growing textarea, saved on blur. */
function NoteText({ value, onChange }: { value: string; onChange: (text: string) => void }) {
	const [draft, setDraft] = useState(value);
	const ta = useRef<HTMLTextAreaElement>(null);
	// Outside changes (another field saved, sync) show up unless the user is typing here.
	useEffect(() => {
		if (document.activeElement !== ta.current) setDraft(value);
	}, [value]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when text changes
	useEffect(() => {
		if (!ta.current) return;
		ta.current.style.height = "auto";
		ta.current.style.height = `${ta.current.scrollHeight}px`;
	}, [draft]);
	return (
		<textarea
			ref={ta}
			value={draft}
			onChange={(e) => setDraft(e.target.value)}
			onBlur={() => draft !== value && onChange(draft)}
			maxLength={20_000}
			rows={3}
			placeholder="Anything else"
			aria-label="Note"
			className="block min-h-24 w-full resize-none bg-transparent px-4 py-3 text-label outline-none"
		/>
	);
}
