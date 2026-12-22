-- Optional number per entry in the activity's unit ("" unit = none, 0 value = not set).
ALTER TABLE presets ADD COLUMN unit TEXT NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN value REAL NOT NULL DEFAULT 0;
