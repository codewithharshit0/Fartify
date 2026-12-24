const audio = document.getElementById("audio-engine");
const sidebar = document.getElementById("sidebar");
const backdrop = document.getElementById("sidebar-backdrop");
const logoBtn = document.getElementById("logo-btn");
const topAddBtn = document.getElementById("top-add-song-btn");
const pageFrame = document.getElementById("page-frame");
const navItems = [...document.querySelectorAll(".nav-item")];
const bar = document.getElementById("now-playing-bar");
const fullPlayer = document.getElementById("full-player");
const closeFullBtn = document.getElementById("close-full-player");
const barCover = document.getElementById("bar-cover");
const barTitle = document.getElementById("bar-title");
const barArtist = document.getElementById("bar-artist");
const fullCover = document.getElementById("full-cover");
const fullTitle = document.getElementById("full-title");
const fullArtist = document.getElementById("full-artist");
const barAddTo = document.getElementById("bar-add-to");
const fullAddTo = document.getElementById("full-add-to");
const barLike = document.getElementById("bar-like");
const fullLike = document.getElementById("full-like");
const barPlay = document.getElementById("bar-play");
const fullPlay = document.getElementById("full-play");
const seekBar = document.getElementById("seek-bar");
const currentTimeEl = document.getElementById("current-time");
const durationTimeEl = document.getElementById("duration-time");
const volumeBar = document.getElementById("volume-bar");
const muteBtn = document.getElementById("mute-btn");
const shuffleBtn = document.getElementById("shuffle-btn");
const repeatBtn = document.getElementById("repeat-btn");

const CUSTOM_TRACKS_KEY = "fartify_custom_tracks";
const LIKED_TRACKS_KEY = "fartify_liked_tracks";

const ICONS = {
  play: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>`,
  repeat: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  repeatOne: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><text x="12" y="15" text-anchor="middle" font-size="9" font-weight="700" stroke="none" fill="currentColor">1</text></svg>`,
  volOn: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  volOff: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
};

function loadSavedCustomTracks() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_TRACKS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getLikedTrackIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LIKED_TRACKS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function syncLibraryFrame() {
  const frameWin = pageFrame?.contentWindow;
  if (typeof frameWin?.renderLibrary === "function") {
    frameWin.renderLibrary();
  }
}

let queue = [
  ...loadSavedCustomTracks(),
  ...(Array.isArray(window.HOT_TRACKS) ? window.HOT_TRACKS : []),
  ...(Array.isArray(window.STARTER_TRACKS) ? window.STARTER_TRACKS : [])
];
let currentIndex = 0;
let isShuffle = false;
let repeatMode = 0;

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function toggleSidebar(force) {
  if (!sidebar || !backdrop) return;
  const open = typeof force === "boolean" ? force : !sidebar.classList.contains("open");
  sidebar.classList.toggle("open", open);
  sidebar.setAttribute("aria-hidden", String(!open));
  backdrop.classList.toggle("hidden", !open);
}

function toggleFullPlayer(force) {
  if (!fullPlayer) return;
  const open = typeof force === "boolean" ? force : !fullPlayer.classList.contains("open");
  fullPlayer.classList.toggle("open", open);
  fullPlayer.setAttribute("aria-hidden", String(!open));
}

function syncPlayLabels() {
  const icon = !audio || audio.paused ? ICONS.play : ICONS.pause;
  if (barPlay) barPlay.innerHTML = icon;
  if (fullPlay) fullPlay.innerHTML = icon;
}

function syncLikeButtons() {
  const track = queue[currentIndex];
  const isLiked = Boolean(track?.id && getLikedTrackIds().includes(track.id));
  [barLike, fullLike].forEach((btn) => {
    if (!btn) return;
    btn.textContent = isLiked ? "♥" : "♡";
    btn.classList.toggle("liked", isLiked);
    btn.setAttribute("aria-pressed", String(isLiked));
  });
}

function toggleCurrentTrackLike() {
  const track = queue[currentIndex];
  if (!track?.id) return;

  const liked = new Set(getLikedTrackIds());
  if (liked.has(track.id)) {
    liked.delete(track.id);
  } else {
    liked.add(track.id);
  }

  try {
    localStorage.setItem(LIKED_TRACKS_KEY, JSON.stringify([...liked]));
  } catch {}

  syncLikeButtons();
  syncLibraryFrame();
}

