async function init() {
  const inputSection = document.getElementById("inputSection");
  const resultCard = document.getElementById("resultCard");
  const personName = document.getElementById("personName");
  const personPhoto = document.getElementById("personPhoto");

  const match = window.location.pathname.match(/^\/reveal\/([a-zA-Z0-9]+)/);

  if (!match) {
    inputSection.innerHTML = `
      <div class="gift-icon">🎁</div>
      <h1>It's ⏱️ to<br /><span class="gift-text">gift!</span></h1>
      <p>This is a private Secret Santa link. Check your email for yours!</p>
    `;
    return;
  }

  const token = match[1];
  inputSection.innerHTML = `
    <div class="gift-icon">🎁</div>
    <h1>Loading your gift pick...</h1>
  `;

  try {
    const response = await fetch(`/api/reveal/${token}`);
    const data = await response.json();

    if (!response.ok || data.status === "invalid") {
      inputSection.innerHTML = `
        <div class="gift-icon">❓</div>
        <h1>Link not recognized</h1>
        <p>Please check the link from your email, or contact the organizer.</p>
      `;
      return;
    }

    if (data.status === "already_picked") {
      personName.textContent =
        "Do not forget to get a special gift for that special person";
      personPhoto.style.display = "none";
      document.body.style.backgroundImage = "url('/gif2.gif')";
      inputSection.style.display = "none";
      resultCard.style.display = "block";
      return;
    }

    personName.textContent = data.name;
    if (data.photo) {
      personPhoto.src = data.photo;
      personPhoto.style.display = "block";
    } else {
      personPhoto.style.display = "none";
    }

    document.body.style.backgroundImage = "url('/gif2.gif')";
    inputSection.style.display = "none";
    resultCard.style.display = "block";
  } catch (error) {
    console.error("Connection error:", error);
    inputSection.innerHTML = `
      <h1>Something went wrong</h1>
      <p>Please refresh or contact the organizer.</p>
    `;
  }
}

window.addEventListener("load", init);
