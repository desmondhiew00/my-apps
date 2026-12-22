import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
	plugins: [
		// Must come before react()
		tanstackRouter({ target: "react", autoCodeSplitting: true }),
		react(),
		tailwindcss(),
		cloudflare(),
		VitePWA({
			registerType: "prompt",
			includeAssets: ["apple-touch-icon.png", "favicon.png", "favicon.svg"],
			manifest: {
				name: "Track",
				short_name: "Track",
				description: "Personal activity log",
				display: "standalone",
				start_url: "/",
				theme_color: "#007aff",
				background_color: "#000000",
				icons: [
					{ src: "pwa-192.png", sizes: "192x192", type: "image/png" },
					{ src: "pwa-512.png", sizes: "512x512", type: "image/png" },
					{ src: "pwa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
				],
			},
			workbox: { navigateFallbackDenylist: [/^\/api\//] },
		}),
	],
});
