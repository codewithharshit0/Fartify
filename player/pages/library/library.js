const CUSTOM_TRACKS_KEY = "fartify_custom_tracks";
const LIKED_TRACKS_KEY = "fartify_liked_tracks";
const PLAYLISTS_KEY = "fartify_playlists";

let activeFilter = "all";
let selectedPlaylistId = null;
let trackIdToAssign = null;

function getParentRef() {
  try {
    return window.parent && window.parent !== window ? window.parent : null;
  } catch {
    return null;
  }
}

function setStatus(message, isError = false) {
  const el = document.getElementById("lib-status");
  if (!el) return;
  el.style.color = isError ? "#ff5c5c" : "#1ed760";
  el.textContent = message;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`Failed to write ${key}:`, err);
    return false;
  }
}

function readCustomTracks() {
  return readJson(CUSTOM_TRACKS_KEY, []);
}

function readLikedIds() {
  return readJson(LIKED_TRACKS_KEY, []);
}

function readPlaylists() {
  return readJson(PLAYLISTS_KEY, []);
}

function toggleLike(trackId) {
  const liked = new Set(readLikedIds());
  const wasLiked = liked.has(trackId);
  if (wasLiked) {
    liked.delete(trackId);
  } else {
    liked.add(trackId);
  }
  writeJson(LIKED_TRACKS_KEY, [...liked]);
  getParentRef()?.FartifyPlayer?.syncLikes?.();
  setStatus(wasLiked ? "Removed from Liked Songs." : "Added to Liked Songs.");
  renderLibrary();
}

function getAllLibraryTracks() {
  const parentWin = getParentRef();
  const custom = readCustomTracks().map((t) => ({ ...t, _source: "custom" }));
  const hot = (Array.isArray(parentWin?.HOT_TRACKS) ? parentWin.HOT_TRACKS : []).map((t) => ({
    ...t,
    _source: "hot"
  }));
  const featured = (Array.isArray(parentWin?.STARTER_TRACKS) ? parentWin.STARTER_TRACKS : []).map(
    (t) => ({ ...t, _source: "featured" })
  );
  return [...custom, ...hot, ...featured];
}

function applyCover(imgEl, track) {
  const parentWin = getParentRef();
  const seed = track.id || track.title || "fartify";
  if (typeof parentWin?.attachCoverFallback === "function") {
    parentWin.attachCoverFallback(imgEl, track.cover, seed);
  } else if (typeof parentWin?.getPhotoFallbackUrl === "function") {
    imgEl.src = track.cover || parentWin.getPhotoFallbackUrl(seed);
  } else {
    imgEl.src = track.cover || `https://picsum.photos/seed/${encodeURIComponent(seed)}/400/400`;
  }
}

function removeCustomTrack(trackId) {
  const nextCustom = readCustomTracks().filter((t) => t.id !== trackId);
  if (!writeJson(CUSTOM_TRACKS_KEY, nextCustom)) {
    setStatus("Could not update localStorage.", true);
    return;
  }

  const nextLiked = readLikedIds().filter((id) => id !== trackId);
  writeJson(LIKED_TRACKS_KEY, nextLiked);

  const nextPlaylists = readPlaylists().map((pl) => ({
    ...pl,
    trackIds: (Array.isArray(pl.trackIds) ? pl.trackIds : []).filter((id) => id !== trackId)
  }));
  writeJson(PLAYLISTS_KEY, nextPlaylists);

  getParentRef()?.FartifyPlayer?.syncCustomTracks?.(nextCustom);
  getParentRef()?.FartifyPlayer?.syncLikes?.();
  setStatus("Removed song from Your Library.");
  renderLibrary();
}

function removeTrackFromPlaylist(playlistId, trackId) {
  const playlists = readPlaylists().map((pl) =>
    pl.id === playlistId
      ? { ...pl, trackIds: (pl.trackIds || []).filter((id) => id !== trackId) }
      : pl
  );
  writeJson(PLAYLISTS_KEY, playlists);
  setStatus("Removed song from playlist.");
  renderLibrary();
}

function deletePlaylist(playlistId) {
  const playlists = readPlaylists().filter((pl) => pl.id !== playlistId);
  writeJson(PLAYLISTS_KEY, playlists);
  if (selectedPlaylistId === playlistId) {
    selectedPlaylistId = null;
  }
  setStatus("Deleted playlist.");
  renderLibrary();
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("open");
  el.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("open");
  el.setAttribute("aria-hidden", "true");
}

