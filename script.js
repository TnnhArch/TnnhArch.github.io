(function () {
  const TOTAL_PAGES = 50;
  const PAGE_ASPECT = 841.92 / 595.2; // A4 Landscape (~1.4145)

  // State
  let pageFlip = null;
  let currentPageIndex = 0; // 0-based
  let isSingleMode = window.innerWidth < 860;
  let zoomLevel = 1;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let soundEnabled = true;
  let audioCtx = null;

  // Elements
  const viewerShell = document.getElementById("viewerShell");
  const stageViewport = document.getElementById("stageViewport");
  const zoomLayer = document.getElementById("zoomLayer");
  const flipbookHost = document.getElementById("flipbookHost");
  const loadingOverlay = document.getElementById("loadingOverlay");
  const hintToast = document.getElementById("hintToast");

  const sidePrev = document.getElementById("sidePrev");
  const sideNext = document.getElementById("sideNext");
  const btnFirst = document.getElementById("btnFirst");
  const btnPrev = document.getElementById("btnPrev");
  const btnNext = document.getElementById("btnNext");
  const btnLast = document.getElementById("btnLast");
  const pageInput = document.getElementById("pageInput");
  const pageSlider = document.getElementById("pageSlider");
  const pageTotal = document.getElementById("pageTotal");

  const btnZoomIn = document.getElementById("btnZoomIn");
  const btnZoomOut = document.getElementById("btnZoomOut");
  const btnZoomReset = document.getElementById("btnZoomReset");
  const zoomLabel = document.getElementById("zoomLabel");

  const btnLayout = document.getElementById("btnLayout");
  const layoutLabel = document.getElementById("layoutLabel");
  const btnThumbs = document.getElementById("btnThumbs");
  const thumbDrawer = document.getElementById("thumbDrawer");
  const closeThumbs = document.getElementById("closeThumbs");
  const thumbGrid = document.getElementById("thumbGrid");
  const btnSound = document.getElementById("btnSound");
  const btnFullscreen = document.getElementById("btnFullscreen");
  const printCvBtn = document.getElementById("printCvBtn");

  if (pageTotal) pageTotal.textContent = String(TOTAL_PAGES);

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function pageImageUrl(pageNumber) {
    return `assets/portfolio/pages/page-${pad2(pageNumber)}.jpg`;
  }

  function thumbImageUrl(pageNumber) {
    return `assets/portfolio/thumbs/thumb-${pad2(pageNumber)}.jpg`;
  }

  // Soft synthesized paper-flip sound (no external audio needed)
  function playFlipSound() {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      const duration = 0.11;
      const bufferSize = Math.floor(audioCtx.sampleRate * duration);
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const t = i / bufferSize;
        const env = Math.sin(t * Math.PI) * (1 - t * 0.4);
        data[i] = (Math.random() * 2 - 1) * env * 0.12;
      }
      const source = audioCtx.createBufferSource();
      source.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1400, audioCtx.currentTime);
      filter.Q.setValueAtTime(0.9, audioCtx.currentTime);

      source.connect(filter);
      filter.connect(audioCtx.destination);
      source.start();
    } catch (_) {
      // Ignore audio errors
    }
  }

  function computePageDimensions() {
    const padX = window.innerWidth < 860 ? 28 : 148;
    const padY = 128;
    const availW = Math.max(280, stageViewport.clientWidth - padX);
    const availH = Math.max(220, stageViewport.clientHeight - padY);

    let pageW;
    let pageH;

    if (isSingleMode) {
      pageW = availW;
      pageH = pageW / PAGE_ASPECT;
      if (pageH > availH) {
        pageH = availH;
        pageW = pageH * PAGE_ASPECT;
      }
    } else {
      // Two pages side-by-side in spread mode
      const maxSpreadW = availW;
      pageW = maxSpreadW / 2;
      pageH = pageW / PAGE_ASPECT;
      if (pageH > availH) {
        pageH = availH;
        pageW = pageH * PAGE_ASPECT;
      }
    }

    return {
      width: Math.floor(pageW),
      height: Math.floor(pageH),
    };
  }

  function buildFlipbook(startIndex) {
    if (pageFlip) {
      try {
        pageFlip.destroy();
      } catch (_) {}
      pageFlip = null;
    }

    flipbookHost.innerHTML = '<div id="flipbook"></div>';
    const bookEl = document.getElementById("flipbook");

    const frag = document.createDocumentFragment();
    for (let i = 1; i <= TOTAL_PAGES; i++) {
      const pageDiv = document.createElement("div");
      const isCover = i === 1 || i === TOTAL_PAGES;
      pageDiv.className = "book-page" + (isCover ? " cover-page" : "");
      if (isCover) {
        pageDiv.setAttribute("data-density", "hard");
      } else {
        pageDiv.setAttribute("data-density", "soft");
      }

      const img = document.createElement("img");
      img.alt = `Portfolio Page ${i}`;
      img.decoding = "async";
      img.loading = i <= 6 || Math.abs(i - 1 - startIndex) <= 4 ? "eager" : "lazy";
      img.src = pageImageUrl(i);
      pageDiv.appendChild(img);
      frag.appendChild(pageDiv);
    }
    bookEl.appendChild(frag);

    const dims = computePageDimensions();
    layoutLabel.textContent = isSingleMode ? "1-Page" : "Spread";

    pageFlip = new window.St.PageFlip(bookEl, {
      width: dims.width,
      height: dims.height,
      size: "fixed",
      showCover: !isSingleMode,
      usePortrait: isSingleMode,
      maxShadowOpacity: 0.45,
      flippingTime: 680,
      mobileScrollSupport: false,
      swipeDistance: 28,
      clickEventForward: false,
      useMouseEvents: true,
      startPage: startIndex,
      drawShadow: true,
    });

    pageFlip.loadFromHTML(bookEl.querySelectorAll(".book-page"));

    pageFlip.on("flip", function (e) {
      currentPageIndex = e.data;
      playFlipSound();
      syncControls();
    });

    currentPageIndex = startIndex;
    syncControls();

    setTimeout(function () {
      loadingOverlay.classList.add("hidden");
    }, 220);

    setTimeout(function () {
      if (hintToast) hintToast.classList.add("fade-out");
    }, 4500);
  }

  function syncControls() {
    const pageNum = currentPageIndex + 1;
    pageInput.value = String(pageNum);
    pageSlider.value = String(pageNum);
    sidePrev.disabled = currentPageIndex <= 0;
    sideNext.disabled = currentPageIndex >= TOTAL_PAGES - 1;

    // Highlight active thumbnail
    const cards = thumbGrid.querySelectorAll(".thumb-card");
    cards.forEach(function (card, idx) {
      card.classList.toggle("current", idx === currentPageIndex);
    });
  }

  function goToPage(pageNumber) {
    const clamped = Math.max(1, Math.min(TOTAL_PAGES, Number(pageNumber) || 1));
    if (pageFlip) {
      pageFlip.turnToPage(clamped - 1);
      currentPageIndex = clamped - 1;
      syncControls();
    }
  }

  // Zoom & Pan
  function applyZoom() {
    zoomLayer.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
    zoomLabel.textContent = `${Math.round(zoomLevel * 100)}%`;
    stageViewport.classList.toggle("is-zoomed", zoomLevel > 1);
    if (zoomLevel <= 1) {
      panX = 0;
      panY = 0;
      zoomLayer.style.transform = "translate(0px, 0px) scale(1)";
    }
  }

  function setZoom(next) {
    zoomLevel = Math.max(1, Math.min(2.6, Number(next.toFixed(2))));
    if (zoomLevel === 1) {
      panX = 0;
      panY = 0;
    }
    applyZoom();
  }

  stageViewport.addEventListener("mousedown", function (e) {
    if (zoomLevel <= 1) return;
    isDragging = true;
    dragStartX = e.clientX - panX;
    dragStartY = e.clientY - panY;
    stageViewport.classList.add("is-dragging");
  });

  window.addEventListener("mousemove", function (e) {
    if (!isDragging) return;
    panX = e.clientX - dragStartX;
    panY = e.clientY - dragStartY;
    applyZoom();
  });

  window.addEventListener("mouseup", function () {
    if (!isDragging) return;
    isDragging = false;
    stageViewport.classList.remove("is-dragging");
  });

  stageViewport.addEventListener(
    "wheel",
    function (e) {
      if (e.ctrlKey || zoomLevel > 1) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.2 : -0.2;
        setZoom(zoomLevel + delta);
      }
    },
    { passive: false }
  );

  // Build Thumbnail Overview
  function buildThumbnails() {
    const frag = document.createDocumentFragment();
    for (let i = 1; i <= TOTAL_PAGES; i++) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "thumb-card" + (i === 1 ? " current" : "");
      card.innerHTML = `
        <img src="${thumbImageUrl(i)}" alt="Page ${i}" loading="lazy" />
        <div class="thumb-card-label">
          <span>Page ${pad2(i)}</span>
          <span>${i === 1 ? "Cover" : i === TOTAL_PAGES ? "Back" : ""}</span>
        </div>
      `;
      card.addEventListener("click", function () {
        goToPage(i);
        toggleThumbs(false);
      });
      frag.appendChild(card);
    }
    thumbGrid.appendChild(frag);
  }

  function toggleThumbs(forceState) {
    const open = typeof forceState === "boolean" ? forceState : !thumbDrawer.classList.contains("open");
    thumbDrawer.classList.toggle("open", open);
    thumbDrawer.setAttribute("aria-hidden", String(!open));
    btnThumbs.classList.toggle("active", open);
  }

  // Controls
  sidePrev.addEventListener("click", function () { if (pageFlip) pageFlip.flipPrev(); });
  sideNext.addEventListener("click", function () { if (pageFlip) pageFlip.flipNext(); });
  btnPrev.addEventListener("click", function () { if (pageFlip) pageFlip.flipPrev(); });
  btnNext.addEventListener("click", function () { if (pageFlip) pageFlip.flipNext(); });
  btnFirst.addEventListener("click", function () { goToPage(1); });
  btnLast.addEventListener("click", function () { goToPage(TOTAL_PAGES); });

  pageSlider.addEventListener("input", function () {
    pageInput.value = pageSlider.value;
  });
  pageSlider.addEventListener("change", function () {
    goToPage(pageSlider.value);
  });

  pageInput.addEventListener("change", function () {
    goToPage(pageInput.value);
  });

  btnZoomIn.addEventListener("click", function () { setZoom(zoomLevel + 0.35); });
  btnZoomOut.addEventListener("click", function () { setZoom(zoomLevel - 0.35); });
  btnZoomReset.addEventListener("click", function () { setZoom(1); });

  btnLayout.addEventListener("click", function () {
    isSingleMode = !isSingleMode;
    setZoom(1);
    buildFlipbook(currentPageIndex);
  });

  btnThumbs.addEventListener("click", function () { toggleThumbs(); });
  closeThumbs.addEventListener("click", function () { toggleThumbs(false); });

  btnSound.classList.add("active");
  btnSound.addEventListener("click", function () {
    soundEnabled = !soundEnabled;
    btnSound.classList.toggle("active", soundEnabled);
    btnSound.style.opacity = soundEnabled ? "1" : "0.45";
  });

  btnFullscreen.addEventListener("click", function () {
    if (!document.fullscreenElement) {
      viewerShell.requestFullscreen().catch(function () {});
    } else {
      document.exitFullscreen().catch(function () {});
    }
  });

  document.addEventListener("fullscreenchange", function () {
    setTimeout(function () {
      setZoom(1);
      buildFlipbook(currentPageIndex);
    }, 120);
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", function (e) {
    if (document.activeElement === pageInput) return;
    const isPortfolioActive = document.getElementById("tab-portfolio").classList.contains("active");
    if (!isPortfolioActive) return;

    if (e.key === "ArrowRight") {
      if (pageFlip) pageFlip.flipNext();
    } else if (e.key === "ArrowLeft") {
      if (pageFlip) pageFlip.flipPrev();
    } else if (e.key === "Home") {
      goToPage(1);
    } else if (e.key === "End") {
      goToPage(TOTAL_PAGES);
    } else if (e.key === "+" || e.key === "=") {
      setZoom(zoomLevel + 0.35);
    } else if (e.key === "-") {
      setZoom(zoomLevel - 0.35);
    } else if (e.key === "0") {
      setZoom(1);
    } else if (e.key.toLowerCase() === "g") {
      toggleThumbs();
    } else if (e.key === "Escape") {
      toggleThumbs(false);
    } else if (e.key.toLowerCase() === "f") {
      btnFullscreen.click();
    }
  });

  // Responsive rebuild on resize
  let resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (document.getElementById("tab-portfolio").classList.contains("active")) {
        setZoom(1);
        buildFlipbook(currentPageIndex);
      }
    }, 220);
  });

  // Tab switching
  const tabBtns = document.querySelectorAll("[data-tab]");
  const tabPanels = document.querySelectorAll(".tab-panel");

  function switchTab(tabName) {
    tabBtns.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });
    tabPanels.forEach(function (panel) {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    if (tabName === "portfolio") {
      setTimeout(function () {
        if (!pageFlip) {
          buildFlipbook(currentPageIndex);
        }
      }, 60);
    }
  }

  tabBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchTab(btn.getAttribute("data-tab"));
    });
  });

  document.querySelectorAll("[data-tab-link]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      switchTab(el.getAttribute("data-tab-link"));
    });
  });

  if (printCvBtn) {
    printCvBtn.addEventListener("click", function () {
      window.print();
    });
  }

  // Init
  buildThumbnails();
  buildFlipbook(0);
})();
