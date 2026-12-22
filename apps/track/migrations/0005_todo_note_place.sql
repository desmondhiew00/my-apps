-- Optional note and place for todos ("" = not set).
ALTER TABLE todos ADD COLUMN note TEXT NOT NULL DEFAULT '';
ALTER TABLE todos ADD COLUMN place TEXT NOT NULL DEFAULT '';
