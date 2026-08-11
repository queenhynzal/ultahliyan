const page = document.body;
const nextPage = page.dataset.next;
const previousPage = page.dataset.prev;
const music = document.getElementById("backgroundMusic");
const musicToggle = document.querySelector(".music-toggle");
const cursor = document.querySelector(".cursor-dot");
const isInsidePlayer = window.self !== window.top;
const currentFile = window.location.pathname.split("/").pop() || "1_index.html";
const loadingMessages = {
  cake: "🎂 Make a wish...",
  opening: "🎉 opening your surprise...",
  letter: "💌 one little letter...",
  unfinished: "🌿 there's something i want to show you...",
  gallery: "📸 saving space for future memories...",
  ready: "🌱 one last question...",
  ending: "⛰️ preparing our adventure..."
};
const loadingScreen = document.querySelector(".loading-screen");
if (loadingScreen && loadingMessages[page.dataset.page]) {
  loadingScreen.textContent = loadingMessages[page.dataset.page];
}

// Open every page through the persistent player so music is not restarted on navigation.
if (!isInsidePlayer && currentFile !== "player.html") {
  const startUrl = currentFile === "1_index.html"
    ? "player.html"
    : `player.html?page=${encodeURIComponent(currentFile)}`;
  window.location.replace(startUrl);
}

// MUSIC: Put your real music file at assets/music/birthday-music.mp3 or edit the audio src in each HTML file.
const musicWasStarted = localStorage.getItem("birthdayMusicStarted") === "true";

window.addEventListener("load", () => {
  setTimeout(() => page.classList.add("loaded"), 450);
  revealVisibleElements();
  createParticles();
  createLeaves();
  loadGalleryPhotos();
  updateCountdown();
  setInterval(updateCountdown, 1000);

  if (musicWasStarted) {
    tryPlayMusic();
  }
});

function revealVisibleElements() {
  document.querySelectorAll(".reveal").forEach((element, index) => {
    setTimeout(() => element.classList.add("visible"), 240 + index * 160);
  });
}

function tryPlayMusic() {
  if (isInsidePlayer) {
    window.parent.postMessage({ type: "birthday:play-music" }, "*");
    localStorage.setItem("birthdayMusicStarted", "true");
    setMusicToggleState(true);
    return;
  }
  if (!music) return;
  music.volume = 0.34;
  music.play()
    .then(() => {
      localStorage.setItem("birthdayMusicStarted", "true");
      setMusicToggleState(true);
    })
    .catch(() => {
      setMusicToggleState(false);
    });
}

function pauseMusic() {
  if (isInsidePlayer) {
    window.parent.postMessage({ type: "birthday:pause-music" }, "*");
    localStorage.setItem("birthdayMusicStarted", "false");
    setMusicToggleState(false);
    return;
  }
  if (!music) return;
  music.pause();
  localStorage.setItem("birthdayMusicStarted", "false");
  setMusicToggleState(false);
}

function setMusicToggleState(isPlaying) {
  musicToggle?.classList.toggle("is-playing", isPlaying);
  if (musicToggle) musicToggle.textContent = isPlaying ? "Music on" : "Music";
}

musicToggle?.addEventListener("click", () => {
  if (music?.paused) {
    tryPlayMusic();
  } else {
    pauseMusic();
  }
});

document.querySelectorAll("[data-go='next']").forEach((button) => {
  button.addEventListener("click", () => {
    tryPlayMusic();
    goTo(nextPage);
  });
});

document.querySelector("[data-ready]")?.addEventListener("click", () => {
  tryPlayMusic();
  page.classList.add("leaves-awake");
  setTimeout(() => goTo(nextPage), 1250);
});

document.querySelector("[data-back]")?.addEventListener("click", () => goTo(previousPage));

function goTo(url) {
  if (!url) return;
  if (isInsidePlayer) {
    window.parent.postMessage({ type: "birthday:navigate", url }, "*");
    return;
  }
  page.classList.add("page-exit");
  setTimeout(() => {
    window.location.href = url;
  }, 720);
}

window.addEventListener("message", (event) => {
  if (event.data?.type === "birthday:music-state") {
    setMusicToggleState(event.data.playing);
  }
});

const cake = document.querySelector(".birthday-cake");
const cakeStart = document.querySelector("[data-cake-start]");
const cakeFallback = document.querySelector("[data-cake-fallback]");
const cakeHint = document.querySelector("[data-cake-hint]");
let cakeFinished = false;

function finishCakeMoment() {
  if (cakeFinished) return;
  cakeFinished = true;
  cake?.classList.add("candles-out");
  if (cakeHint) cakeHint.textContent = "Make a wish...";
  window.parent.postMessage({ type: "birthday:play-music" }, "*");
  setTimeout(() => goTo(nextPage), 2100);
}

