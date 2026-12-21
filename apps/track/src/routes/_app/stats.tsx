import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/stats")({
	component: () => (
		<>
			<h1 className="text-3xl font-bold">Stats</h1>
			<p className="mt-2 text-label-2">Coming soon.</p>
		</>
	),
});
