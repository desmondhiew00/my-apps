import { useSyncStatus } from "../lib/sync";

const COLORS = {
	ok: "bg-[#34c759]",
	busy: "bg-[#ff9500]",
	bad: "bg-danger",
	off: "bg-label-2",
};

/** Small dot + label: synced / N pending / offline / signed out. */
export function SyncStatus({ showLabel = false }: { showLabel?: boolean }) {
	const { state, pending } = useSyncStatus();
	const [color, label] =
		state === "signed-out"
			? [COLORS.bad, "Signed out — not syncing"]
			: state === "error"
				? [COLORS.bad, "Sync error"]
				: state === "offline"
					? [COLORS.off, pending ? `Offline · ${pending} pending` : "Offline"]
					: pending || state === "syncing"
						? [COLORS.busy, pending ? `${pending} pending` : "Syncing…"]
						: [COLORS.ok, "Synced"];
	return (
		<span className="inline-flex items-center gap-2 text-sm text-label-2" title={label}>
			<span className={`size-2 rounded-full ${color}`} />
			{showLabel ? label : <span className="sr-only">{label}</span>}
		</span>
	);
}
