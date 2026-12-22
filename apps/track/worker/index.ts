import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { type AppEnv, auth, passkeys } from "./auth";
import { sync } from "./sync";

const app = new Hono<AppEnv>()
	.basePath("/api")
	.use(
		secureHeaders({
			contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
		}),
	)
	.use(csrf())
	.route("/auth", auth)
	.route("/passkeys", passkeys)
	.route("/sync", sync)
	.notFound((c) => c.json({ error: "not found" }, 404));

export default app;
