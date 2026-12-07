const people = [
  { name: "Awwal", photo: "https://i.postimg.cc/KzMZjnW7/awwal.png" },
  {
    name: "Basirat Kareem",
    photo: "https://i.postimg.cc/HxCwvtbn/basirat.png",
  },
  {
    name: "Bolarinwa",
    photo: "",
  },
  { name: "Chinwe", photo: "" },
  { name: "Dezmond", photo: "" },
  { name: "Ifeanyi", photo: "https://i.postimg.cc/50T6k4hK/ifeanyi.png" },
  {
    name: "Jerry",
    photo:
      "https://i.postimg.cc/nzZbQq6t/Whats-App-Image-2026-12-07-at-15-25-22.jpg",
  },
  { name: "Kolawole", photo: "https://i.postimg.cc/bNsjw02h/kola.png" },
  { name: "Omodolapo", photo: "https://i.postimg.cc/Znzy5YwT/dolapo.png" },
  { name: "Onyeka", photo: "https://i.postimg.cc/cLSTb0Wz/onyeka.png" },
  { name: "Onyinye Ubazue", photo: "" },
];

let assignments = {};

window.addEventListener("load", () => {
  document.getElementById("usernameInput").focus();
});

document.getElementById("usernameInput").addEventListener("input", (e) => {
  const button = document.getElementById("revealBtn");
  const username = e.target.value.trim();
  const isValidName = people.some(
    (person) => person.name.toLowerCase() === username.toLowerCase(),
  );
  button.disabled = !username || !isValidName;
});

async function revealSecretSanta() {
  const username = document.getElementById("usernameInput").value.trim();
  const usernameLower = username.toLowerCase();

  if (!username) return;

  try {
    // Load existing assignments
    const assignmentsResponse = await fetch("/assignments");
    assignments = await assignmentsResponse.json();

    // Check if user has already picked
    const hasPickedResponse = await fetch("/has-picked");
    const hasPicked = await hasPickedResponse.json();

    if (hasPicked.includes(usernameLower)) {
      document.getElementById("personName").textContent =
        "Do not forget to get a special gift for that special person";
      document.getElementById("personPhoto").style.display = "none";
      document.body.style.backgroundImage = "url('gif2.gif')";
      document.getElementById("inputSection").style.display = "none";
      document.getElementById("resultCard").style.display = "block";
      return;
    }

    if (!assignments[usernameLower]) {
      const availablePeople = people.filter(
        (person) =>
          !Object.values(assignments).includes(person.name) &&
          person.name.toLowerCase() !== usernameLower,
      );

      if (availablePeople.length === 0) {
        await fetch("/reset", { method: "POST" });
        document.body.style.backgroundImage = "url('gif2.gif')";
        document.getElementById("inputSection").innerHTML = `
          <div class="gift-icon">🎁</div>
          <h1>It's ⏱️ to<br /><span class="gift-text">gift!</span></h1>
        `;
        return;
      }

      const assignedPersonObj =
        availablePeople[Math.floor(Math.random() * availablePeople.length)];

      // Save assignment to server
      await fetch("/add-assignment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: usernameLower,
          assignedPerson: assignedPersonObj.name,
        }),
      });

      assignments[usernameLower] = assignedPersonObj.name;
    }

    const assignedPersonName = assignments[usernameLower];
    const assignedPersonObj = people.find((p) => p.name === assignedPersonName);

    document.getElementById("personName").textContent = assignedPersonName;
    const photoElement = document.getElementById("personPhoto");
    if (assignedPersonObj && assignedPersonObj.photo) {
      photoElement.src = assignedPersonObj.photo;
      photoElement.style.display = "block";
    } else {
      photoElement.style.display = "none";
    }

    document.body.style.backgroundImage = "url('gif2.gif')";
    document.getElementById("inputSection").style.display = "none";
    document.getElementById("resultCard").style.display = "block";
  } catch (error) {
    console.error("Connection error:", error);
    alert(
      `Error: ${error.message}. Make sure you're accessing http://localhost:3000`,
    );
  }
}
