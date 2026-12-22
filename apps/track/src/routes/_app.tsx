import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { SyncStatus } from "../components/SyncStatus";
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
	{
		to: "/settings",
		label: "Settings",
		icon: "M4 6h10m4 0h2M4 12h2m4 0h10M4 18h10m4 0h2M16 4v4M8 10v4m8 2v4",
	},
] as const;

function Icon({ d, className }: { d: string; className: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			className={className}
			fill="none"
			stroke="currentColor"
			strokeWidth={1.8}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden
		>
			<path d={d} />
		</svg>
	);
}

/** macOS Sequoia-style source list: vibrancy panel, accent icons, rounded selection. */
function Sidebar() {
	return (
		<aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-separator/60 bg-sidebar backdrop-blur-2xl backdrop-saturate-150 md:flex">
			<div className="px-5 pt-5 pb-3 text-[15px] font-semibold tracking-tight">Track</div>
			<nav className="flex-1 px-2.5" aria-label="Main">
				<h2 className="px-2.5 pb-1 text-[11px] font-semibold text-label-2">Library</h2>
				<ul className="space-y-0.5">
					{tabs.map((t) => (
						<li key={t.to}>
							<Link
								to={t.to}
								className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors duration-150 hover:bg-fill focus-visible:outline-2 focus-visible:outline-accent"
								activeProps={{ className: "!bg-fill-2 font-medium" }}
							>
								<Icon d={t.icon} className="size-[18px] text-accent" />
								{t.label}
							</Link>
						</li>
					))}
				</ul>
			</nav>
			<div className="border-t border-separator/60 px-5 py-3">
				<SyncStatus showLabel />
			</div>
		</aside>
	);
}

function AppLayout() {
	useEffect(startSync, []);
	const { state } = useSyncStatus();
	return (
		<div className="md:flex">
			<Sidebar />
			<nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-separator bg-cell/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
				{tabs.map((t) => (
					<Link
						key={t.to}
						to={t.to}
						className="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] text-label-2"
						activeProps={{ className: "!text-accent" }}
					>
						<Icon d={t.icon} className="size-6" />
						{t.label}
					</Link>
				))}
			</nav>
			<main className="mx-auto w-full max-w-2xl px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+5rem)] md:px-8 md:pt-8 md:pb-8">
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
