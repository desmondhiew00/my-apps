import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { Entry, Preset } from "../../../shared/schema";
import { AddEntrySheet } from "../../components/AddEntrySheet";
import { EntryList } from "../../components/EntryList";
import { GroupSwitcher } from "../../components/GroupSwitcher";
import { Sheet } from "../../components/Sheet";
import { SyncStatus } from "../../components/SyncStatus";
import { TodoList } from "../../components/TodoList";
import {
	Badge,
	DayHeader,
	daySummary,
	NoteBadges,
	ProgressIcon,
	SectionTitle,
} from "../../components/ui";
import { endEntry, isRunning, logNow, startNow } from "../../lib/actions";
import { formatMinutes, parseDate, todayStr, weekdayOf } from "../../lib/dates";
import { useActiveGroup, useEntriesOn, usePresetMap, usePresets } from "../../lib/queries";

export const Route = createFileRoute("/_app/today")({ component: Today });

/** Re-renders when the local date changes (app left open past midnight). */
function useToday() {
	const [today, setToday] = useState(todayStr);
	useEffect(() => {
		const check = () => setToday(todayStr());
		const id = setInterval(check, 60_000);
		document.addEventListener("visibilitychange", check);
		return () => {
			clearInterval(id);
			document.removeEventListener("visibilitychange", check);
		};
	}, []);
	return today;
}

/** Newest few, so a busy day doesn't push everything else off screen. */
const LIMIT = 5;

function Today() {
	const today = useToday();
	const group = useActiveGroup();
	const presets = usePresets(group?.id)?.filter((p) => !p.archived);
	const entriesAll = useEntriesOn(today);
	const [sheet, setSheet] = useState<{ presetId?: string } | null>(null);
	const [menu, setMenu] = useState<Preset | null>(null);
	const [showAll, setShowAll] = useState(false);

	const presetIds = new Set(presets?.map((p) => p.id));
	const entries = entriesAll?.filter((e) => presetIds.has(e.presetId)).reverse();
	const running = entriesAll?.filter(isRunning) ?? [];
	const wd = weekdayOf(today);
	const routine = presets?.filter((p) => p.days.includes(wd)) ?? [];
	const routineDone = routine.filter((p) => entries?.some((e) => e.presetId === p.id)).length;

	return (
		<>
			<DayHeader
				date={parseDate(today)}
				summary={daySummary(entries, true)}
				end={
					<span className="mb-1 md:hidden">
						<SyncStatus />
					</span>
				}
			/>
			<GroupSwitcher />

			{running.length > 0 && (
				<section className="mt-5">
					<SectionTitle>Running</SectionTitle>
					<ul className="space-y-2">
						{running.map((e) => (
							<RunningRow key={e.id} entry={e} />
						))}
					</ul>
				</section>
			)}

			<section className="mt-5">
				<SectionTitle>
					Log
					{routine.length > 0 && (
						<ProgressIcon done={routineDone} total={routine.length} what="routine" />
					)}
				</SectionTitle>
				<div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2.5">
					{/* Only today's routine; every other activity is under More. */}
					{routine.map((p) => (
						<Tile
							key={p.id}
							preset={p}
							logged={entries?.filter((e) => e.presetId === p.id) ?? []}
							onTap={() => setSheet({ presetId: p.id })}
							onHold={() => setMenu(p)}
						/>
					))}
					<button
						type="button"
						onClick={() => setSheet({})}
						aria-label="Log another activity"
						className="flex flex-col items-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-label-2/40 px-1.5 py-3 hover:bg-fill"
					>
						<span className="grid size-12 place-items-center rounded-full bg-accent/12 text-accent">
							<svg
								viewBox="0 0 24 24"
								className="size-6"
								stroke="currentColor"
								strokeWidth={2.4}
								strokeLinecap="round"
								aria-hidden
							>
								<path d="M12 5v14M5 12h14" />
							</svg>
						</span>
						<span className="text-sm font-medium">More</span>
						<span className="-mt-1.5 text-xs text-label-2">other activities</span>
					</button>
				</div>
				<p className="mt-1.5 px-1 text-xs text-label-2">
					Tap to log · hold or right-click to start a timer
				</p>
			</section>

			{group && (
				<div className="mt-6">
					<TodoList groupId={group.id} today={today} />
				</div>
			)}

			{!!entries?.length && (
				<section className="mt-6">
					<SectionTitle>Today</SectionTitle>
					<EntryList entries={showAll ? entries : entries.slice(0, LIMIT)} empty="" />
					{entries.length > LIMIT && (
						<button
							type="button"
							onClick={() => setShowAll(!showAll)}
							className="mt-1 min-h-9 px-1 text-sm font-medium text-accent hover:opacity-70"
						>
							{showAll ? "Show less" : `Show all ${entries.length}`}
						</button>
					)}
				</section>
			)}

			<AddEntrySheet
				open={sheet !== null}
				onClose={() => setSheet(null)}
				presetId={sheet?.presetId}
				groupId={group?.id}
			/>

			<Sheet
				open={menu !== null}
				onClose={() => setMenu(null)}
				title={menu ? `${menu.icon} ${menu.name}`.trim() : ""}
			>
				<div className="mt-2 divide-y divide-separator overflow-hidden rounded-2xl bg-cell">
					{(
						[
							["▶  Start timer now", startNow],
							["✓  Log now, no details", logNow],
						] as const
					).map(([label, act]) => (
						<button
							key={label}
							type="button"
							onClick={() => {
								if (menu) act(menu);
								setMenu(null);
							}}
							className="flex min-h-12 w-full items-center px-4 text-left"
						>
							{label}
						</button>
					))}
				</div>
			</Sheet>
		</>
	);
}

