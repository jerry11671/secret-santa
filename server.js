const express = require("express");
const fs = require("fs");
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("."));

app.get("/has-picked", (req, res) => {
  try {
    const data = fs.readFileSync("hasPicked.json", "utf8");
    res.json(JSON.parse(data));
  } catch (error) {
    res.json([]);
  }
});

app.get("/assignments", (req, res) => {
  try {
    if (!fs.existsSync("assignments.json")) {
      fs.writeFileSync("assignments.json", "{}");
    }
    const data = fs.readFileSync("assignments.json", "utf8");
    res.json(JSON.parse(data));
  } catch (error) {
    res.json({});
  }
});

app.post("/add-assignment", (req, res) => {
  try {
    const { username, assignedPerson } = req.body;

    // Update assignments
    if (!fs.existsSync("assignments.json")) {
      fs.writeFileSync("assignments.json", "{}");
    }
    const assignmentsData = fs.readFileSync("assignments.json", "utf8");
    const assignments = JSON.parse(assignmentsData);
    assignments[username] = assignedPerson;
    fs.writeFileSync("assignments.json", JSON.stringify(assignments));

    // Update hasPicked
    if (!fs.existsSync("hasPicked.json")) {
      fs.writeFileSync("hasPicked.json", "[]");
    }
    const hasPickedData = fs.readFileSync("hasPicked.json", "utf8");
    const hasPicked = JSON.parse(hasPickedData);
    if (!hasPicked.includes(username)) {
      hasPicked.push(username);
      fs.writeFileSync("hasPicked.json", JSON.stringify(hasPicked));
    }

    res.json({ success: true });
  } catch (error) {
    res.json({ success: false });
  }
});

app.post("/reset", (req, res) => {
  try {
    if (fs.existsSync("assignments.json")) {
      fs.unlinkSync("assignments.json");
    }
    if (fs.existsSync("hasPicked.json")) {
      fs.unlinkSync("hasPicked.json");
    }
    res.json({ success: true });
  } catch (error) {
    res.json({ success: false });
  }
});

app.listen(PORT, () => {
  console.log(`Secret Santa server running on http://localhost:${PORT}`);
});
