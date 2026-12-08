const Database = require("better-sqlite3");

const db = new Database("secretsanta.db");
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS people (
    token TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    photo TEXT,
    assigned_person TEXT NOT NULL,
    assigned_photo TEXT,
    has_picked INTEGER NOT NULL DEFAULT 0
  )
`);

module.exports = db;
