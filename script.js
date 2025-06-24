// ImgEditPro - Editor Logic
// Crafted by Sai Thirmal with care and a touch of creativity!

window.onload = () => {
  // -- DOM SELECTIONS --
  const params = new URLSearchParams(window.location.search);
  const imgSrc = params.get("img");
  const mainImg = document.getElementById("main-img");
  const textOverlay = document.getElementById("text-overlay");
  const fontSelect = document.getElementById("font-select");
  const fontSizeSelect = document.getElementById("font-size-select");
  const fontColorSelect = document.getElementById("font-color-select");
  const printBtn = document.getElementById("print-btn");
  const saveBtn = document.getElementById("save-btn");
  const compressBtn = document.getElementById("compress-btn");
  const compressQuality = document.getElementById("compress-quality");

  // Set the image
  mainImg.src = imgSrc || "";

  // --- Restore saved state (if any) ---
  let savedFont = localStorage.getItem("imgeditpro_font") || "'Poppins', sans-serif";
  let savedFontSize = localStorage.getItem("imgeditpro_fontsize") || "2.5rem";
  let savedFontColor = localStorage.getItem("imgeditpro_fontcolor") || "#ffffff";
  let savedText = localStorage.getItem("imgeditpro_text") || "Your Text Here";
  let savedPosition = JSON.parse(localStorage.getItem("imgeditpro_textpos") || null);

  fontSelect.value = savedFont;
  fontSizeSelect.value = savedFontSize;
  fontColorSelect.value = savedFontColor;
  textOverlay.innerText = savedText;

  textOverlay.style.fontFamily = savedFont;
  textOverlay.style.fontSize = savedFontSize;
  textOverlay.style.color = savedFontColor;

  // Restore draggable position if saved
  if (savedPosition) {
    textOverlay.style.left = savedPosition.left;
    textOverlay.style.top = savedPosition.top;
    textOverlay.style.transform = "translate(0, 0)";
  }

  // Make overlay editable on double-click
  textOverlay.addEventListener("dblclick", () => {
    textOverlay.contentEditable = "true";
    textOverlay.focus();
    textOverlay.classList.add("editing");
  });
  textOverlay.addEventListener("blur", () => {
    textOverlay.contentEditable = "false";
    textOverlay.classList.remove("editing");
    localStorage.setItem("imgeditpro_text", textOverlay.innerText);
  });

  // Save on input
  textOverlay.addEventListener("input", () => {
    localStorage.setItem("imgeditpro_text", textOverlay.innerText);
  });

  // Font controls
  fontSelect.addEventListener("change", (e) => {
    textOverlay.style.fontFamily = e.target.value;
    localStorage.setItem("imgeditpro_font", e.target.value);
  });
  fontSizeSelect.addEventListener("change", (e) => {
    textOverlay.style.fontSize = e.target.value;
    localStorage.setItem("imgeditpro_fontsize", e.target.value);
  });
  fontColorSelect.addEventListener("change", (e) => {
    textOverlay.style.color = e.target.value;
    localStorage.setItem("imgeditpro_fontcolor", e.target.value);
  });

  // Drag and drop text overlay
  let isDragging = false, offsetX, offsetY;
  textOverlay.addEventListener("mousedown", (e) => {
    if (textOverlay.contentEditable === "true") return; // Don't drag when editing
    isDragging = true;
    let rect = textOverlay.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    document.body.style.userSelect = "none";
  });
  document.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    const containerRect = mainImg.getBoundingClientRect();
    let x = e.clientX - containerRect.left - offsetX;
    let y = e.clientY - containerRect.top - offsetY;
    // Clamp within image bounds
    x = Math.max(0, Math.min(x, containerRect.width - textOverlay.offsetWidth));
    y = Math.max(0, Math.min(y, containerRect.height - textOverlay.offsetHeight));
    textOverlay.style.left = x + "px";
    textOverlay.style.top = y + "px";
    textOverlay.style.transform = "translate(0, 0)";
  });
  document.addEventListener("mouseup", () => {
    if (isDragging) {
      isDragging = false;
      localStorage.setItem("imgeditpro_textpos", JSON.stringify({
        left: textOverlay.style.left,
        top: textOverlay.style.top
      }));
      document.body.style.userSelect = "";
    }
  });
  textOverlay.ondragstart = () => false;

  // Save image (merge text & image, preserve aspect)
  saveBtn.addEventListener("click", async () => {
    await ensureImageLoaded(mainImg);
    const combined = mergeImageAndText(mainImg, textOverlay);
    combined.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = "edited-image.jpg";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }, "image/jpeg", 0.92);
  });

  // COMPRESS image (merge text & image, preserve aspect, user-selected compression)
  compressBtn.addEventListener("click", async () => {
    await ensureImageLoaded(mainImg);
    const combined = mergeImageAndText(mainImg, textOverlay);

    // Get user-selected quality
    const quality = parseFloat(compressQuality.value);

    combined.toBlob((blob) => {
      const sizeKB = (blob.size / 1024).toFixed(2);
      alert(`Compressed image size: ${sizeKB} KB (quality: ${quality})`);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = "compressed-image.jpg";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }, "image/jpeg", quality);
  });

  // Print with orientation-aware CSS and full coverage
  printBtn.addEventListener("click", async () => {
    await ensureImageLoaded(mainImg);
    setPrintOrientation(mainImg);
    window.print();
  });

  // ---- Helper functions ----

  function ensureImageLoaded(img) {
    return new Promise((resolve) => {
      if (img.complete) resolve();
      img.onload = () => resolve();
    });
  }

  function mergeImageAndText(img, overlay) {
    // Compute text's (x, y) relative to image
    const imgRect = img.getBoundingClientRect();
    const overlayRect = overlay.getBoundingClientRect();
    const scaleX = img.naturalWidth / imgRect.width;
    const scaleY = img.naturalHeight / imgRect.height;
    const x = (overlayRect.left - imgRect.left) * scaleX;
    const y = (overlayRect.top - imgRect.top) * scaleY;

    // Setup canvas
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");

    // Draw image
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Draw text
    ctx.font = `${parseFloat(getComputedStyle(overlay).fontSize) * scaleY}px ${getComputedStyle(overlay).fontFamily}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = overlay.style.color || "#fff";
    ctx.shadowColor = "rgba(0,0,0,0.75)";
    ctx.shadowBlur = 8;
    ctx.globalAlpha = 1;
    ctx.fillText(overlay.innerText, x, y);

    return canvas;
  }

  function setPrintOrientation(img) {
    // Remove previous orientation style
    let printStyle = document.getElementById("dynamic-print-orientation");
    if (printStyle) printStyle.remove();
    const style = document.createElement('style');
    style.id = "dynamic-print-orientation";
    let orientation = img.naturalWidth > img.naturalHeight ? "landscape" : "portrait";
    style.innerHTML = `
      @media print {
        @page { size: ${orientation}; }
      }
    `;
    document.head.appendChild(style);
  }
};