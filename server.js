const express = require("express");
const Database = require("better-sqlite3");
const app = express();
const PORT = process.env.PORT || 3000;

const db = new Database("secretsanta.db");
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS assignments (
    username TEXT PRIMARY KEY,
    assigned_person TEXT NOT NULL
  )
`);

app.use(express.json());
app.use(express.static("."));

app.get("/has-picked", (req, res) => {
  try {
    const rows = db.prepare("SELECT username FROM assignments").all();
    res.json(rows.map((row) => row.username));
  } catch (error) {
    res.json([]);
  }
});

app.get("/assignments", (req, res) => {
  try {
    const rows = db.prepare("SELECT username, assigned_person FROM assignments").all();
    const assignments = {};
    for (const row of rows) {
      assignments[row.username] = row.assigned_person;
    }
    res.json(assignments);
  } catch (error) {
    res.json({});
  }
});

app.post("/add-assignment", (req, res) => {
  try {
    const { username, assignedPerson } = req.body;
    db.prepare(
      "INSERT OR REPLACE INTO assignments (username, assigned_person) VALUES (?, ?)"
    ).run(username, assignedPerson);
    res.json({ success: true });
  } catch (error) {
    res.json({ success: false });
  }
});

app.post("/reset", (req, res) => {
  try {
    db.prepare("DELETE FROM assignments").run();
    res.json({ success: true });
  } catch (error) {
    res.json({ success: false });
  }
});

app.listen(PORT, () => {
  console.log(`Secret Santa server running on http://localhost:${PORT}`);
});
