// Shows the .tip element named by a .has-tip term's aria-describedby.
// Mouse: hover. Keyboard: focus, Escape to close. Touch: tap.
// A tooltip can end with a link: Tab moves from the term to it, then onward.
(function () {
  const GAP = 6;
  let open = null; // { term, tip }
  let hideTimer = null;
  let lastPointer = "mouse";

  function place(term, tip, x) {
    // A term can wrap across lines: use the line fragment under the pointer.
    const rects = Array.from(term.getClientRects());
    const rect = rects.find((r) => x && x.clientY >= r.top - 2 && x.clientY <= r.bottom + 2) || rects[0];
    const box = tip.getBoundingClientRect();
    const viewWidth = document.documentElement.clientWidth;
    const below = rect.bottom + GAP;
    const above = rect.top - GAP - box.height;
    const fitsBelow = below + box.height <= window.innerHeight;
    const top = fitsBelow || above < 0 ? below : above;
    // Too tall for either: sit beside the term, if there is room, not over it.
    const beside = rect.right + GAP;
    const useBeside = !fitsBelow && above < 0 && beside + box.width + GAP <= viewWidth;
    const left = useBeside ? beside : Math.max(GAP, Math.min(rect.left, viewWidth - box.width - GAP));
    tip.style.left = left + "px";
    tip.style.top = Math.max(GAP, Math.min(top, window.innerHeight - box.height - GAP)) + "px";
  }

  function hide() {
    clearTimeout(hideTimer);
    if (open) open.tip.hidden = true;
    open = null;
  }

  // A short delay lets the pointer travel from the term onto the tooltip.
  function hideSoon() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 300);
  }

  function show(term, tip, event) {
    clearTimeout(hideTimer);
    if (open && open.term === term) return;
    hide();
    tip.hidden = false;
    place(term, tip, event);
    open = { term, tip };
  }

  document.addEventListener("pointerdown", (event) => {
    lastPointer = event.pointerType;
    if (open && !open.term.contains(event.target) && !open.tip.contains(event.target)) hide();
  }, true);

  document.querySelectorAll(".has-tip").forEach((term) => {
    const tip = document.getElementById(term.getAttribute("aria-describedby"));
    if (!tip) return;
    const link = tip.querySelector("a");
    // Stay open while focus or the pointer is still on the term or tooltip.
    const focusLeft = (e) => {
      if (e.relatedTarget !== term && !tip.contains(e.relatedTarget) && !tip.matches(":hover")) hideSoon();
    };
    term.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(term, tip, e); });
    term.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideSoon(); });
    tip.addEventListener("pointerenter", () => clearTimeout(hideTimer));
    tip.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideSoon(); });
    term.addEventListener("focus", () => { if (term.matches(":focus-visible") && lastPointer !== "touch") show(term, tip); });
    term.addEventListener("blur", focusLeft);
    tip.addEventListener("focusout", focusLeft);
    term.addEventListener("click", (e) => {
      if (lastPointer === "touch") show(term, tip, e);
    });
    if (!link) return;
    // The tooltip sits elsewhere in the page, so put its link in tab order here.
    term.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || e.shiftKey || tip.hidden) return;
      e.preventDefault();
      link.focus();
    });
    link.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      if (e.shiftKey) e.preventDefault();
      term.focus(); // going forward, the browser then tabs on from the term
    });
  });

  document.addEventListener("keydown", (e) => {
    lastPointer = "keyboard";
    if (e.key !== "Escape" || !open) return;
    if (open.tip.contains(document.activeElement)) open.term.focus();
    hide();
  });
  // Follow the term while scrolling; close once it leaves the screen.
  window.addEventListener("scroll", () => {
    if (!open) return;
    const rect = open.term.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) hide();
    else place(open.term, open.tip);
  }, { passive: true });
  window.addEventListener("resize", hide);
})();
