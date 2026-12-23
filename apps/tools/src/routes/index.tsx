import { createFileRoute, Link } from "@tanstack/react-router";
import { useTitle } from "../lib/title";

// Add a tool: new route file + one entry here.
const TOOLS = [
	{
		to: "/fretboard",
		icon: "🎸",
		name: "Fretboard",
		desc: "Memorise guitar notes: cheat sheet, fill-in and random quizzes.",
	},
] as const;

export const Route = createFileRoute("/")({ component: Hub });

function Hub() {
	useTitle();
	return (
		<main className="mx-auto max-w-3xl p-5">
			<h1 className="mb-5 text-2xl font-semibold">Tools</h1>
			<ul className="grid gap-3 sm:grid-cols-2">
				{TOOLS.map((t) => (
					<li key={t.to}>
						<Link
							to={t.to}
							className="flex gap-3 rounded-xl border border-line bg-panel p-4 hover:border-accent"
						>
							<span className="text-3xl">{t.icon}</span>
							<span>
								<span className="block font-semibold">{t.name}</span>
								<span className="text-sm text-muted">{t.desc}</span>
							</span>
						</Link>
					</li>
				))}
			</ul>
		</main>
	);
}
