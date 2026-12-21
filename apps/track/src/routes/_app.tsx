import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { isSignedIn } from "../lib/auth";
import { startSync, useSyncStatus } from "../lib/sync";

export const Route = createFileRoute("/_app")({
	beforeLoad: () => {
		if (!isSignedIn()) throw redirect({ to: "/login" });
	},
	component: AppLayout,
});

const tabs = [
	{ to: "/today", label: "Today", icon: "M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" },
	{
		to: "/calendar",
		label: "Calendar",
		icon: "M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
	},
	{ to: "/stats", label: "Stats", icon: "M5 20V11m7 9V4m7 16v-6" },
	{ to: "/settings", label: "Settings", icon: "M4 6h16M4 12h16M4 18h16" },
] as const;

function AppLayout() {
	useEffect(startSync, []);
	const { state } = useSyncStatus();
	return (
		<div className="md:flex">
			<nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-separator bg-cell/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:sticky md:top-0 md:h-dvh md:w-52 md:flex-col md:border-t-0 md:border-r md:p-3 md:pb-3">
				{tabs.map((t) => (
					<Link
						key={t.to}
						to={t.to}
						className="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] text-label-2 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-base"
						activeProps={{ className: "!text-accent md:bg-bg" }}
					>
						<svg
							viewBox="0 0 24 24"
							className="size-6"
							fill="none"
							stroke="currentColor"
							strokeWidth={1.8}
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden
						>
							<path d={t.icon} />
						</svg>
						{t.label}
					</Link>
				))}
			</nav>
			<main className="mx-auto w-full max-w-2xl px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+5rem)] md:pb-8">
				{state === "signed-out" && (
					<Link to="/login" className="mb-4 block rounded-xl bg-cell p-3 text-sm">
						Session expired — your data is safe on this device.{" "}
						<span className="text-accent">Sign in to sync</span>
					</Link>
				)}
				<Outlet />
			</main>
		</div>
	);
}
