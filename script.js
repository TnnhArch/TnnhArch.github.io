(function () {
  const TOTAL_PAGES = 50;
  const PAGE_ASPECT = 841.92 / 595.2; // A4 Landscape (~1.4145)

  // State
  let pageFlip = null;
  let currentPageIndex = 0;
  let isSingleMode = window.innerWidth < 720;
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
  const yearEl = document.getElementById("year");

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  if (pageTotal) pageTotal.textContent = String(TOTAL_PAGES);

  // Global Site Dark / Light Mode Toggle
  const themeModeDark = document.getElementById("themeModeDark");
  const themeModeLight = document.getElementById("themeModeLight");
  function applySiteTheme(mode) {
    const isLight = mode === "light";
    document.body.classList.toggle("theme-light", isLight);
    if (themeModeDark) themeModeDark.classList.toggle("active", !isLight);
    if (themeModeLight) themeModeLight.classList.toggle("active", isLight);
    try {
      localStorage.setItem("site-theme", isLight ? "light" : "dark");
    } catch (_) {}
  }
  try {
    const saved = localStorage.getItem("site-theme");
    if (saved === "light" || saved === "dark") applySiteTheme(saved);
  } catch (_) {}
  if (themeModeDark) {
    themeModeDark.addEventListener("click", function () { applySiteTheme("dark"); });
  }
  if (themeModeLight) {
    themeModeLight.addEventListener("click", function () { applySiteTheme("light"); });
  }

  // ZHA-Style TNNH Intro Splash
  const introSplash = document.getElementById("introSplash");
  if (introSplash) {
    let dismissed = false;
    function dismissIntro() {
      if (dismissed) return;
      dismissed = true;
      introSplash.classList.add("is-hidden");
      setTimeout(function () {
        if (introSplash && introSplash.parentNode) {
          introSplash.parentNode.removeChild(introSplash);
        }
      }, 550);
    }
    setTimeout(dismissIntro, 3650);
    introSplash.addEventListener("click", dismissIntro);
  }

  // Live 3D Parametric Architectural Pendant Wave (Vibia Algorithm-inspired)
  const pCanvas = document.getElementById("parametricCanvas");
  if (pCanvas) {
    const ctx = pCanvas.getContext("2d");
    const COLS = 20;
    const ROWS = 9;
    let cw = 0;
    let ch = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animId = null;
    let isHeroVisible = true;
    let pointerX = 0;
    let pointerY = 0;
    let pointerActive = false;

    function resizeParametric() {
      const rect = pCanvas.getBoundingClientRect();
      cw = Math.max(100, rect.width);
      ch = Math.max(100, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      pCanvas.width = Math.floor(cw * dpr);
      pCanvas.height = Math.floor(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeParametric();
    window.addEventListener("resize", resizeParametric);

    const heroSec = document.getElementById("hero");
    if (heroSec) {
      heroSec.addEventListener("mousemove", function (e) {
        const rect = pCanvas.getBoundingClientRect();
        pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        pointerActive = true;
      });
      heroSec.addEventListener("mouseleave", function () {
        pointerActive = false;
      });
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(function (entries) {
          isHeroVisible = entries[0].isIntersecting;
        }, { threshold: 0.05 });
        io.observe(heroSec);
      }
    }

    function project3D(nx, nz, ny) {
      // Subtle architectural 3/4 perspective projection
      const yaw = -0.34;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const rx = nx * cosY - nz * sinY;
      const rz = nx * sinY + nz * cosY;

      const persp = 2.65 / (2.65 + rz * 0.72);
      const sx = cw * 0.52 + rx * cw * 0.44 * persp;
      const sy = ch * 0.20 + ny * ch * 0.62 * persp + rz * ch * 0.11;
      return { x: sx, y: sy, scale: persp, depth: rz };
    }

    function renderParametric(now) {
      animId = requestAnimationFrame(renderParametric);
      if (!isHeroVisible || cw < 10) return;

      const t = now * 0.00055;
      const isLight = document.body.classList.contains("theme-light");
      const rgb = isLight ? "15, 18, 24" : "255, 255, 255";

      ctx.clearRect(0, 0, cw, ch);

      // Smoothly morph between Wave -> Radial Oculus -> Sculptural Sweep
      const morph = (Math.sin(t * 0.42) + 1) * 0.5;
      const ceilingPts = [];
      const nodes = [];

      for (let r = 0; r < ROWS; r++) {
        const nz = (r / (ROWS - 1)) * 2 - 1;
        const rowCeil = [];
        for (let c = 0; c < COLS; c++) {
          const nx = (c / (COLS - 1)) * 2 - 1;

          // Pattern A: Flowing architectural sine wave
          const waveA =
            0.52 +
            0.24 * Math.sin(nx * 2.5 - t * 1.45 + nz * 0.9) +
            0.14 * Math.cos(nz * 2.2 + t * 0.95);

          // Pattern B: Radial parametric oculus (like Vibia Algorithm dome/ring)
          const dist = Math.sqrt(nx * nx * 1.05 + nz * nz * 1.15);
          const waveB =
            0.34 +
            0.48 * Math.pow(Math.min(1, dist), 1.35) +
            0.12 * Math.sin(dist * 4.2 - t * 1.6);

          let drop = waveA * (1 - morph) + waveB * morph;

          // Subtle mouse attractor ripple
          if (pointerActive) {
            const dx = nx - pointerX * 0.9;
            const dy = nz - pointerY * 0.9;
            const md = Math.sqrt(dx * dx + dy * dy);
            drop += Math.exp(-md * md * 2.8) * 0.22;
          }

          drop = Math.max(0.16, Math.min(1.06, drop));

          const top = project3D(nx, nz, 0);
          const bot = project3D(nx, nz, drop);
          rowCeil.push(top);
          nodes.push({ top: top, bot: bot, depth: bot.depth, scale: bot.scale });
        }
        ceilingPts.push(rowCeil);
      }

      // 1. Minimal Architectural Ceiling Lattice
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = `rgba(${rgb}, ${isLight ? 0.18 : 0.13})`;
      ctx.beginPath();
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS - 1; c++) {
          ctx.moveTo(ceilingPts[r][c].x, ceilingPts[r][c].y);
          ctx.lineTo(ceilingPts[r][c + 1].x, ceilingPts[r][c + 1].y);
        }
      }
      for (let c = 0; c < COLS; c += 2) {
        for (let r = 0; r < ROWS - 1; r++) {
          ctx.moveTo(ceilingPts[r][c].x, ceilingPts[r][c].y);
          ctx.lineTo(ceilingPts[r + 1][c].x, ceilingPts[r + 1][c].y);
        }
      }
      ctx.stroke();

      // 2. Sort back-to-front by depth for true 3D layering
      nodes.sort(function (a, b) { return b.depth - a.depth; });

      // 3. Draw vertical suspension wires + crisp parametric nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const depthAlpha = Math.max(0.22, Math.min(1, 0.62 - n.depth * 0.34));

        // Vertical hairline wire
        ctx.beginPath();
        ctx.moveTo(n.top.x, n.top.y);
        ctx.lineTo(n.bot.x, n.bot.y);
        ctx.lineWidth = 0.75 * n.scale;
        ctx.strokeStyle = `rgba(${rgb}, ${(depthAlpha * (isLight ? 0.36 : 0.28)).toFixed(3)})`;
        ctx.stroke();

        // Spherical pendant node
        const radius = Math.max(1.5, 2.75 * n.scale);
        ctx.beginPath();
        ctx.arc(n.bot.x, n.bot.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${(depthAlpha * (isLight ? 0.92 : 0.95)).toFixed(3)})`;
        ctx.fill();
      }
    }

    animId = requestAnimationFrame(renderParametric);
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function pageImageUrl(pageNumber) {
    return `assets/portfolio/pages/page-${pad2(pageNumber)}.jpg`;
  }

  function thumbImageUrl(pageNumber) {
    return `assets/portfolio/thumbs/thumb-${pad2(pageNumber)}.jpg`;
  }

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
    } catch (_) {}
  }

  function computePageDimensions() {
    const padX = window.innerWidth < 860 ? 12 : 20;
    const padY = 96;
    const availW = Math.max(300, stageViewport.clientWidth - padX);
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
      pageW = availW / 2;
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

    const dims = computePageDimensions();
    const totalBookW = isSingleMode ? dims.width : dims.width * 2;
    flipbookHost.style.width = totalBookW + "px";
    flipbookHost.style.height = dims.height + "px";

    flipbookHost.innerHTML = '<div id="flipbook"></div>';
    const bookEl = document.getElementById("flipbook");
    bookEl.style.width = totalBookW + "px";
    bookEl.style.height = dims.height + "px";

    const frag = document.createDocumentFragment();
    for (let i = 1; i <= TOTAL_PAGES; i++) {
      const pageDiv = document.createElement("div");
      const isCover = i === 1 || i === TOTAL_PAGES;
      pageDiv.className = "book-page" + (isCover ? " cover-page" : "");
      pageDiv.setAttribute("data-density", isCover ? "hard" : "soft");

      const img = document.createElement("img");
      img.alt = `Portfolio Page ${i}`;
      img.decoding = "async";
      img.loading = i <= 6 || Math.abs(i - 1 - startIndex) <= 4 ? "eager" : "lazy";
      img.src = pageImageUrl(i);
      pageDiv.appendChild(img);
      frag.appendChild(pageDiv);
    }
    bookEl.appendChild(frag);

    layoutLabel.textContent = isSingleMode ? "1-Page" : "Spread";

    pageFlip = new window.St.PageFlip(bookEl, {
      width: dims.width,
      height: dims.height,
      size: "fixed",
      minWidth: dims.width,
      maxWidth: dims.width,
      minHeight: dims.height,
      maxHeight: dims.height,
      autoSize: false,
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
  }

  function syncControls() {
    const pageNum = currentPageIndex + 1;
    pageInput.value = String(pageNum);
    pageSlider.value = String(pageNum);
    if (sidePrev) sidePrev.disabled = currentPageIndex <= 0;
    if (sideNext) sideNext.disabled = currentPageIndex >= TOTAL_PAGES - 1;

    if (flipbookHost) {
      if (!isSingleMode) {
        if (currentPageIndex === 0) {
          flipbookHost.style.transform = "translateX(-25%)";
        } else if (currentPageIndex >= TOTAL_PAGES - 1) {
          flipbookHost.style.transform = "translateX(25%)";
        } else {
          flipbookHost.style.transform = "translateX(0)";
        }
      } else {
        flipbookHost.style.transform = "translateX(0)";
      }
    }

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

  // Thumbnails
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
  if (sidePrev) sidePrev.addEventListener("click", function () { if (pageFlip) pageFlip.flipPrev(); });
  if (sideNext) sideNext.addEventListener("click", function () { if (pageFlip) pageFlip.flipNext(); });
  btnPrev.addEventListener("click", function () { if (pageFlip) pageFlip.flipPrev(); });
  btnNext.addEventListener("click", function () { if (pageFlip) pageFlip.flipNext(); });
  btnFirst.addEventListener("click", function () { goToPage(1); });
  btnLast.addEventListener("click", function () { goToPage(TOTAL_PAGES); });

  pageSlider.addEventListener("input", function () { pageInput.value = pageSlider.value; });
  pageSlider.addEventListener("change", function () { goToPage(pageSlider.value); });
  pageInput.addEventListener("change", function () { goToPage(pageInput.value); });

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

  window.addEventListener("keydown", function (e) {
    if (document.activeElement === pageInput) return;
    if (e.key === "ArrowRight") {
      if (pageFlip) pageFlip.flipNext();
    } else if (e.key === "ArrowLeft") {
      if (pageFlip) pageFlip.flipPrev();
    } else if (e.key === "Escape") {
      toggleThumbs(false);
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      setZoom(1);
      buildFlipbook(currentPageIndex);
    }, 220);
  });

  // Scroll-spy active nav link
  const navLinks = document.querySelectorAll(".nav-link");
  const sections = document.querySelectorAll("main section[id]");

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("id");
            navLinks.forEach(function (link) {
              link.classList.toggle("active", link.getAttribute("data-section") === id);
            });
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );
    sections.forEach(function (sec) { observer.observe(sec); });
  }

  if (printCvBtn) {
    printCvBtn.addEventListener("click", function () { window.print(); });
  }

  // =========================================================
  // pyBIM TOOL CATALOG (Dynamic from assets/pybim/tools.json)
  // =========================================================
  const pybimCatalogEl = document.getElementById("pybimCatalog");
  const pybimFilterBar = document.getElementById("pybimFilterBar");
  const pybimSearch = document.getElementById("pybimSearch");
  const pybimTotalToolsEl = document.getElementById("pybimTotalTools");
  const pybimTotalPanelsEl = document.getElementById("pybimTotalPanels");

  const PANEL_COLORS = {
    manage: "#ef4444",
    inquiry: "#facc15",
    library: "#84cc16",
    architecture: "#14b8a6",
    landscape: "#ec4899",
    "annotation-data": "#2563eb",
    drawing: "#9333ea",
    "point-cloud": "#f97316",
    design: "#0ea5e9",
  };

  let pybimData = null;
  let activePanelFilter = "all";
  let searchQuery = "";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderPybimFilters() {
    if (!pybimData || !pybimFilterBar) return;
    let html = `<button type="button" class="filter-pill ${activePanelFilter === "all" ? "active" : ""}" data-panel="all">
      <span>All</span><span class="pill-count">${pybimData.totalTools}</span>
    </button>`;

    pybimData.panels.forEach(function (panel) {
      const color = PANEL_COLORS[panel.id] || "#9ca3af";
      const isActive = activePanelFilter === panel.id;
      html += `<button type="button" class="filter-pill ${isActive ? "active" : ""}" data-panel="${escapeHtml(panel.id)}">
        <span class="pill-dot" style="background:${color}"></span>
        <span>${escapeHtml(panel.title)}</span>
        <span class="pill-count">${panel.tools.length}</span>
      </button>`;
    });

    pybimFilterBar.innerHTML = html;
    pybimFilterBar.querySelectorAll(".filter-pill").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activePanelFilter = btn.getAttribute("data-panel");
        renderPybimFilters();
        renderPybimCatalog();
      });
    });
  }

  function renderPybimCatalog() {
    if (!pybimData || !pybimCatalogEl) return;
    const q = searchQuery.trim().toLowerCase();
    const groups = [];

    pybimData.panels.forEach(function (panel) {
      if (activePanelFilter !== "all" && panel.id !== activePanelFilter) return;
      const filteredTools = panel.tools.filter(function (tool) {
        if (!q) return true;
        return (
          tool.name.toLowerCase().includes(q) ||
          tool.desc.toLowerCase().includes(q) ||
          panel.title.toLowerCase().includes(q)
        );
      });
      if (filteredTools.length === 0) return;

      const color = PANEL_COLORS[panel.id] || "#9ca3af";
      const cardsHtml = filteredTools
        .map(function (tool) {
          const iconTag = tool.icon
            ? `<img class="pybim-tool-icon" src="assets/pybim/img/${encodeURIComponent(tool.icon)}" alt="" loading="lazy" />`
            : "";
          return `<div class="pybim-tool-card">
            ${iconTag}
            <div class="pybim-tool-text">
              <strong>${escapeHtml(tool.name)}</strong>
              <small>${escapeHtml(tool.desc)}</small>
            </div>
          </div>`;
        })
        .join("");

      groups.push(`<div class="pybim-panel-group">
        <div class="pybim-panel-header">
          <div class="pybim-panel-title-wrap">
            <span class="panel-color-bar" style="background:${color}"></span>
            <h3>${escapeHtml(panel.title)}</h3>
          </div>
          <span class="pybim-panel-count">${filteredTools.length} tools</span>
        </div>
        <p class="pybim-panel-info">${escapeHtml(panel.info)}</p>
        <div class="pybim-tool-grid">${cardsHtml}</div>
      </div>`);
    });

    pybimCatalogEl.innerHTML =
      groups.length > 0
        ? groups.join("")
        : `<div class="pybim-empty">No pyBIM tools match "${escapeHtml(searchQuery)}".</div>`;
  }

  function loadPybimCatalog() {
    if (!pybimCatalogEl) return;
    fetch("assets/pybim/tools.json")
      .then(function (res) { return res.json(); })
      .then(function (data) {
        pybimData = data;
        if (pybimTotalToolsEl) pybimTotalToolsEl.textContent = String(data.totalTools);
        if (pybimTotalPanelsEl) pybimTotalPanelsEl.textContent = String(data.totalPanels);
        renderPybimFilters();
        renderPybimCatalog();
      })
      .catch(function () {
        pybimCatalogEl.innerHTML = '<div class="pybim-empty">Unable to load pyBIM tool catalog.</div>';
      });
  }

  if (pybimSearch) {
    pybimSearch.addEventListener("input", function () {
      searchQuery = pybimSearch.value;
      renderPybimCatalog();
    });
  }

  // Init
  buildThumbnails();
  buildFlipbook(0);
  loadPybimCatalog();
})();
