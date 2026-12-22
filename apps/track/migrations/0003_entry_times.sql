-- Optional clock range for entries ("HH:MM" or "").
ALTER TABLE entries ADD COLUMN timeFrom TEXT NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN timeTo TEXT NOT NULL DEFAULT '';
