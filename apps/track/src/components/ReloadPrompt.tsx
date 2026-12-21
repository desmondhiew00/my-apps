import { useRegisterSW } from "virtual:pwa-register/react";

export function ReloadPrompt() {
	const {
		needRefresh: [needRefresh],
		updateServiceWorker,
	} = useRegisterSW();
	if (!needRefresh) return null;
	return (
		<div className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-50 flex items-center justify-between rounded-2xl bg-cell p-3 pl-4 shadow-lg md:bottom-4 md:left-auto md:w-80">
			<span>New version available</span>
			<button
				type="button"
				className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-white"
				onClick={() => updateServiceWorker(true)}
			>
				Reload
			</button>
		</div>
	);
}
