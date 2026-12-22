import { useSyncStatus } from "../lib/sync";

const COLORS = {
	ok: "bg-success",
	busy: "bg-[#b97a12]",
	bad: "bg-danger",
	off: "bg-label-2",
};

/**
 * Small dot + label: synced / N pending / offline / signed out. Without the label (phone
 * header) it stays out of sight unless offline or failing: syncing flickers by on every
 * write, and signed-out already has its own banner.
 */
export function SyncStatus({ showLabel = false }: { showLabel?: boolean }) {
	const { state, pending } = useSyncStatus();
	if (!showLabel && state !== "offline" && state !== "error") return null;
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
			<span className={`rounded-full ${color} ${showLabel ? "size-2" : "size-1.5 opacity-60"}`} />
			{showLabel ? label : <span className="sr-only">{label}</span>}
		</span>
	);
}
