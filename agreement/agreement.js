const modal = document.getElementById("welcome-modal");
const modalContent = document.querySelector(".modal-content");
const agreeBtn = document.getElementById("agree-btn");
const scrollHint = document.getElementById("scroll-hint");
const STORAGE_KEY = "fartify_terms_accepted";
const NEXT_PAGE = "../player/index.html";
function unlockAgreeButton() {
  agreeBtn.disabled = false;
  if (scrollHint) scrollHint.classList.add("hidden");
}
function checkScrollPosition() {
  const isAtBottom =
    modalContent.scrollTop + modalContent.clientHeight >=
    modalContent.scrollHeight - 2;
  if (isAtBottom) {
    unlockAgreeButton();
  }
}
function openModal() {
  modal.classList.add("active");
  document.body.classList.add("modal-open");
  requestAnimationFrame(checkScrollPosition);
}
modalContent.addEventListener("scroll", checkScrollPosition);
window.addEventListener("DOMContentLoaded", () => {
    const hasAccepted = localStorage.getItem(STORAGE_KEY) === "true";
  if (hasAccepted) {
    window.location.href = NEXT_PAGE;
  } else {
    openModal();
  }
});
agreeBtn.addEventListener("click", () => {
  if (agreeBtn.disabled) return;
  localStorage.setItem(STORAGE_KEY, "true");
  window.location.href = NEXT_PAGE;
});
