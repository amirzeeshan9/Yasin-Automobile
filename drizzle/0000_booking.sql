CREATE TABLE IF NOT EXISTS bookings (
 id TEXT PRIMARY KEY NOT NULL,
 name TEXT NOT NULL,
 phone TEXT NOT NULL,
 vehicle TEXT NOT NULL,
 service TEXT NOT NULL,
 appointment_date TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'Requested',
 created_at TEXT NOT NULL
);
