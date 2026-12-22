import { format } from "date-fns";
import { type ReactNode, useId, useRef, useState } from "react";
import { monthGrid, parseDate, shiftMonth, todayStr } from "../lib/dates";

/** Mouse/trackpad devices get custom popovers; touch keeps the native OS pickers. */
const desktop = matchMedia("(hover: hover) and (pointer: fine)").matches;

const fieldClass = "min-h-11 bg-transparent text-accent tabular-nums";

/** Button + top-layer popover (native popover API: light dismiss and Esc for free). */
function PopoverField({
	label,
	ariaLabel,
	// No hover fill: a full-height block looked heavy in a row; the accent text just dims.
	className = `${fieldClass} rounded-md px-1.5 hover:opacity-60 focus-visible:outline-2 focus-visible:outline-accent aria-expanded:opacity-60`,
	onOpen,
	children,
}: {
	label: ReactNode;
	ariaLabel: string;
	className?: string;
	onOpen?: (el: HTMLElement) => void;
	children: (close: () => void) => ReactNode;
}) {
	const id = useId();
	const btn = useRef<HTMLButtonElement>(null);
	const pop = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState(false);
	const close = () => pop.current?.hidePopover();
	return (
		<>
			<button
				ref={btn}
				type="button"
				popoverTarget={id}
				aria-label={ariaLabel}
				aria-expanded={open}
				className={`cursor-pointer transition-colors ${className}`}
			>
				{label}
			</button>
			<div
				ref={pop}
				id={id}
				popover="auto"
				className="picker"
				onToggle={(e) => {
					const isOpen = e.newState === "open";
					setOpen(isOpen);
					const p = pop.current;
					const r = btn.current?.getBoundingClientRect();
					if (!isOpen || !p || !r) return;
					// Below the button, flipped up when it would run off-screen; aligned to whichever
					// button edge faces the middle of the viewport.
					const top =
						r.bottom + 6 + p.offsetHeight > innerHeight ? r.top - 6 - p.offsetHeight : r.bottom + 6;
					p.style.top = `${Math.max(8, top)}px`;
					const left = r.left + r.width / 2 < innerWidth / 2 ? r.left : r.right - p.offsetWidth;
					p.style.left = `${Math.max(8, Math.min(left, innerWidth - 8 - p.offsetWidth))}px`;
					onOpen?.(p);
				}}
			>
				{children(close)}
			</div>
		</>
	);
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function DateField({
	value,
	onChange,
	min,
	max,
	ariaLabel = "Date",
}: {
	value: string;
	onChange: (date: string) => void;
	min?: string;
	max?: string;
	ariaLabel?: string;
}) {
	const [month, setMonth] = useState(value.slice(0, 7));
	if (!desktop)
		return (
			<input
				type="date"
				value={value}
				min={min}
				max={max}
				onChange={(e) => e.target.value && onChange(e.target.value)}
				className={fieldClass}
				aria-label={ariaLabel}
			/>
		);
	const today = todayStr();
	const ok = (d: string) => (!min || d >= min) && (!max || d <= max);
	const nav = "grid size-8 cursor-pointer place-items-center rounded-md text-accent hover:bg-fill";
	return (
		<PopoverField
			ariaLabel={ariaLabel}
			label={format(parseDate(value), "d MMM yyyy")}
			onOpen={() => setMonth(value.slice(0, 7))}
		>
			{(close) => (
				<div className="w-64">
					<div className="flex items-center justify-between pb-2">
						<span className="pl-1 text-sm font-semibold">
							{format(parseDate(`${month}-01`), "MMMM yyyy")}
						</span>
						<span className="flex">
							<button
								type="button"
								className={nav}
								onClick={() => setMonth(shiftMonth(month, -1))}
								aria-label="Previous month"
							>
								‹
							</button>
							<button
								type="button"
								className={nav}
								onClick={() => setMonth(shiftMonth(month, 1))}
								aria-label="Next month"
							>
								›
							</button>
						</span>
					</div>
					<div className="grid grid-cols-7 text-center text-[11px] text-label-2">
						{WEEKDAYS.map((d, i) => (
							<span key={i} className="pb-1">
								{d}
							</span>
						))}
						{monthGrid(month).map((d) => {
							const selected = d === value;
							return (
								<button
									key={d}
									type="button"
									disabled={!ok(d)}
									onClick={() => {
										onChange(d);
										close();
									}}
									className={`mx-auto grid size-8 cursor-pointer place-items-center rounded-full text-[13px] tabular-nums transition-colors disabled:cursor-default disabled:opacity-30 ${
										selected
											? "bg-accent font-semibold text-white"
											: `hover:bg-fill ${d === today ? "font-semibold text-accent" : ""} ${d.startsWith(month) ? "" : "text-label-2"}`
									}`}
								>
									{Number(d.slice(8))}
								</button>
							);
						})}
					</div>
					{ok(today) && (
						<button
							type="button"
							onClick={() => {
								onChange(today);
								close();
							}}
							className="mt-2 min-h-8 w-full cursor-pointer rounded-md text-sm text-accent hover:bg-fill"
						>
							Today
						</button>
					)}
				</div>
			)}
		</PopoverField>
	);
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
const nowHHMM = () => format(new Date(), "HH:mm");

/** "HH:MM" or "" (unset). */
export function TimeField({
	value,
	onChange,
	ariaLabel,
}: {
	value: string;
	onChange: (time: string) => void;
	ariaLabel: string;
}) {
	if (!desktop)
		return (
			<input
				type="time"
				value={value}
				onChange={(e) => onChange(e.target.value)}
				className={fieldClass}
				aria-label={ariaLabel}
			/>
		);
	const [h, m] = value ? value.split(":") : ["", ""];
	// Keep an off-grid minute (e.g. 10:07) selectable.
	const minutes = m && !MINUTES.includes(m) ? [...MINUTES, m].sort() : MINUTES;
	const cell = (on: boolean) =>
		`block w-full cursor-pointer rounded-md py-1 text-center text-[13px] tabular-nums transition-colors ${
			on ? "bg-accent font-semibold text-white" : "hover:bg-fill"
		}`;
	return (
		<PopoverField
			ariaLabel={ariaLabel}
			label={value || <span className="text-label-2">--:--</span>}
			onOpen={(p) =>
				requestAnimationFrame(() =>
					p.querySelectorAll("[aria-pressed=true]").forEach((el) => {
						el.scrollIntoView({ block: "center" });
					}),
				)
			}
		>
			{(close) => (
				<div className="w-40">
					<div className="grid h-52 grid-cols-2 gap-1">
						{[
							{ list: HOURS, cur: h, set: (x: string) => `${x}:${m || "00"}` },
							{ list: minutes, cur: m, set: (x: string) => `${h || nowHHMM().slice(0, 2)}:${x}` },
						].map((col, i) => (
							<div
								key={i}
								className="overflow-y-auto overscroll-contain px-0.5 [scrollbar-width:none]"
							>
								{col.list.map((x) => (
									<button
										key={x}
										type="button"
										aria-pressed={x === col.cur}
										onClick={() => onChange(col.set(x))}
										className={cell(x === col.cur)}
									>
										{x}
									</button>
								))}
							</div>
						))}
					</div>
					<div className="mt-2 flex gap-1 border-t border-separator pt-2 text-sm">
						<button
							type="button"
							onClick={() => {
								onChange(nowHHMM());
								close();
							}}
							className="min-h-8 flex-1 cursor-pointer rounded-md text-accent hover:bg-fill"
						>
							Now
						</button>
						<button
							type="button"
							onClick={() => {
								onChange("");
								close();
							}}
							className="min-h-8 flex-1 cursor-pointer rounded-md text-label-2 hover:bg-fill"
						>
							Clear
						</button>
					</div>
				</div>
			)}
		</PopoverField>
	);
}

// Curated, not the full Unicode set: anything else can be typed or pasted in the box.
const EMOJI_GROUPS: [string, string][] = [
	["Fitness", "🏋️ 🏃 🚶 🚴 🏊 🧘 🤸 🧗 ⚽ 🏀 🎾 🏸 🏓 ⛳ 🥊 🛹 ⛷️ 🥾"],
	["Health", "💪 🫀 🧠 🦷 💊 🩺 😴 🛌 🚿 🧴 💧 ⚖️"],
	["Food & drink", "☕ 🍵 🧋 🥤 🍺 🍷 💧 🥗 🍎 🍳 🍜 🍕 🍰 🍫 🥛 🍽️"],
	["Learning", "📚 📖 ✍️ 📝 🧑‍💻 💻 🗣️ 🌐 🧮 🔬 🎓 🧩"],
	["Hobbies", "🎸 🎹 🥁 🎻 🎤 🎧 🎨 📷 🎮 ♟️ 🧶 🪴 🎬 🧑‍🍳"],
	["Work", "💼 📊 📈 📅 📞 ✉️ 🗂️ 🛠️ 🚀 💡 🎯 ⏱️"],
	["Home & life", "🏠 🧹 🧺 🛒 🐶 🐱 👶 👨‍👩‍👧 🚗 💰 🙏 ❤️"],
	["Other", "⭐️ ✅ 🔥 🌱 🌞 🌙 🎉 📍 🔔 🧘‍♀️ 🫧 🙂"],
];

/** Emoji button + popover grid; also accepts typed/pasted emoji (or the OS picker). */
export function EmojiField({
	value,
	onChange,
	className,
}: {
	value: string;
	onChange: (emoji: string) => void;
	className: string;
}) {
	return (
		<PopoverField
			ariaLabel="Emoji icon"
			className={className}
			label={value || <span className="text-label-2">🙂</span>}
		>
			{(close) => {
				const pick = (e: string) => {
					onChange(e);
					close();
				};
				return (
					<div className="w-72">
						<form
							className="flex gap-1 pb-2"
							onSubmit={(e) => {
								e.preventDefault();
								const v = String(new FormData(e.currentTarget).get("emoji") ?? "").trim();
								if (v) pick(v);
							}}
						>
							<input
								name="emoji"
								maxLength={8}
								placeholder="Type or paste any emoji"
								aria-label="Custom emoji"
								className="min-h-8 min-w-0 flex-1 rounded-md bg-fill px-2 text-sm outline-none"
							/>
							{value && (
								<button
									type="button"
									onClick={() => pick("")}
									className="min-h-8 rounded-md px-2 text-sm text-label-2 hover:bg-fill"
								>
									Remove
								</button>
							)}
						</form>
						<div className="max-h-72 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin]">
							{EMOJI_GROUPS.map(([name, list]) => (
								<section key={name} className="pb-1">
									<h3 className="px-1 pt-1 text-[11px] font-semibold text-label-2">{name}</h3>
									<div className="grid grid-cols-8">
										{list.split(" ").map((e) => (
											<button
												key={e}
												type="button"
												onClick={() => pick(e)}
												aria-label={e}
												aria-pressed={e === value}
												className={`grid h-9 w-full place-items-center rounded-md text-xl hover:bg-fill ${
													e === value ? "bg-fill-2" : ""
												}`}
											>
												{e}
											</button>
										))}
									</div>
								</section>
							))}
						</div>
					</div>
				);
			}}
		</PopoverField>
	);
}