async function listenForBlow() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone is unavailable");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audioContext = new AudioContext();
  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);
  let strongReadings = 0;

  const checkVolume = () => {
    if (cakeFinished) {
      stream.getTracks().forEach((track) => track.stop());
      audioContext.close();
      return;
    }
    analyser.getByteTimeDomainData(samples);
    const volume = samples.reduce((total, value) => total + Math.abs(value - 128), 0) / samples.length;
    strongReadings = volume > 12 ? strongReadings + 1 : Math.max(0, strongReadings - 1);
    if (strongReadings >= 3) {
      finishCakeMoment();
      return;
    }
    requestAnimationFrame(checkVolume);
  };
  checkVolume();
}

cakeStart?.addEventListener("click", async () => {
  cakeStart.disabled = true;
  if (cakeHint) cakeHint.textContent = "Tiup ke arah mikrofon untuk memadamkan lilin";
  window.parent.postMessage({ type: "birthday:prepare-music" }, "*");
  try {
    await listenForBlow();
  } catch {
    if (cakeHint) cakeHint.textContent = "Mikrofon tidak tersedia — tekan lilin untuk meniupnya.";
    cakeFallback?.removeAttribute("hidden");
  }
});

cakeFallback?.addEventListener("click", finishCakeMoment);

document.addEventListener("keydown", (event) => {
  if (page.dataset.page === "cake" && !cakeFinished) return;
  if (event.key === "ArrowRight" || event.key === "Enter") {
    const activeTag = document.activeElement?.tagName?.toLowerCase();
    if (activeTag !== "button" && nextPage) goTo(nextPage);
  }

  if ((event.key === "ArrowLeft" || event.key === "Escape") && previousPage) {
    goTo(previousPage);
  }
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const ripple = document.createElement("span");
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  ripple.className = "ripple";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
  button.appendChild(ripple);
  setTimeout(() => ripple.remove(), 720);
});

document.addEventListener("mousemove", (event) => {
  if (!cursor) return;
  cursor.style.left = `${event.clientX}px`;
  cursor.style.top = `${event.clientY}px`;
});

document.querySelectorAll("button, a").forEach((interactive) => {
  interactive.addEventListener("mouseenter", () => cursor?.classList.add("active"));
  interactive.addEventListener("mouseleave", () => cursor?.classList.remove("active"));
});

function createParticles() {
  const container = document.querySelector(".particles");
  if (!container || container.children.length) return;

  for (let index = 0; index < 34; index += 1) {
    const particle = document.createElement("span");
    particle.style.left = `${Math.random() * 100}%`;
    particle.style.animationDelay = `${Math.random() * -18}s`;
    particle.style.animationDuration = `${16 + Math.random() * 18}s`;
    container.appendChild(particle);
  }
}

function createLeaves() {
  const container = document.querySelector(".leaves");
  if (!container || container.children.length) return;

  for (let index = 0; index < 18; index += 1) {
    const leaf = document.createElement("span");
    leaf.style.left = `${Math.random() * 100}%`;
    leaf.style.animationDelay = `${Math.random() * -24}s`;
    leaf.style.animationDuration = `${20 + Math.random() * 16}s`;
    container.appendChild(leaf);
  }
}

document.querySelectorAll(".polaroid").forEach((polaroid) => {
  polaroid.addEventListener("click", () => {
    const popup = document.querySelector(".memory-popup");
    if (!popup) return;
    popup.classList.add("show");
    popup.setAttribute("aria-hidden", "false");
    setTimeout(() => {
      popup.classList.remove("show");
      popup.setAttribute("aria-hidden", "true");
    }, 2200);
  });
});

function loadGalleryPhotos() {
  // PHOTOS: To update later, put matching image files in the gallery folder.
  document.querySelectorAll(".polaroid").forEach((polaroid) => {
    const source = polaroid.dataset.photo;
    const placeholder = polaroid.querySelector(".photo-placeholder");
    if (!source || !placeholder) return;

    const image = new Image();
    image.onload = () => {
      placeholder.textContent = "";
      placeholder.style.background = `url("${source}") center / cover no-repeat`;
    };
    image.src = source;
  });
}

function updateCountdown() {
  const countdown = document.querySelector(".countdown");
  if (!countdown) return;

  // TRIP DATE: Change data-trip-date in ending.html when the real date is known.
  const tripDate = new Date(countdown.dataset.tripDate);
  const remaining = Math.max(0, tripDate.getTime() - Date.now());
  const seconds = Math.floor(remaining / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const leftoverSeconds = seconds % 60;

  countdown.querySelector("[data-days]").textContent = days;
  countdown.querySelector("[data-hours]").textContent = hours;
  countdown.querySelector("[data-minutes]").textContent = minutes;
  countdown.querySelector("[data-seconds]").textContent = leftoverSeconds;
}
