import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
	const migrations = await readD1Migrations(path.join(import.meta.dirname, "migrations"));
	return {
		test: {
			projects: [
				{
					// Worker integration tests: real workerd + local D1.
					plugins: [
						cloudflareTest({
							wrangler: { configPath: "./wrangler.jsonc" },
							miniflare: {
								bindings: {
									TEST_MIGRATIONS: migrations,
									RP_ID: "localhost",
									ORIGIN: "http://localhost",
									SETUP_TOKEN: "test-token",
								},
							},
						}),
					],
					test: {
						name: "worker",
						include: ["test/**/*.test.ts"],
						setupFiles: ["./test/apply-migrations.ts"],
					},
				},
				{
					// Client logic: Node + in-memory IndexedDB.
					test: {
						name: "unit",
						include: ["src/**/*.test.ts"],
						setupFiles: ["fake-indexeddb/auto"],
					},
				},
			],
		},
	};
});
