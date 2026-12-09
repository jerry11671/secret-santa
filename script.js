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
      <div class="input-group">
        <input type="email" id="emailInput" placeholder="Enter your email" />
      </div>
      <div class="button-group">
        <button id="sendLinkBtn">Send me my giftee</button>
      </div>
    `;

    const emailInput = document.getElementById("emailInput");
    const sendLinkBtn = document.getElementById("sendLinkBtn");

    const showModal = (message) => {
      const overlay = document.createElement("div");
      overlay.className = "modal-overlay";
      overlay.innerHTML = `
        <div class="modal-card">
          <div class="gift-icon">📬</div>
          <p>${message}</p>
          <button id="modalCloseBtn">OK</button>
        </div>
      `;
      document.body.appendChild(overlay);

      const close = () => overlay.remove();
      overlay.querySelector("#modalCloseBtn").addEventListener("click", close);
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) close();
      });
    };

    const submitEmail = async () => {
      const email = emailInput.value.trim();
      if (!email || !email.includes("@")) {
        showModal("Please enter a valid email.");
        return;
      }

      sendLinkBtn.disabled = true;

      try {
        const response = await fetch("/api/request-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        await response.json().catch(() => ({}));
        showModal(
          "If that email is on the list, your giftee is on its way — check your inbox.",
        );
      } catch (error) {
        showModal("Something went wrong. Please try again.");
      } finally {
        sendLinkBtn.disabled = false;
      }
    };

    sendLinkBtn.addEventListener("click", submitEmail);
    emailInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitEmail();
    });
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
