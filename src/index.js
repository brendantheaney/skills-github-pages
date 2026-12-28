// Pads each image so its height is a whole number of text lines, which keeps
// the page on the monospace grid.
function alignImages() {
  const probe = document.createElement("div");
  probe.style.cssText = "position: fixed; height: var(--line-height)";
  document.body.append(probe);
  const line = probe.getBoundingClientRect().height;
  probe.remove();

  for (const img of document.images) {
    const { width } = img.getBoundingClientRect();
    if (img.naturalWidth > 0) {
      const height = (width * img.naturalHeight) / img.naturalWidth;
      img.style.height = "";
      img.style.paddingBottom = `${line - (height % line)}px`;
      continue;
    }
    // Not loaded yet, or broken: align it if it arrives, reserve space if it failed
    img.addEventListener("load", alignImages, { once: true });
    if (img.complete) {
      img.style.height = `${Math.round(width / 2 / line) * line}px`;
    }
  }
}

alignImages();
window.addEventListener("load", alignImages);
window.addEventListener("resize", alignImages);
