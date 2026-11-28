CREATE TABLE IF NOT EXISTS signatures (
    id TEXT PRIMARY KEY,
    owner_key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    uid TEXT NOT NULL DEFAULT '',
    city TEXT,
    years INTEGER NOT NULL CHECK (years BETWEEN 0 AND 40),
    message TEXT NOT NULL DEFAULT '',
    drawing_key TEXT UNIQUE,
    drawing_width INTEGER,
    drawing_height INTEGER,
    strokes_json TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'hidden', 'deleted')),
    picked INTEGER NOT NULL DEFAULT 0 CHECK (picked IN (0, 1)),
    reject_reason TEXT NOT NULL DEFAULT '',
    revision INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (
        (drawing_key IS NULL AND drawing_width IS NULL AND drawing_height IS NULL)
        OR (drawing_key IS NOT NULL AND drawing_width > 0 AND drawing_height > 0)
    )
);

CREATE INDEX IF NOT EXISTS signature_wall ON signatures (status, created_at DESC);

CREATE TABLE IF NOT EXISTS moderation_log (
    id INTEGER PRIMARY KEY,
    signature_id TEXT NOT NULL REFERENCES signatures (id),
    action TEXT NOT NULL,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL,
    prior_status TEXT NOT NULL,
    prior_reason TEXT NOT NULL,
    revision_after INTEGER NOT NULL
);
