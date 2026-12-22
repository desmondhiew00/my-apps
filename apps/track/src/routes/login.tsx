import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { passkeyError, signIn } from "../lib/auth";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
	const navigate = useNavigate();
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	async function onSignIn() {
		setBusy(true);
		setError("");
		try {
			await signIn();
			navigate({ to: "/today" });
		} catch (e) {
			setError(passkeyError(e));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
			<h1 className="font-serif text-[34px] font-bold">Logpile</h1>
			<button
				type="button"
				disabled={busy}
				onClick={onSignIn}
				className="min-h-12 w-full max-w-xs rounded-xl bg-accent font-semibold text-white disabled:opacity-50"
			>
				Sign in with passkey
			</button>
			{error && <p className="max-w-xs text-sm text-danger">{error}</p>}
		</div>
	);
}
