import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Note } from "../../../components/Note";
import { EmojiField } from "../../../components/Pickers";
import { BackHeader, CellButton, inputClass, Section } from "../../../components/ui";
import { WeekdayPicker } from "../../../components/WeekdayPicker";
import { countEntries, deletePreset, updatePreset } from "../../../lib/actions";
import { useGroups, usePreset } from "../../../lib/queries";

export const Route = createFileRoute("/_app/settings/presets/$presetId")({ component: PresetPage });

// iOS system colors, then earthier tones (coffee, food, outdoors). Any other colour via the picker.
const COLORS: [string, string][] = [
	["#ff3b30", "Red"],
	["#ff9500", "Orange"],
	["#ffcc00", "Yellow"],
	["#34c759", "Green"],
	["#00c7be", "Mint"],
	["#30b0c7", "Teal"],
	["#32ade6", "Cyan"],
	["#007aff", "Blue"],
	["#5856d6", "Indigo"],
	["#af52de", "Purple"],
	["#ff2d55", "Pink"],
	["#a2845e", "Brown"],
	["#6f4e37", "Coffee"],
	["#d4a373", "Sand"],
	["#8a9a5b", "Olive"],
	["#2e7d32", "Forest"],
	["#1f3a93", "Navy"],
	["#f4a3b5", "Rose"],
	["#5b6b7a", "Slate"],
	["#8e8e93", "Gray"],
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

	const update = (patch: Partial<typeof preset>) => updatePreset(preset.id, patch);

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
					<EmojiField
						value={preset.icon}
						onChange={(v) => v !== preset.icon && update({ icon: v })}
						className="min-h-11 w-16 shrink-0 border-r border-separator text-xl hover:bg-fill"
					/>
					<input
						key={`n${preset.updatedAt}`}
						defaultValue={preset.name}
						maxLength={50}
						aria-label="Name"
						placeholder="Name"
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
					{COLORS.map(([c, name]) => (
						<button
							key={c}
							type="button"
							aria-label={name}
							title={name}
							aria-pressed={preset.color === c}
							onClick={() => update({ color: c })}
							className={`size-11 rounded-full transition-transform hover:scale-110 ${preset.color === c ? "ring-2 ring-label ring-offset-2 ring-offset-cell" : ""}`}
							style={{ background: c }}
						/>
					))}
					{/* Native colour picker for anything not in the palette. */}
					<label
						title="Custom colour"
						className={`relative grid size-11 cursor-pointer place-items-center rounded-full transition-transform hover:scale-110 ${
							COLORS.some(([c]) => c === preset.color)
								? ""
								: "ring-2 ring-label ring-offset-2 ring-offset-cell"
						}`}
						style={{
							background: COLORS.some(([c]) => c === preset.color)
								? "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)"
								: preset.color,
						}}
					>
						<input
							type="color"
							key={preset.color}
							defaultValue={preset.color}
							// Native "change" fires once when the picker closes; React's onChange fires
							// on every drag tick, and each save rewrites this activity's entries.
							ref={(el) => {
								if (el) el.onchange = () => update({ color: el.value });
							}}
							aria-label="Custom colour"
							className="absolute inset-0 size-full cursor-pointer opacity-0"
						/>
					</label>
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
						className="min-h-11 w-full bg-transparent text-label outline-none [--chevron-x:0px]"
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
