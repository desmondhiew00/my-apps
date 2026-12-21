import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
	BackHeader,
	CellButton,
	cellClass,
	inputClass,
	MoveButtons,
	Section,
} from "../../../components/ui";
import { countEntries, createPreset, deleteGroup, move } from "../../../lib/actions";
import { db, update as updateRow } from "../../../lib/db";
import { useGroup, usePresets } from "../../../lib/queries";

export const Route = createFileRoute("/_app/settings/groups/$groupId")({ component: GroupPage });

function GroupPage() {
	const { groupId } = Route.useParams();
	const navigate = useNavigate();
	const group = useGroup(groupId);
	const presets = usePresets(groupId);

	if (group === undefined) return null; // loading
	if (group.deleted)
		return <BackHeader title="Group deleted" onBack={() => navigate({ to: "/settings" })} />;

	const update = (patch: Partial<typeof group>) => updateRow("groups", group.id, patch);

	const addPreset = async () => {
		const p = await createPreset(group.id);
		navigate({ to: "/settings/presets/$presetId", params: { presetId: p.id } });
	};

	const remove = async () => {
		const live = await db.groups.filter((g) => !g.deleted).count();
		if (live <= 1) return alert("You can't delete your only group.");
		const entries = await countEntries((presets ?? []).map((p) => p.id));
		const typed = prompt(
			`Delete "${group.name}", its ${presets?.length ?? 0} activities and ${entries} logged entries? This can't be undone.\n\nType the group name to confirm.`,
		);
		if (typed?.trim() !== group.name.trim()) return;
		await deleteGroup(group);
		navigate({ to: "/settings" });
	};

	return (
		<>
			<BackHeader
				title={`${group.emoji} ${group.name}`}
				onBack={() => navigate({ to: "/settings" })}
			/>

			<Section title="Group">
				<li className="flex items-center">
					<input
						key={`e${group.updatedAt}`}
						defaultValue={group.emoji}
						maxLength={8}
						aria-label="Emoji"
						onBlur={(e) =>
							e.target.value.trim() !== group.emoji && update({ emoji: e.target.value.trim() })
						}
						className={`${inputClass} w-16 border-r border-separator text-center`}
					/>
					<input
						key={`n${group.updatedAt}`}
						defaultValue={group.name}
						maxLength={50}
						aria-label="Name"
						onBlur={(e) =>
							e.target.value.trim() &&
							e.target.value.trim() !== group.name &&
							update({ name: e.target.value.trim() })
						}
						className={inputClass}
					/>
				</li>
			</Section>

			<Section title="Activities">
				{presets?.map((p, i) => (
					<li key={p.id} className="flex items-center">
						<Link
							to="/settings/presets/$presetId"
							params={{ presetId: p.id }}
							className={`${cellClass} min-w-0 flex-1 ${p.archived ? "opacity-50" : ""}`}
						>
							<span className="size-3 shrink-0 rounded-full" style={{ background: p.color }} />
							<span className="truncate">
								{p.icon} {p.name}
							</span>
							{p.archived ? <span className="text-xs text-label-2">Archived</span> : null}
						</Link>
						<MoveButtons
							first={i === 0}
							last={i === presets.length - 1}
							onMove={(dir) => move("presets", presets, i, dir)}
						/>
					</li>
				))}
				<CellButton onClick={addPreset} className="text-accent">
					New activity
				</CellButton>
			</Section>

			<Section footer="Archived groups are hidden from the switcher; their history stays in Calendar and Stats.">
				<CellButton onClick={() => update({ archived: group.archived ? 0 : 1 })}>
					{group.archived ? "Unarchive group" : "Archive group"}
				</CellButton>
				<CellButton onClick={remove} className="text-danger">
					Delete group…
				</CellButton>
			</Section>
		</>
	);
}
