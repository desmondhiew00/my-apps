import { createFileRoute, useRouter } from "@tanstack/react-router";
import { format } from "date-fns";
import { DurationPicker, NumberField, TimeRange } from "../../components/DurationPicker";
import { Note } from "../../components/Note";
import { DateField } from "../../components/Pickers";
import { BackHeader, CellButton, Section } from "../../components/ui";
import { parseDate, todayStr } from "../../lib/dates";
import { remove, update } from "../../lib/db";
import { useEntry, usePresetMap } from "../../lib/queries";

export const Route = createFileRoute("/_app/entries/$entryId")({ component: EntryPage });

function EntryPage() {
	const { entryId } = Route.useParams();
	const router = useRouter();
	const entry = useEntry(entryId);
	const presets = usePresetMap();
	// Back to wherever we came from (Today or a Calendar day).
	const back = () =>
		router.history.canGoBack() ? router.history.back() : router.navigate({ to: "/today" });

	if (entry === undefined) return null;
	if (entry.deleted) return <BackHeader title="Entry deleted" onBack={back} />;

	const set = (patch: Parameters<typeof update<"entries">>[2]) =>
		update("entries", entry.id, patch);
	const preset = presets?.get(entry.presetId);
	const icon = preset?.icon ?? "";

	return (
		<>
			<BackHeader title={`${icon} ${entry.name}`.trim()} onBack={back} />
			<p className="text-label-2">{format(parseDate(entry.date), "EEEE, d MMM yyyy")}</p>

			<Note value={entry.note} onChange={(note) => set({ note })} />

			<Section title="Duration">
				<li>
					<DurationPicker value={entry.minutes} onChange={(minutes) => set({ minutes })} />
				</li>
				<li>
					<TimeRange timeFrom={entry.timeFrom} timeTo={entry.timeTo} onChange={set} />
				</li>
				{preset?.unit && (
					<li>
						<NumberField
							unit={preset.unit}
							value={entry.value ?? 0}
							onChange={(value) => set({ value })}
						/>
					</li>
				)}
			</Section>

			<Section>
				<li>
					<div className="flex min-h-11 items-center justify-between px-4">
						<span>Date</span>
						<DateField value={entry.date} max={todayStr()} onChange={(date) => set({ date })} />
					</div>
				</li>
			</Section>

			<Section>
				<CellButton
					className="text-danger"
					onClick={async () => {
						if (!confirm("Delete this entry?")) return;
						await remove("entries", entry.id);
						back();
					}}
				>
					Delete entry
				</CellButton>
			</Section>
		</>
	);
}
