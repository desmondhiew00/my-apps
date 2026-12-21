import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/calendar")({
	component: () => (
		<>
			<h1 className="text-3xl font-bold">Calendar</h1>
			<p className="mt-2 text-label-2">Coming soon.</p>
		</>
	),
});
