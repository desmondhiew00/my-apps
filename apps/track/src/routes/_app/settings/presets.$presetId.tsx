import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Note } from "../../../components/Note";
import { BackHeader, CellButton, inputClass, Section } from "../../../components/ui";
import { WeekdayPicker } from "../../../components/WeekdayPicker";
import { countEntries, deletePreset } from "../../../lib/actions";
import { update as updateRow } from "../../../lib/db";
import { useGroups, usePreset } from "../../../lib/queries";

export const Route = createFileRoute("/_app/settings/presets/$presetId")({ component: PresetPage });

// iOS system colors
const COLORS = [
	"#ff3b30",
	"#ff9500",
	"#ffcc00",
	"#34c759",
	"#00c7be",
	"#30b0c7",
	"#007aff",
	"#5856d6",
	"#af52de",
	"#ff2d55",
];

function PresetPage() {
	const { presetId } = Route.useParams();
	const navigate = useNavigate();
	const preset = usePreset(presetId);
	const groups = useGroups();

	if (preset === undefined) return null;
	const back = { to: "/settings/groups/$groupId", params: { groupId: preset.groupId } } as const;
	if (preset.deleted)
		return <BackHeader title="Activity deleted" onBack={() => navigate({ to: "/settings" })} />;

	const update = (patch: Partial<typeof preset>) => updateRow("presets", preset.id, patch);

	const remove = async () => {
		const n = await countEntries([preset.id]);
		if (!confirm(`Delete "${preset.name}" and its ${n} logged entries? This can't be undone.`))
			return;
		await deletePreset(preset);
		navigate(back);
	};

	return (
		<>
			<BackHeader title={`${preset.icon} ${preset.name}`} onBack={() => navigate(back)} />

			<Section title="Activity" footer="Default minutes 0 = counted without duration.">
				<li className="flex items-center">
					<input
						key={`i${preset.updatedAt}`}
						defaultValue={preset.icon}
						maxLength={8}
						aria-label="Emoji"
						onBlur={(e) =>
							e.target.value.trim() !== preset.icon && update({ icon: e.target.value.trim() })
						}
						className={`${inputClass} w-16 border-r border-separator text-center`}
					/>
					<input
						key={`n${preset.updatedAt}`}
						defaultValue={preset.name}
						maxLength={50}
						aria-label="Name"
						onBlur={(e) =>
							e.target.value.trim() &&
							e.target.value.trim() !== preset.name &&
							update({ name: e.target.value.trim() })
						}
						className={inputClass}
					/>
				</li>
				<li className="flex items-center justify-between px-4">
					<span>Default minutes</span>
					<input
						key={`m${preset.updatedAt}`}
						type="number"
						inputMode="numeric"
						min={0}
						max={1440}
						defaultValue={preset.defaultMin}
						onBlur={(e) => {
							const v = Math.round(Number(e.target.value));
							if (Number.isFinite(v) && v >= 0 && v <= 1440 && v !== preset.defaultMin)
								update({ defaultMin: v });
						}}
						className="min-h-11 w-20 bg-transparent text-right outline-none"
					/>
				</li>
				<li className="flex flex-wrap gap-2 p-4">
					{COLORS.map((c) => (
						<button
							key={c}
							type="button"
							aria-label={c}
							aria-pressed={preset.color === c}
							onClick={() => update({ color: c })}
							className={`size-11 rounded-full ${preset.color === c ? "ring-2 ring-label ring-offset-2 ring-offset-cell" : ""}`}
							style={{ background: c }}
						/>
					))}
				</li>
			</Section>

			<Section
				title="Repeat"
				footer="Shown on Today on these days. You can always log it manually."
			>
				<li>
					<WeekdayPicker value={preset.days} onChange={(days) => update({ days })} />
				</li>
			</Section>

			<Section
				title="Note template"
				footer="Copied into each new entry, where checklist ticks are saved."
			>
				<li>
					<Note value={preset.note} onChange={(note) => update({ note })} />
				</li>
			</Section>

			<Section title="Group">
				<li className="px-4">
					<select
						value={preset.groupId}
						onChange={(e) => update({ groupId: e.target.value })}
						className="min-h-11 w-full bg-transparent text-label outline-none"
						aria-label="Group"
					>
						{groups?.map((g) => (
							<option key={g.id} value={g.id}>
								{g.emoji} {g.name}
								{g.archived ? " (archived)" : ""}
							</option>
						))}
					</select>
				</li>
			</Section>

			<Section footer="Archived activities are hidden when logging; their history stays.">
				<CellButton onClick={() => update({ archived: preset.archived ? 0 : 1 })}>
					{preset.archived ? "Unarchive" : "Archive"}
				</CellButton>
				<CellButton onClick={remove} className="text-danger">
					Delete…
				</CellButton>
			</Section>
		</>
	);
}
