-- Single user: no users table. Every passkey and session belongs to "me".
CREATE TABLE passkeys (
	id TEXT PRIMARY KEY, -- credential id, base64url
	public_key BLOB NOT NULL,
	counter INTEGER NOT NULL,
	transports TEXT, -- JSON array
	name TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	last_used_at INTEGER
);

CREATE TABLE sessions (
	id TEXT PRIMARY KEY,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

-- WebAuthn challenges, referenced by a short-lived cookie.
CREATE TABLE challenges (
	id TEXT PRIMARY KEY,
	challenge TEXT NOT NULL,
	expires_at INTEGER NOT NULL
);
