import { createRootRoute, Outlet } from "@tanstack/react-router";
import { ReloadPrompt } from "../components/ReloadPrompt";

export const Route = createRootRoute({
	component: () => (
		<>
			<Outlet />
			<ReloadPrompt />
		</>
	),
});
