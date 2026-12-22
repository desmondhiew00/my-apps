import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { deviceName, passkeyError, registerPasskey } from "../lib/auth";

// Enroll a passkey with the SETUP_TOKEN secret: first-time setup, or recovery after losing all passkeys.
export const Route = createFileRoute("/setup")({
	validateSearch: (s: Record<string, unknown>) => ({
		token: typeof s.token === "string" ? s.token : "",
	}),
	component: Setup,
});

function Setup() {
	const { token } = Route.useSearch();
	const navigate = useNavigate();
	const [name, setName] = useState(deviceName);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	async function onCreate() {
		setBusy(true);
		setError("");
		try {
			await registerPasskey(name, token);
			navigate({ to: "/today", replace: true });
		} catch (e) {
			setError(passkeyError(e));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
			<h1 className="text-2xl font-bold">Set up passkey</h1>
			<label className="w-full max-w-xs text-sm text-label-2">
				Passkey name
				<input
					value={name}
					onChange={(e) => setName(e.target.value)}
					className="mt-1 block min-h-11 w-full rounded-2xl bg-cell px-3 text-base text-label"
				/>
			</label>
			<button
				type="button"
				disabled={busy || !token}
				onClick={onCreate}
				className="min-h-12 w-full max-w-xs rounded-xl bg-accent font-semibold text-white disabled:opacity-50"
			>
				Create passkey
			</button>
			{!token && <p className="text-sm text-danger">Missing setup token in URL.</p>}
			{error && <p className="max-w-xs text-sm text-danger">{error}</p>}
		</div>
	);
}
