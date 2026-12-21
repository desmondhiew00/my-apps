-- Synced tables mirror shared/schema.ts. `seq` is a server-side change counter used as the
-- pull cursor: every push bumps it inside one transaction, so commit order == seq order.
CREATE TABLE seq (v INTEGER NOT NULL);
INSERT INTO seq (v) VALUES (0);

CREATE TABLE groups (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	emoji TEXT NOT NULL,
	sort INTEGER NOT NULL,
	archived INTEGER NOT NULL,
	deleted INTEGER NOT NULL,
	createdAt INTEGER NOT NULL,
	updatedAt INTEGER NOT NULL,
	seq INTEGER NOT NULL
);
CREATE INDEX groups_seq ON groups (seq);

CREATE TABLE presets (
	id TEXT PRIMARY KEY,
	groupId TEXT NOT NULL,
	name TEXT NOT NULL,
	color TEXT NOT NULL,
	icon TEXT NOT NULL,
	defaultMin INTEGER NOT NULL,
	days TEXT NOT NULL, -- JSON array
	note TEXT NOT NULL,
	sort INTEGER NOT NULL,
	archived INTEGER NOT NULL,
	deleted INTEGER NOT NULL,
	createdAt INTEGER NOT NULL,
	updatedAt INTEGER NOT NULL,
	seq INTEGER NOT NULL
);
CREATE INDEX presets_seq ON presets (seq);

CREATE TABLE entries (
	id TEXT PRIMARY KEY,
	presetId TEXT NOT NULL,
	name TEXT NOT NULL,
	color TEXT NOT NULL,
	date TEXT NOT NULL,
	minutes INTEGER NOT NULL,
	note TEXT NOT NULL,
	deleted INTEGER NOT NULL,
	createdAt INTEGER NOT NULL,
	updatedAt INTEGER NOT NULL,
	seq INTEGER NOT NULL
);
CREATE INDEX entries_seq ON entries (seq);
