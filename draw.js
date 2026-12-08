const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const db = require("./db");

function loadPeople() {
  if (process.env.PEOPLE_JSON) {
    return JSON.parse(process.env.PEOPLE_JSON);
  }
  const peoplePath = path.join(__dirname, "people.json");
  if (fs.existsSync(peoplePath)) {
    return JSON.parse(fs.readFileSync(peoplePath, "utf8"));
  }
  return null;
}

function validatePeople(people) {
  const missing = people.filter(
    (p) => !p.name || !p.email || !p.email.includes("@"),
  );
  if (missing.length > 0) {
    throw new Error(
      "These entries are missing a valid email: " +
        missing.map((p) => p.name || "(no name)").join(", "),
    );
  }

  const lowerNames = people.map((p) => p.name.toLowerCase());
  const duplicates = [
    ...new Set(lowerNames.filter((n, i) => lowerNames.indexOf(n) !== i)),
  ];
  if (duplicates.length > 0) {
    throw new Error("Duplicate names found: " + duplicates.join(", "));
  }

  if (people.length < 2) {
    throw new Error("Need at least 2 people to run a draw.");
  }
}

// Derangement: shuffle indices until nobody maps to themselves.
function computeDerangement(count) {
  const indices = Array.from({ length: count }, (_, i) => i);
  for (let attempt = 0; attempt < 10000; attempt++) {
    const shuffled = [...indices];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const hasFixedPoint = shuffled.some((v, i) => v === indices[i]);
    if (!hasFixedPoint) return shuffled;
  }
  throw new Error("Could not compute a derangement after 10000 attempts");
}

function runDraw(people) {
  validatePeople(people);
  const assignment = computeDerangement(people.length);

  const rows = people.map((person, i) => {
    const recipient = people[assignment[i]];
    if (recipient.name.toLowerCase() === person.name.toLowerCase()) {
      throw new Error(`Derangement failed: ${person.name} was assigned to themself`);
    }
    return {
      token: crypto.randomBytes(16).toString("hex"),
      name: person.name,
      email: person.email,
      photo: person.photo || null,
      assigned_person: recipient.name,
      assigned_photo: recipient.photo || null,
    };
  });

  db.exec("DELETE FROM people");

  const insert = db.prepare(`
    INSERT INTO people (token, name, email, photo, assigned_person, assigned_photo, has_picked)
    VALUES (?, ?, ?, ?, ?, ?, 0)
  `);

  const insertAll = db.transaction((rows) => {
    for (const row of rows) {
      insert.run(
        row.token,
        row.name,
        row.email,
        row.photo,
        row.assigned_person,
        row.assigned_photo,
      );
    }
  });
  insertAll(rows);

  return rows;
}

// Seeds the draw automatically on server startup if the DB is empty and
// people data is available (PEOPLE_JSON env var or local people.json).
// This means a draw survives an ephemeral-storage restart without needing
// shell access to re-run it manually.
function ensureDraw() {
  const existingCount = db.prepare("SELECT COUNT(*) AS count FROM people").get().count;
  if (existingCount > 0) {
    return { seeded: false, count: existingCount };
  }

  const people = loadPeople();
  if (!people) {
    console.warn(
      "No people data found (set PEOPLE_JSON env var, or add people.json) — draw not seeded yet.",
    );
    return { seeded: false, count: 0 };
  }

  const rows = runDraw(people);
  console.log(`Draw auto-seeded on startup for ${rows.length} people.`);
  return { seeded: true, count: rows.length };
}

module.exports = { loadPeople, validatePeople, computeDerangement, runDraw, ensureDraw };
