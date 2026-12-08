require("dotenv").config();
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Resend } = require("resend");
const db = require("./db");

const FORCE = process.argv.includes("--force");
const NO_EMAIL = process.argv.includes("--no-email");

const peoplePath = path.join(__dirname, "people.json");
if (!fs.existsSync(peoplePath)) {
  console.error(
    "Missing people.json. Copy people.example.json to people.json and fill in real emails first.",
  );
  process.exit(1);
}

const people = JSON.parse(fs.readFileSync(peoplePath, "utf8"));

const missing = people.filter(
  (p) => !p.name || !p.email || !p.email.includes("@"),
);
if (missing.length > 0) {
  console.error("These entries are missing a valid email in people.json:");
  missing.forEach((p) => console.error(`  - ${p.name || "(no name)"}`));
  process.exit(1);
}

const lowerNames = people.map((p) => p.name.toLowerCase());
const duplicates = [
  ...new Set(lowerNames.filter((n, i) => lowerNames.indexOf(n) !== i)),
];
if (duplicates.length > 0) {
  console.error("Duplicate names found in people.json:", duplicates);
  process.exit(1);
}

if (people.length < 2) {
  console.error("Need at least 2 people to run a draw.");
  process.exit(1);
}

if (!NO_EMAIL) {
  for (const key of ["RESEND_API_KEY", "FROM_EMAIL", "BASE_URL"]) {
    if (!process.env[key]) {
      console.error(`Missing ${key} in .env`);
      process.exit(1);
    }
  }
}

const existingCount = db.prepare("SELECT COUNT(*) AS count FROM people").get().count;
if (existingCount > 0 && !FORCE) {
  console.error(
    `There are already ${existingCount} people in the database (a draw may already be in progress).\n` +
      "Re-run with --force to wipe it and start a brand new draw. " +
      "This invalidates old links and could double-send if anyone already picked.",
  );
  process.exit(1);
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

async function sendEmails() {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const baseUrl = process.env.BASE_URL.replace(/\/$/, "");
  const testOverride = process.env.TEST_EMAIL_OVERRIDE || null;
  if (testOverride) {
    console.log(`TEST_EMAIL_OVERRIDE is set: all ${rows.length} emails will be sent to ${testOverride} instead of their real recipients.`);
  }
  const results = [];

  for (const row of rows) {
    const link = `${baseUrl}/reveal/${row.token}`;
    const to = testOverride || row.email;
    try {
      await resend.emails.send({
        from: process.env.FROM_EMAIL,
        to,
        subject: testOverride
          ? `🎁 [TEST for ${row.name}] Your Secret Santa link`
          : "🎁 Your Secret Santa link",
        html: `
          <p>Hi ${row.name},</p>
          <p>It's time to find out who you're gifting! Click your private link below:</p>
          <p><a href="${link}">${link}</a></p>
          <p>This link is just for you — please don't share it.</p>
        `,
      });
      results.push({ name: row.name, email: to, ok: true });
    } catch (error) {
      results.push({
        name: row.name,
        email: to,
        ok: false,
        error: error.message,
      });
    }
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`Sent ${results.length - failed.length}/${results.length} emails.`);
  if (failed.length > 0) {
    console.log("Failed:");
    failed.forEach((f) => console.log(`  - ${f.name} <${f.email}>: ${f.error}`));
  }
}

if (NO_EMAIL) {
  console.log(`Draw computed and saved for ${rows.length} people. No emails sent.`);
  console.log("People can now request their link from the site's homepage with their email.");
} else {
  sendEmails();
}
