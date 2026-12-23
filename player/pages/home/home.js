const CUSTOM_TRACKS_KEY = "fartify_custom_tracks";
const MAX_LOCAL_STORAGE_BYTES = 2.5 * 1024 * 1024;

let selectedLocalFile = null;
let selectedLocalBlobUrl = "";

function getGrid(id) {
  return document.getElementById(id);
}

function getParentRef() {
  try {
    return window.parent && window.parent !== window ? window.parent : null;
  } catch {
    return null;
  }
}

function getHotTracks() {
  const parentWin = getParentRef();
  return Array.isArray(parentWin?.HOT_TRACKS) ? parentWin.HOT_TRACKS : [];
}

function getStarterTracks() {
  const parentWin = getParentRef();
  return Array.isArray(parentWin?.STARTER_TRACKS) ? parentWin.STARTER_TRACKS : [];
}

function getCustomTracks() {
  try {
    const raw = localStorage.getItem(CUSTOM_TRACKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomTracks(tracks) {
  try {
    localStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(tracks));
    return true;
  } catch (err) {
    console.warn("localStorage save failed:", err);
    return false;
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function createTrackCard(track) {
  const card = document.createElement("div");
  card.className = "card";

  const img = document.createElement("img");
  img.alt = track.title || "Cover";
  const parentWin = getParentRef();
  const coverSeed = track.id || track.title || "fartify";

  if (typeof parentWin?.attachCoverFallback === "function") {
    parentWin.attachCoverFallback(img, track.cover, coverSeed);
  } else if (typeof parentWin?.getPhotoFallbackUrl === "function") {
    img.src = track.cover || parentWin.getPhotoFallbackUrl(coverSeed);
  } else {
    img.src = track.cover || `https://picsum.photos/seed/${encodeURIComponent(coverSeed)}/400/400`;
  }

  const title = document.createElement("div");
  title.className = "title";
  title.textContent = track.title || "Untitled";

  const artist = document.createElement("div");
  artist.className = "artist";
  artist.textContent = track.artist || "Fartify";

  card.append(img, title, artist);
  card.addEventListener("click", () => {
    getParentRef()?.FartifyPlayer?.playTrackObject?.(track);
  });

  return card;
}

function fillGrid(gridEl, tracks, emptyText) {
  if (!gridEl) return;
  gridEl.innerHTML = "";
  if (!tracks.length) {
    gridEl.innerHTML = `<p class="empty-msg">${emptyText}</p>`;
    return;
  }
  tracks.forEach((track) => gridEl.appendChild(createTrackCard(track)));
}

function renderTracks() {
  fillGrid(getGrid("hot-tracks-grid"), getHotTracks(), "No hot tracks found.");
  fillGrid(
    getGrid("custom-tracks-grid"),
    getCustomTracks(),
    "No custom songs yet. Tap + at the top right to add one."
  );
  fillGrid(getGrid("starter-tracks-grid"), getStarterTracks(), "No featured tracks found.");
}

function toggleModal(open) {
  const modal = document.getElementById("add-song-modal");
  const errorEl = document.getElementById("form-error");
  if (!modal) return;
  modal.classList.toggle("open", open);
  modal.setAttribute("aria-hidden", String(!open));
  if (errorEl) errorEl.textContent = "";
}

window.openAddSongModal = () => toggleModal(true);
window.renderTracks = renderTracks;

document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("add-song-modal");
  const closeBtn = document.getElementById("close-add-song");
  const form = document.getElementById("add-song-form");
  const errorEl = document.getElementById("form-error");

  const titleInput = document.getElementById("song-title");
  const artistInput = document.getElementById("song-artist");
  const srcInput = document.getElementById("song-src");
  const coverInput = document.getElementById("song-cover");
  const chooseFileBtn = document.getElementById("choose-file-btn");
  const fileInput = document.getElementById("song-file-input");
  const fileNameEl = document.getElementById("chosen-file-name");

  function resetFileSelection() {
    selectedLocalFile = null;
    if (selectedLocalBlobUrl) {
      URL.revokeObjectURL(selectedLocalBlobUrl);
      selectedLocalBlobUrl = "";
    }
    if (fileInput) fileInput.value = "";
    if (fileNameEl) fileNameEl.textContent = "No file selected";
    if (srcInput) srcInput.required = true;
  }

  closeBtn?.addEventListener("click", () => {
    resetFileSelection();
    toggleModal(false);
  });

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) {
      resetFileSelection();
      toggleModal(false);
    }
  });

  chooseFileBtn?.addEventListener("click", () => fileInput?.click());

  fileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (selectedLocalBlobUrl) {
      URL.revokeObjectURL(selectedLocalBlobUrl);
    }
    selectedLocalFile = file;
    selectedLocalBlobUrl = URL.createObjectURL(file);
    if (fileNameEl) fileNameEl.textContent = file.name;
    if (srcInput) {
      srcInput.required = false;
      srcInput.value = "";
    }
    if (errorEl) errorEl.textContent = "";
    if (titleInput && !titleInput.value.trim()) {
      titleInput.value = file.name.replace(/\.[^/.]+$/, "");
    }
  });

  srcInput?.addEventListener("input", () => {
    if (srcInput.value.trim() && selectedLocalFile) {
      resetFileSelection();
    }
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const title = titleInput?.value.trim() || "";
    const artist =
      artistInput?.value.trim() || (selectedLocalFile ? "Local Upload" : "Custom Track");
    const urlSrc = srcInput?.value.trim() || "";
    const cover = coverInput?.value.trim() || "";

    if (!title || (!selectedLocalFile && !urlSrc)) {
      if (errorEl) {
        errorEl.textContent = "Enter a song title and either choose a file or paste an audio URL.";
      }
      return;
    }

    let audioSrc = urlSrc;

    if (selectedLocalFile) {
      if (selectedLocalFile.size > MAX_LOCAL_STORAGE_BYTES) {
        if (errorEl) {
          errorEl.textContent =
            "File is too large for browser localStorage (keep under ~2.5 MB, or use an audio URL).";
        }
        return;
      }

      try {
        audioSrc = await readFileAsDataUrl(selectedLocalFile);
      } catch {
        if (errorEl) errorEl.textContent = "Could not read that audio file.";
        return;
      }
    }

    const newTrack = {
      id: `custom-${Date.now()}`,
      title,
      artist,
      src: audioSrc,
      cover
    };

    const updated = [newTrack, ...getCustomTracks()];
    const savedOk = saveCustomTracks(updated);

    if (!savedOk) {
      if (errorEl) {
        errorEl.textContent = "Storage full—try a smaller file or paste an audio URL.";
      }
      return;
    }

    resetFileSelection();
    form.reset();
    toggleModal(false);
    renderTracks();
    getParentRef()?.FartifyPlayer?.syncCustomTracks?.(updated);
    getParentRef()?.FartifyPlayer?.playTrackObject?.(newTrack);
  });

  renderTracks();
});
