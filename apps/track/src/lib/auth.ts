import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { api } from "./api";
import { wipeLocal } from "./db";

// Local flag so the app opens offline; the server session is checked when syncing.
const KEY = "track.signedIn";
export const isSignedIn = () => localStorage.getItem(KEY) === "1";
const markSignedIn = () => localStorage.setItem(KEY, "1");
export const markSignedOut = () => localStorage.removeItem(KEY);

export function deviceName() {
	const ua = navigator.userAgent;
	if (/iPhone/.test(ua)) return "iPhone";
	if (/iPad/.test(ua)) return "iPad";
	if (/Android/.test(ua)) return "Android";
	if (/Macintosh/.test(ua)) return "Mac";
	if (/Windows/.test(ua)) return "Windows";
	return "Passkey";
}

/** setupToken is needed for the first passkey (or recovery); otherwise a live session is used. */
export async function registerPasskey(name: string, setupToken?: string) {
	const optionsJSON = await api<Parameters<typeof startRegistration>[0]["optionsJSON"]>(
		"/auth/register/options",
		{ body: { setupToken } },
	);
	const response = await startRegistration({ optionsJSON });
	await api("/auth/register/verify", { body: { setupToken, name, response } });
	markSignedIn();
}

export async function signIn() {
	const optionsJSON = await api<Parameters<typeof startAuthentication>[0]["optionsJSON"]>(
		"/auth/login/options",
		{ body: {} },
	);
	const response = await startAuthentication({ optionsJSON });
	await api("/auth/login/verify", { body: response });
	markSignedIn();
}

/** Explicit sign-out also wipes local data (an expired session does not). */
export async function signOut(everywhere = false) {
	await api(everywhere ? "/auth/logout-all" : "/auth/logout", { body: {} });
	markSignedOut();
	await wipeLocal();
}

/** Turns WebAuthn's terse errors into something actionable. */
export function passkeyError(e: unknown) {
	const err = e as Error;
	if (err.name === "NotAllowedError")
		return "Cancelled, or no passkey available on this device. Try “iPhone, iPad or Android device” to scan a QR code with your phone.";
	if (err.name === "InvalidStateError") return "This device already has a passkey for Logpile.";
	return err.message;
}
