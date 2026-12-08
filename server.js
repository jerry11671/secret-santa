require("dotenv").config();
const express = require("express");
const path = require("path");
const { Resend } = require("resend");
const db = require("./db");
const { ensureDraw } = require("./draw");
const app = express();
const PORT = process.env.PORT || 3000;

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

try {
  ensureDraw();
} catch (error) {
  console.error("Failed to auto-seed draw on startup:", error.message);
}

app.use(express.json());
app.use(express.static("."));

app.get("/reveal/:token", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/api/reveal/:token", (req, res) => {
  try {
    const { token } = req.params;
    const person = db.prepare("SELECT * FROM people WHERE token = ?").get(token);

    if (!person) {
      return res.status(404).json({ status: "invalid" });
    }

    if (person.has_picked) {
      return res.json({ status: "already_picked" });
    }

    db.prepare("UPDATE people SET has_picked = 1 WHERE token = ?").run(token);

    res.json({
      status: "ok",
      name: person.assigned_person,
      photo: person.assigned_photo,
    });
  } catch (error) {
    res.status(500).json({ status: "error" });
  }
});

app.post("/api/request-link", async (req, res) => {
  const generic = { status: "sent" };

  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    if (!email || !email.includes("@")) {
      return res.status(400).json({ status: "error" });
    }

    if (!resend || !process.env.FROM_EMAIL) {
      console.error("Email is not configured (RESEND_API_KEY/FROM_EMAIL missing).");
      return res.status(500).json({ status: "error" });
    }

    const person = db
      .prepare("SELECT * FROM people WHERE lower(email) = lower(?)")
      .get(email);

    // Always return the same generic response whether or not the email
    // matched, so this endpoint can't be used to find out who is on the list.
    if (!person) {
      return res.json(generic);
    }

    const to = process.env.TEST_EMAIL_OVERRIDE || person.email;
    const photoHtml = person.assigned_photo
      ? `<p><img src="${person.assigned_photo}" alt="${person.assigned_person}" style="max-width:300px;border-radius:15px;" /></p>`
      : "";

    await resend.emails.send({
      from: process.env.FROM_EMAIL,
      to,
      subject: "🎁 Your Secret Santa assignment",
      html: `
        <p>Hi ${person.name},</p>
        <p>You're gifting: <strong>${person.assigned_person}</strong> 🎁</p>
        ${photoHtml}
        <p>This is just for you — please don't share it.</p>
      `,
    });

    res.json(generic);
  } catch (error) {
    console.error("Failed to send reveal link:", error.message);
    res.status(500).json({ status: "error" });
  }
});

app.listen(PORT, () => {
  console.log(`Secret Santa server running on http://localhost:${PORT}`);
});
