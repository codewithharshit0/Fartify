function getPhotoFallbackUrl(seed = "fartify") {
  const cleanSeed = encodeURIComponent(String(seed || "fartify"));
  return `https://picsum.photos/seed/${cleanSeed}/400/400`;
}

const FARTIFY_DEFAULT_COVER = getPhotoFallbackUrl("fartify-default");

function attachCoverFallback(imgEl, url, seed = "") {
  if (!imgEl) return;
  const fallbackSrc = getPhotoFallbackUrl(seed || "fartify-default");
  imgEl.onerror = () => {
    imgEl.onerror = null;
    imgEl.src = fallbackSrc;
  };
  imgEl.src = url && url.trim() ? url.trim() : fallbackSrc;
}

function applyLogoFavicon(buttonEl, faviconPath = "../favicon.png", fallbackText = "f") {
  if (!buttonEl) return;

  const img = document.createElement("img");
  img.src = faviconPath;
  img.alt = "Fartify";
  img.className = "logo-img";

  img.onerror = () => {
    img.onerror = null;
    buttonEl.textContent = fallbackText;
  };

  buttonEl.textContent = "";
  buttonEl.appendChild(img);
}

window.FARTIFY_DEFAULT_COVER = FARTIFY_DEFAULT_COVER;
window.getPhotoFallbackUrl = getPhotoFallbackUrl;
window.attachCoverFallback = attachCoverFallback;
window.applyLogoFavicon = applyLogoFavicon;

document.addEventListener("DOMContentLoaded", () => {
  const logoBtn = document.getElementById("logo-btn");
  if (logoBtn) {
    applyLogoFavicon(logoBtn, "../favicon.png", "f");
  }
});