function openCurrentTrackInLibraryModal() {
  const track = queue[currentIndex];
  if (!track?.id) return;

  toggleSidebar(false);
  toggleFullPlayer(false);

  const libBtn = navItems.find((b) => (b.dataset.page || "").includes("/library/"));
  const libPage = libBtn?.dataset.page || "./pages/library/index.html";

  const tryOpen = (attempts = 8) => {
    const frameWin = pageFrame?.contentWindow;
    if (typeof frameWin?.openAssignPlaylistModal === "function") {
      frameWin.openAssignPlaylistModal(track.id);
      return;
    }
    if (attempts > 0) {
      setTimeout(() => tryOpen(attempts - 1), 80);
    }
  };

  const currentSrc = pageFrame?.getAttribute("src") || "";
  if (!currentSrc.includes("/library/")) {
    navItems.forEach((b) => b.classList.remove("active"));
    if (libBtn) libBtn.classList.add("active");
    pageFrame.addEventListener("load", () => tryOpen(8), { once: true });
    pageFrame.src = libPage;
  } else {
    tryOpen(8);
  }
}

function applyCover(img, cover, seed = "") {
  if (!img) return;
  if (typeof window.attachCoverFallback === "function") {
    window.attachCoverFallback(img, cover, seed);
  } else if (typeof window.getPhotoFallbackUrl === "function") {
    img.src = cover || window.getPhotoFallbackUrl(seed);
  } else {
    img.src = cover || "";
  }
}

function loadTrack(index, autoplay = false) {
  const track = queue[index];
  if (!track || !audio) return;
  currentIndex = index;
  audio.src = track.src || "";
  if (barTitle) barTitle.textContent = track.title || "Untitled";
  if (barArtist) barArtist.textContent = track.artist || "Fartify";
  if (fullTitle) fullTitle.textContent = track.title || "Untitled";
  if (fullArtist) fullArtist.textContent = track.artist || "Fartify";
  const coverSeed = track.id || track.title || "";
  applyCover(barCover, track.cover, coverSeed);
  applyCover(fullCover, track.cover, coverSeed);
  if (autoplay && track.src) {
    audio.play().catch(() => {});
  }
  syncPlayLabels();
  syncLikeButtons();
}

function nextTrack() {
  if (!queue.length) return;
  if (isShuffle && queue.length > 1) {
    let next = currentIndex;
    while (next === currentIndex) {
      next = Math.floor(Math.random() * queue.length);
    }
    loadTrack(next, true);
    return;
  }
  loadTrack((currentIndex + 1) % queue.length, true);
}

function prevTrack() {
  if (!queue.length || !audio) return;
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }
  loadTrack((currentIndex - 1 + queue.length) % queue.length, true);
}

function togglePlay() {
  if (!audio) return;
  if (!audio.src && queue.length) {
    loadTrack(0, true);
    return;
  }
  if (audio.paused) {
    audio.play().catch(() => {});
  } else {
    audio.pause();
  }
}

function openHomeAddSongModal() {
  const homeBtn = navItems.find((b) => (b.dataset.page || "").includes("/home/"));
  const homePage = homeBtn?.dataset.page || "./pages/home/index.html";
  const tryOpen = (attempts = 6) => {
    const frameWin = pageFrame?.contentWindow;
    if (typeof frameWin?.openAddSongModal === "function") {
      frameWin.openAddSongModal();
      return;
    }
    if (attempts > 0) {
      setTimeout(() => tryOpen(attempts - 1), 80);
    }
  };
  const currentSrc = pageFrame?.getAttribute("src") || "";
  if (!currentSrc.includes("/home/")) {
    navItems.forEach((b) => b.classList.remove("active"));
    if (homeBtn) homeBtn.classList.add("active");
    pageFrame.addEventListener("load", () => tryOpen(6), { once: true });
    pageFrame.src = homePage;
  } else {
    tryOpen(6);
  }
}

