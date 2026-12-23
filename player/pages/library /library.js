const input = document.getElementById("upload-input");
const list = document.getElementById("uploaded-list");
input.addEventListener("change", (e) => {
  const files = [...(e.target.files || [])];
  if (!files.length) return;
  window.parent?.FartifyPlayer?.addUploadedFiles(files);
  files.forEach((file) => {
    const row = document.createElement("div");
    row.className = "item";
    row.textContent = file.name.replace(/\.[^/.]+$/, "");
    list.prepend(row);
  });
  input.value = "";
});
