import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { SyncStatus } from "../../../components/SyncStatus";
import {
	CellButton,
	cellClass,
	MoveButtons,
	Section,
	sortLinkClass,
	sortRowClass,
} from "../../../components/ui";
import { createGroup, move } from "../../../lib/actions";
import { ApiError, api } from "../../../lib/api";
import {
	deviceName,
	markSignedOut,
	passkeyError,
	registerPasskey,
	signOut,
} from "../../../lib/auth";
import { buildBackup, download, importBackup, parseBackup, toCsv } from "../../../lib/backup";
import { todayStr } from "../../../lib/dates";
import { db } from "../../../lib/db";
import { useGroups } from "../../../lib/queries";
import { requestSync } from "../../../lib/sync";

export const Route = createFileRoute("/_app/settings/")({ component: Settings });

type Passkey = { id: string; name: string; createdAt: number; lastUsedAt: number | null };

const cell = "flex min-h-11 w-full items-center px-4 text-left";
const fmt = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString() : "never");

function Settings() {
	const navigate = useNavigate();
	const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
	const [error, setError] = useState("");
	const [expired, setExpired] = useState(false);
	const groups = useGroups();

	const run = useCallback(async (fn: () => Promise<unknown>) => {
		setError("");
		try {
			await fn();
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) setExpired(true);
			else setError(passkeyError(e));
		}
	}, []);

	const load = useCallback(
		() => run(async () => setPasskeys(await api<Passkey[]>("/passkeys"))),
		[run],
	);
	useEffect(() => {
		load();
	}, [load]);

	const rename = (p: Passkey) => {
		const name = prompt("Passkey name", p.name);
		if (name?.trim())
			run(async () => {
				await api(`/passkeys/${p.id}`, { method: "PATCH", body: { name } });
				await load();
			});
	};
	const remove = (p: Passkey) => {
		if (confirm(`Remove passkey "${p.name}"? You won't be able to sign in with it.`))
			run(async () => {
				await api(`/passkeys/${p.id}`, { method: "DELETE" });
				await load();
			});
	};
	const add = () =>
		run(async () => {
			await registerPasskey(deviceName());
			await load();
		});
	const exportJson = async () =>
		download(
			`track-${todayStr()}.json`,
			JSON.stringify(await buildBackup(), null, 2),
			"application/json",
		);
	const exportCsv = async () =>
		download(`track-${todayStr()}.csv`, toCsv(await buildBackup()), "text/csv");
	const importJson = (file: File | undefined) =>
		file &&
		run(async () => {
			const data = parseBackup(JSON.parse(await file.text()));
			const n = data.groups.length + data.presets.length + data.entries.length;
			if (
				!confirm(
					`Restore ${n} items from this backup? Items in the backup replace their current versions (including deleted ones); everything else stays.`,
				)
			)
				return;
			await importBackup(data);
			alert(`Restored ${n} items.`);
		});

	const leave = (everywhere: boolean) =>
		run(async () => {
			const pending = await db.outbox.count();
			const warning = pending ? `${pending} change(s) haven't synced yet and will be lost. ` : "";
			const question = everywhere
				? "Sign out on all devices? This device's local data will be cleared."
				: "Sign out? Local data on this device will be cleared.";
			if (!confirm(warning + question)) return;
			await signOut(everywhere);
			navigate({ to: "/login" });
		});

	return (
		<>
			<h1 className="font-serif text-[34px] font-bold">Settings</h1>

			{expired && (
				<div className="mt-4 rounded-2xl bg-cell p-4">
					Session expired.{" "}
					<Link
						to="/login"
						onClick={markSignedOut}
						className="text-accent transition-opacity hover:opacity-60"
					>
						Sign in again
					</Link>
				</div>
			)}
			{error && <p className="mt-4 text-sm text-danger">{error}</p>}

			<Section title="Groups">
				{groups?.map((g, i) => (
					<li key={g.id} className={sortRowClass}>
						<Link
							to="/settings/groups/$groupId"
							params={{ groupId: g.id }}
							className={`${sortLinkClass} ${g.archived ? "opacity-50" : ""}`}
						>
							<span className="truncate">
								{g.emoji} {g.name}
							</span>
							{g.archived ? <span className="text-xs text-label-2">Archived</span> : null}
						</Link>
						<MoveButtons
							first={i === 0}
							last={i === groups.length - 1}
							onMove={(dir) => move("groups", groups, i, dir)}
						/>
					</li>
				))}
				<CellButton
					className="text-accent"
					onClick={async () => {
						const g = await createGroup();
						navigate({ to: "/settings/groups/$groupId", params: { groupId: g.id } });
					}}
				>
					New group
				</CellButton>
			</Section>

			<h2 className="mt-6 mb-1 px-4 text-xs text-label-2 uppercase">Sync</h2>
			<div className="flex min-h-11 items-center justify-between rounded-2xl bg-cell px-4">
				<SyncStatus showLabel />
				<button
					type="button"
					onClick={() => requestSync()}
					className="min-h-11 text-accent transition-opacity hover:opacity-60"
				>
					Sync now
				</button>
			</div>

			<h2 className="mt-6 mb-1 px-4 text-xs text-label-2 uppercase">Passkeys</h2>
			<ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-cell">
				{passkeys === null && !expired && <li className={`${cell} text-label-2`}>Loading…</li>}
				{passkeys?.map((p) => (
					<li key={p.id} className={`gap-2 pr-2 ${sortRowClass}`}>
						<button
							type="button"
							onClick={() => rename(p)}
							className={`${cell} flex-1 flex-col !items-start py-2 hover:bg-transparent`}
						>
							<span>{p.name}</span>
							<span className="text-xs text-label-2">
								Added {fmt(p.createdAt)} · Last used {fmt(p.lastUsedAt)}
							</span>
						</button>
						{passkeys.length > 1 && (
							<button
								type="button"
								onClick={() => remove(p)}
								className="min-h-11 px-2 text-danger transition-opacity hover:opacity-60"
							>
								Remove
							</button>
						)}
					</li>
				))}
				<li>
					<button type="button" onClick={add} className={`${cell} text-accent`}>
						Add passkey on this device
					</button>
				</li>
			</ul>
			<p className="mt-1 px-4 text-xs text-label-2">
				Lost every passkey? Set a new SETUP_TOKEN with wrangler and open /setup?token=….
			</p>

			<Section title="Data" footer="Export is a local backup file; import restores one.">
				<CellButton onClick={exportJson} className="text-accent">
					Export JSON (full backup)
				</CellButton>
				<CellButton onClick={exportCsv} className="text-accent">
					Export CSV (entries)
				</CellButton>
				<li>
					<label className={`${cellClass} cursor-pointer text-accent`}>
						Import JSON backup…
						<input
							type="file"
							accept="application/json,.json"
							className="hidden"
							onChange={(e) => {
								importJson(e.target.files?.[0]);
								e.target.value = "";
							}}
						/>
					</label>
				</li>
			</Section>

			<ul className="mt-6 divide-y divide-separator overflow-hidden rounded-2xl bg-cell">
				<li>
					<button type="button" onClick={() => leave(false)} className={`${cell} text-danger`}>
						Sign out
					</button>
				</li>
				<li>
					<button type="button" onClick={() => leave(true)} className={`${cell} text-danger`}>
						Sign out all devices
					</button>
				</li>
			</ul>
		</>
	);
}