logoBtn?.addEventListener("click", () => toggleSidebar());
topAddBtn?.addEventListener("click", () => {
  toggleSidebar(false);
  openHomeAddSongModal();
});
backdrop?.addEventListener("click", () => toggleSidebar(false));
navItems.forEach((btn) => {
  btn.addEventListener("click", () => {
    navItems.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    if (pageFrame) pageFrame.src = btn.dataset.page;
    toggleSidebar(false);
  });
});
bar?.addEventListener("click", (e) => {
  if (e.target.closest("button")) return;
  toggleFullPlayer(true);
});
closeFullBtn?.addEventListener("click", () => toggleFullPlayer(false));
barAddTo?.addEventListener("click", (e) => {
  e.stopPropagation();
  openCurrentTrackInLibraryModal();
});
fullAddTo?.addEventListener("click", openCurrentTrackInLibraryModal);
barLike?.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleCurrentTrackLike();
});
fullLike?.addEventListener("click", toggleCurrentTrackLike);
barPlay?.addEventListener("click", togglePlay);
fullPlay?.addEventListener("click", togglePlay);
document.getElementById("bar-next")?.addEventListener("click", nextTrack);
document.getElementById("full-next")?.addEventListener("click", nextTrack);
document.getElementById("bar-prev")?.addEventListener("click", prevTrack);
document.getElementById("full-prev")?.addEventListener("click", prevTrack);
shuffleBtn?.addEventListener("click", () => {
  isShuffle = !isShuffle;
  shuffleBtn.classList.toggle("active-mode", isShuffle);
});
if (repeatBtn) {
  repeatBtn.innerHTML = ICONS.repeat;
  repeatBtn.addEventListener("click", () => {
    repeatMode = (repeatMode + 1) % 3;
    repeatBtn.innerHTML = repeatMode === 2 ? ICONS.repeatOne : ICONS.repeat;
    repeatBtn.classList.toggle("active-mode", repeatMode !== 0);
  });
}
if (muteBtn) muteBtn.innerHTML = ICONS.volOn;
volumeBar?.addEventListener("input", () => {
  if (!audio) return;
  audio.volume = Number(volumeBar.value);
  audio.muted = audio.volume === 0;
  if (muteBtn) muteBtn.innerHTML = audio.muted ? ICONS.volOff : ICONS.volOn;
});
muteBtn?.addEventListener("click", () => {
  if (!audio) return;
  audio.muted = !audio.muted;
  muteBtn.innerHTML = audio.muted ? ICONS.volOff : ICONS.volOn;
});
audio?.addEventListener("loadedmetadata", () => {
  if (seekBar) seekBar.max = audio.duration || 100;
  if (durationTimeEl) durationTimeEl.textContent = formatTime(audio.duration);
});
audio?.addEventListener("timeupdate", () => {
  if (seekBar) seekBar.value = audio.currentTime || 0;
  if (currentTimeEl) currentTimeEl.textContent = formatTime(audio.currentTime);
});
seekBar?.addEventListener("input", () => {
  if (audio) audio.currentTime = Number(seekBar.value);
});
audio?.addEventListener("play", syncPlayLabels);
audio?.addEventListener("pause", syncPlayLabels);
audio?.addEventListener("ended", () => {
  if (repeatMode === 2 && audio) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } else if (repeatMode === 1 || currentIndex < queue.length - 1) {
    nextTrack();
  } else {
    syncPlayLabels();
  }
});

window.addEventListener("storage", (e) => {
  if (e.key === LIKED_TRACKS_KEY) {
    syncLikeButtons();
  }
});

window.FartifyPlayer = {
  syncLikes: syncLikeButtons,
  syncCustomTracks(customList) {
    const safeCustom = Array.isArray(customList) ? customList : loadSavedCustomTracks();
    const currentTrack = queue[currentIndex];
    const baseTracks = [
      ...(Array.isArray(window.HOT_TRACKS) ? window.HOT_TRACKS : []),
      ...(Array.isArray(window.STARTER_TRACKS) ? window.STARTER_TRACKS : [])
    ];
    const merged = [...safeCustom];
    for (const t of baseTracks) {
      if (!merged.some((m) => m.id === t.id)) merged.push(t);
    }
    queue = merged;
    if (currentTrack) {
      const idx = queue.findIndex((t) => t.id === currentTrack.id);
      currentIndex = idx >= 0 ? idx : 0;
    }
    syncLikeButtons();
  },
  playTrackObject(track) {
    if (!track) return;
    const existing = queue.findIndex((t) => t.id === track.id);
    if (existing >= 0) {
      loadTrack(existing, true);
    } else {
      queue.unshift(track);
      loadTrack(0, true);
    }
  },
  addUploadedFiles(fileList) {
    const files = [...(fileList || [])];
    const newTracks = files.map((file, i) => ({
      id: `local-${Date.now()}-${i}`,
      title: file.name.replace(/\.[^/.]+$/, ""),
      artist: "Local Upload",
      src: URL.createObjectURL(file),
      cover: ""
    }));
    if (newTracks.length) {
      queue.push(...newTracks);
      loadTrack(queue.length - newTracks.length, true);
    }
  }
};

if (audio && volumeBar) audio.volume = Number(volumeBar.value);
syncPlayLabels();
syncLikeButtons();
if (queue.length) {
  loadTrack(0, false);
} else {
  applyCover(barCover, "", "fartify-default");
  applyCover(fullCover, "", "fartify-default");
}
