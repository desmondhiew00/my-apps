import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/today")({
	component: () => (
		<>
			<h1 className="text-3xl font-bold">Today</h1>
			<p className="mt-2 text-label-2">Coming soon.</p>
		</>
	),
});