function renderAssignModalContent(trackId) {
  const likedRow = document.getElementById("assign-liked-row");
  const listEl = document.getElementById("assign-playlist-list");
  if (!likedRow || !listEl) return;

  const isLiked = readLikedIds().includes(trackId);
  likedRow.innerHTML = "";

  const likedBtn = document.createElement("button");
  likedBtn.type = "button";
  likedBtn.className = `pl-choice ${isLiked ? "added" : ""}`;
  likedBtn.innerHTML = `<span>${isLiked ? "♥ Liked Songs" : "♡ Liked Songs"}</span><span>${
    isLiked ? "✓ Saved" : "+ Add"
  }</span>`;
  likedBtn.addEventListener("click", () => {
    toggleLike(trackId);
    renderAssignModalContent(trackId);
  });
  likedRow.appendChild(likedBtn);

  const playlists = readPlaylists();
  listEl.innerHTML = "";

  if (!playlists.length) {
    listEl.innerHTML = `<div class="empty" style="padding:16px;">No playlists yet. Create one below.</div>`;
    return;
  }

  playlists.forEach((pl) => {
    const ids = Array.isArray(pl.trackIds) ? pl.trackIds : [];
    const inPlaylist = ids.includes(trackId);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pl-choice ${inPlaylist ? "added" : ""}`;
    btn.innerHTML = `<span>${pl.name}</span><span>${inPlaylist ? "✓ Added" : "+ Add"}</span>`;
    btn.addEventListener("click", () => {
      const current = readPlaylists();
      const updated = current.map((item) => {
        if (item.id !== pl.id) return item;
        const set = new Set(Array.isArray(item.trackIds) ? item.trackIds : []);
        if (set.has(trackId)) {
          set.delete(trackId);
        } else {
          set.add(trackId);
        }
        return { ...item, trackIds: [...set] };
      });
      writeJson(PLAYLISTS_KEY, updated);
      setStatus(inPlaylist ? `Removed from "${pl.name}".` : `Added to "${pl.name}".`);
      renderAssignModalContent(trackId);
      renderLibrary();
    });
    listEl.appendChild(btn);
  });
}

function openAssignPlaylistModal(trackId) {
  trackIdToAssign = trackId;
  renderAssignModalContent(trackId);
  openModal("assign-playlist-modal");
}

function renderPlaylistGrid(playlists) {
  const gridEl = document.getElementById("playlist-grid");
  if (!gridEl) return;

  if (activeFilter !== "playlists") {
    gridEl.style.display = "none";
    gridEl.innerHTML = "";
    return;
  }

  gridEl.style.display = "grid";
  gridEl.innerHTML = "";

  if (!playlists.length) {
    gridEl.style.display = "none";
    return;
  }

  playlists.forEach((pl) => {
    const card = document.createElement("div");
    card.className = `playlist-card ${selectedPlaylistId === pl.id ? "active" : ""}`;

    const name = document.createElement("div");
    name.className = "pl-name";
    name.textContent = pl.name;

    const count = document.createElement("div");
    count.className = "pl-count";
    const len = Array.isArray(pl.trackIds) ? pl.trackIds.length : 0;
    count.textContent = `${len} song${len === 1 ? "" : "s"}`;

    const del = document.createElement("button");
    del.type = "button";
    del.className = "pl-del";
    del.title = "Delete playlist";
    del.textContent = "×";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      deletePlaylist(pl.id);
    });

    card.append(name, count, del);
    card.addEventListener("click", () => {
      selectedPlaylistId = selectedPlaylistId === pl.id ? null : pl.id;
      renderLibrary();
    });
    gridEl.appendChild(card);
  });
}

function renderLibrary() {
  const listEl = document.getElementById("library-list");
  const statsEl = document.getElementById("library-stats");
  if (!listEl) return;

  const all = getAllLibraryTracks();
  const likedSet = new Set(readLikedIds());
  const playlists = readPlaylists();

  renderPlaylistGrid(playlists);

  let tracksToShow = [];
  let emptyText = "No tracks yet.";

  if (activeFilter === "all") {
    tracksToShow = all;
    emptyText = "No tracks yet. Tap + Add Song to get started.";
  } else if (activeFilter === "liked") {
    tracksToShow = all.filter((t) => likedSet.has(t.id));
    emptyText = "No liked songs yet. Tap + on any track to add it to Liked Songs.";
  } else if (activeFilter === "custom") {
    tracksToShow = all.filter((t) => t._source === "custom");
    emptyText = "No custom songs yet. Tap + Add Song above.";
  } else if (activeFilter === "playlists") {
    if (!playlists.length) {
      tracksToShow = [];
      emptyText = "No playlists yet. Tap + New Playlist to create one.";
    } else if (!selectedPlaylistId) {
      tracksToShow = [];
      emptyText = "Tap a playlist above to view and play its songs.";
    } else {
      const pl = playlists.find((p) => p.id === selectedPlaylistId);
      const idSet = new Set(Array.isArray(pl?.trackIds) ? pl.trackIds : []);
      tracksToShow = all.filter((t) => idSet.has(t.id));
      emptyText = `No songs in "${pl?.name || "this playlist"}" yet. Tap + on any track in All.`;
    }
  }

  if (statsEl) {
    statsEl.textContent = `${likedSet.size} liked · ${playlists.length} playlist${
      playlists.length === 1 ? "" : "s"
    }`;
  }

  listEl.innerHTML = "";
  if (!tracksToShow.length) {
    listEl.innerHTML = `<div class="empty">${emptyText}</div>`;
    return;
  }

  tracksToShow.forEach((track) => {
    const row = document.createElement("div");
    row.className = "track-row";

    const img = document.createElement("img");
    img.alt = track.title || "Cover";
    applyCover(img, track);

    const meta = document.createElement("div");
    meta.className = "meta";

    const title = document.createElement("div");
    title.className = "title";
    title.textContent = track.title || "Untitled";

    const sub = document.createElement("div");
    sub.className = "sub";
    sub.textContent = track.artist || "Fartify";
    meta.append(title, sub);

    const actions = document.createElement("div");
    actions.className = "row-actions";

    const addToBtn = document.createElement("button");
    addToBtn.type = "button";
    addToBtn.className = "icon-action";
    addToBtn.title = "Add to Liked Songs or playlist";
    addToBtn.setAttribute("aria-label", `Add ${track.title || "song"} to Liked Songs or playlist`);
    addToBtn.textContent = "+";
    addToBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openAssignPlaylistModal(track.id);
    });
    actions.appendChild(addToBtn);

    if (activeFilter === "playlists" && selectedPlaylistId) {
      const rmFromPl = document.createElement("button");
      rmFromPl.type = "button";
      rmFromPl.className = "icon-action danger";
      rmFromPl.title = "Remove from playlist";
      rmFromPl.textContent = "−";
      rmFromPl.addEventListener("click", (e) => {
        e.stopPropagation();
        removeTrackFromPlaylist(selectedPlaylistId, track.id);
      });
      actions.appendChild(rmFromPl);
    } else if (track._source === "custom") {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-action danger";
      delBtn.title = "Delete custom song";
      delBtn.textContent = "×";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        removeCustomTrack(track.id);
      });
      actions.appendChild(delBtn);
    }

    row.append(img, meta, actions);
    row.addEventListener("click", () => {
      getParentRef()?.FartifyPlayer?.playTrackObject?.(track);
    });

    listEl.appendChild(row);
  });
}

function exportCustomTracks() {
  const payload = {
    customTracks: readCustomTracks(),
    likedIds: readLikedIds(),
    playlists: readPlaylists()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "fartify-library.json";
  a.click();
  URL.revokeObjectURL(url);
  setStatus("Exported library backup.");
}

function importCustomTracks(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const tracks = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.customTracks)
          ? parsed.customTracks
          : [];

      const existing = readCustomTracks();
      const seenIds = new Set(existing.map((t) => t.id));
      const merged = [...existing];
      let added = 0;

      for (const item of tracks) {
        if (!item || typeof item.title !== "string" || typeof item.src !== "string") continue;
        const id = item.id && !seenIds.has(item.id) ? item.id : `custom-${Date.now()}-${added}`;
        seenIds.add(id);
        merged.unshift({
          id,
          title: item.title.trim(),
          artist: (item.artist || "Custom Track").trim(),
          src: item.src,
          cover: item.cover || ""
        });
        added += 1;
      }

      if (!writeJson(CUSTOM_TRACKS_KEY, merged)) {
        setStatus("Storage quota exceeded during import.", true);
        return;
      }

      if (Array.isArray(parsed?.likedIds)) {
        writeJson(LIKED_TRACKS_KEY, [...new Set([...readLikedIds(), ...parsed.likedIds])]);
      }
      if (Array.isArray(parsed?.playlists)) {
        const currentPl = readPlaylists();
        const existingPlIds = new Set(currentPl.map((p) => p.id));
        const newPl = parsed.playlists.filter((p) => p && p.name && !existingPlIds.has(p.id));
        writeJson(PLAYLISTS_KEY, [...currentPl, ...newPl]);
      }

      getParentRef()?.FartifyPlayer?.syncCustomTracks?.(merged);
      getParentRef()?.FartifyPlayer?.syncLikes?.();
      setStatus(`Imported ${added} track(s).`);
      renderLibrary();
    } catch {
      setStatus("Could not parse JSON file.", true);
    }
  };
  reader.readAsText(file);
}

window.renderLibrary = renderLibrary;

document.addEventListener("DOMContentLoaded", () => {
  const chips = [...document.querySelectorAll(".chip")];
  const addBtn = document.getElementById("lib-add-btn");
  const newPlBtn = document.getElementById("lib-new-playlist-btn");
  const exportBtn = document.getElementById("lib-export-btn");
  const importBtn = document.getElementById("lib-import-btn");
  const importInput = document.getElementById("lib-import-input");
  const clearBtn = document.getElementById("lib-clear-btn");

  const newPlForm = document.getElementById("new-playlist-form");
  const plNameInput = document.getElementById("playlist-name-input");
  const closeNewPl = document.getElementById("close-new-playlist");
  const closeAssignPl = document.getElementById("close-assign-playlist");
  const quickCreateFromAssign = document.getElementById("quick-create-from-assign");

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeFilter = chip.dataset.filter || "all";
      renderLibrary();
    });
  });

  addBtn?.addEventListener("click", () => {
    const parentWin = getParentRef();
    const frame = parentWin?.document?.getElementById("page-frame");
    const homeBtn = parentWin?.document?.querySelector('.nav-item[data-page*="/home/"]');
    if (!parentWin || !frame) return;

    const openWhenReady = (attempts = 8) => {
      if (typeof frame.contentWindow?.openAddSongModal === "function") {
        frame.contentWindow.openAddSongModal();
      } else if (attempts > 0) {
        setTimeout(() => openWhenReady(attempts - 1), 80);
      }
    };

    const src = frame.getAttribute("src") || "";
    if (!src.includes("/home/")) {
      parentWin.document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
      homeBtn?.classList.add("active");
      frame.addEventListener("load", () => openWhenReady(8), { once: true });
      frame.src = homeBtn?.dataset.page || "./pages/home/index.html";
    } else {
      openWhenReady(8);
    }
  });

  newPlBtn?.addEventListener("click", () => {
    if (plNameInput) plNameInput.value = "";
    openModal("new-playlist-modal");
    plNameInput?.focus();
  });

  quickCreateFromAssign?.addEventListener("click", () => {
    closeModal("assign-playlist-modal");
    if (plNameInput) plNameInput.value = "";
    openModal("new-playlist-modal");
    plNameInput?.focus();
  });

  closeNewPl?.addEventListener("click", () => closeModal("new-playlist-modal"));
  closeAssignPl?.addEventListener("click", () => closeModal("assign-playlist-modal"));

  document.getElementById("new-playlist-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "new-playlist-modal") closeModal("new-playlist-modal");
  });
  document.getElementById("assign-playlist-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "assign-playlist-modal") closeModal("assign-playlist-modal");
  });

  newPlForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = plNameInput?.value.trim() || "";
    if (!name) return;

    const newPlaylist = {
      id: `pl-${Date.now()}`,
      name,
      trackIds: trackIdToAssign ? [trackIdToAssign] : []
    };
    const updated = [newPlaylist, ...readPlaylists()];
    writeJson(PLAYLISTS_KEY, updated);

    selectedPlaylistId = newPlaylist.id;
    trackIdToAssign = null;
    closeModal("new-playlist-modal");
    setStatus(`Created playlist "${name}".`);
    renderLibrary();
  });

  exportBtn?.addEventListener("click", exportCustomTracks);
  importBtn?.addEventListener("click", () => importInput?.click());
  importInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) importCustomTracks(file);
    importInput.value = "";
  });

  clearBtn?.addEventListener("click", () => {
    writeJson(CUSTOM_TRACKS_KEY, []);
    getParentRef()?.FartifyPlayer?.syncCustomTracks?.([]);
    setStatus("Cleared all custom songs.");
    renderLibrary();
  });

  window.addEventListener("storage", (e) => {
    if (
      e.key === CUSTOM_TRACKS_KEY ||
      e.key === LIKED_TRACKS_KEY ||
      e.key === PLAYLISTS_KEY
    ) {
      renderLibrary();
    }
  });

  renderLibrary();
});
