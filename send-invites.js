require("dotenv").config();
const { Resend } = require("resend");
const db = require("./db");
const { loadPeople, validatePeople, runDraw } = require("./draw");

const FORCE = process.argv.includes("--force");
const NO_EMAIL = process.argv.includes("--no-email");

const people = loadPeople();
if (!people) {
  console.error(
    "No people data found. Add people.json (copy from people.example.json) or set PEOPLE_JSON.",
  );
  process.exit(1);
}

try {
  validatePeople(people);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

if (!NO_EMAIL) {
  for (const key of ["RESEND_API_KEY", "FROM_EMAIL"]) {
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

const rows = runDraw(people);

async function sendEmails() {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const testOverride = process.env.TEST_EMAIL_OVERRIDE || null;
  if (testOverride) {
    console.log(`TEST_EMAIL_OVERRIDE is set: all ${rows.length} emails will be sent to ${testOverride} instead of their real recipients.`);
  }
  const results = [];

  for (const row of rows) {
    const to = testOverride || row.email;
    const photoHtml = row.assigned_photo
      ? `<p><img src="${row.assigned_photo}" alt="${row.assigned_person}" style="max-width:300px;border-radius:15px;" /></p>`
      : "";
    try {
      await resend.emails.send({
        from: process.env.FROM_EMAIL,
        to,
        subject: testOverride
          ? `🎁 [TEST for ${row.name}] Your Secret Santa assignment`
          : "🎁 Your Secret Santa assignment",
        html: `
          <p>Hi ${row.name},</p>
          <p>You're gifting: <strong>${row.assigned_person}</strong> 🎁</p>
          ${photoHtml}
          <p>This is just for you — please don't share it.</p>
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
