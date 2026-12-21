import { setActiveGroup, useActiveGroup, useGroups } from "../lib/queries";

export const ALL = "all";

/**
 * Pills for switching the active group. With `value`/`onChange` it's controlled
 * (e.g. Calendar's "All groups" option); otherwise it drives the remembered active group.
 */
export function GroupSwitcher({
	value,
	onChange,
	allowAll = false,
}: {
	value?: string;
	onChange?: (id: string) => void;
	allowAll?: boolean;
}) {
	const groups = useGroups()?.filter((g) => !g.archived) ?? [];
	const active = useActiveGroup();
	const selected = value ?? active?.id;
	const select = onChange ?? setActiveGroup;
	const options = [
		...groups.map((g) => ({ id: g.id, label: `${g.emoji} ${g.name}` })),
		...(allowAll ? [{ id: ALL, label: "All groups" }] : []),
	];
	if (options.length < 2) return null;
	return (
		<div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
			{options.map((o) => (
				<button
					key={o.id}
					type="button"
					role="tab"
					aria-selected={o.id === selected}
					onClick={() => select(o.id)}
					className={`min-h-9 shrink-0 rounded-full px-3 text-sm ${
						o.id === selected ? "bg-accent text-white" : "bg-cell text-label"
					}`}
				>
					{o.label}
				</button>
			))}
		</div>
	);
}
