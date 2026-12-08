const express = require("express");
const path = require("path");
const db = require("./db");
const app = express();
const PORT = process.env.PORT || 3000;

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

app.listen(PORT, () => {
  console.log(`Secret Santa server running on http://localhost:${PORT}`);
});