/** Minimal tile: tinted badge, name, one quiet detail line, a check once logged today. */
function Tile({
	preset: p,
	logged,
	onTap,
	onHold,
}: {
	preset: Preset;
	logged: Entry[];
	onTap: () => void;
	onHold: () => void;
}) {
	const hold = useRef<{ timer: number; fired: boolean } | null>(null);
	const running = logged.some(isRunning);
	const min = logged.reduce((s, e) => s + e.minutes, 0);
	const detail = running
		? "running"
		: logged.length
			? min
				? formatMinutes(min)
				: `×${logged.length}`
			: p.defaultMin
				? formatMinutes(p.defaultMin)
				: "count";
	const cancel = () => hold.current && clearTimeout(hold.current.timer);

	return (
		<button
			type="button"
			// Long press opens the menu; the click that follows it is swallowed.
			onPointerDown={() => {
				cancel();
				const h = { fired: false, timer: 0 };
				h.timer = window.setTimeout(() => {
					h.fired = true;
					navigator.vibrate?.(10);
					onHold();
				}, 450);
				hold.current = h;
			}}
			onPointerUp={cancel}
			onPointerLeave={cancel}
			onPointerCancel={cancel}
			onContextMenu={(e) => {
				e.preventDefault();
				if (!hold.current?.fired) onHold();
			}}
			onClick={() => {
				if (!hold.current?.fired) onTap();
				hold.current = null;
			}}
			className="relative flex flex-col items-center gap-1.5 rounded-2xl bg-cell px-1.5 py-3 shadow-[0_1px_2px_rgb(43_33_26/0.06)] transition select-none [-webkit-touch-callout:none] hover:bg-[color-mix(in_srgb,var(--color-cell),var(--color-label)_4%)] motion-safe:active:scale-[0.97]"
		>
			<Badge icon={p.icon} name={p.name} color={p.color} className="size-12 text-2xl" />
			<span className="w-full truncate text-sm font-medium">{p.name}</span>
			<span className="-mt-1.5 text-xs text-label-2 tabular-nums">{detail}</span>
			{/* Today's latest log of it once logged (its ticks), else the activity's template. */}
			<span className="absolute top-2.5 left-2.5">
				<NoteBadges md={logged[0]?.note ?? p.note} />
			</span>
			{(running || logged.length > 0) && (
				<span
					className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-accent text-[11px] text-white"
					role="img"
					aria-label={running ? "Running" : "Logged"}
				>
					{running ? "●" : "✓"}
				</span>
			)}
		</button>
	);
}

/** "1:05:09" since the entry's start time today. */
function Elapsed({ from }: { from: string }) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(id);
	}, []);
	const start = new Date();
	start.setHours(Number(from.slice(0, 2)), Number(from.slice(3, 5)), 0, 0);
	const s = Math.max(0, Math.floor((now - start.getTime()) / 1000));
	const pad = (n: number) => String(n).padStart(2, "0");
	return (
		<>
			{Math.floor(s / 3600)}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}
		</>
	);
}

function RunningRow({ entry: e }: { entry: Entry }) {
	const icon = usePresetMap()?.get(e.presetId)?.icon ?? "";
	return (
		<li className="flex items-center gap-3 rounded-2xl bg-accent/14 px-3 py-2.5">
			<Badge icon={icon} name={e.name} color={e.color} />
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-medium">{e.name}</span>
				<span className="block font-serif text-2xl font-semibold tabular-nums">
					<Elapsed from={e.timeFrom ?? ""} />
				</span>
			</span>
			<button
				type="button"
				onClick={() => endEntry(e)}
				className="min-h-10 rounded-full bg-accent px-4 font-semibold text-white"
			>
				End
			</button>
		</li>
	);
}
