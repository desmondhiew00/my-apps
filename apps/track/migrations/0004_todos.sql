-- Day todo items per group; see Todo in shared/schema.ts.
CREATE TABLE todos (
	id TEXT PRIMARY KEY,
	groupId TEXT NOT NULL,
	date TEXT NOT NULL,
	text TEXT NOT NULL,
	done INTEGER NOT NULL,
	presetId TEXT NOT NULL,
	entryId TEXT NOT NULL,
	deleted INTEGER NOT NULL,
	createdAt INTEGER NOT NULL,
	updatedAt INTEGER NOT NULL,
	seq INTEGER NOT NULL
);
CREATE INDEX todos_seq ON todos (seq);
