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

  // Global Site Dark / Light / Color Mode Toggle + Circular Color Swatches
  const themeModeDark = document.getElementById("themeModeDark");
  const themeModeLight = document.getElementById("themeModeLight");
  const themeModeColor = document.getElementById("themeModeColor");
  const colorSwatches = Array.from(document.querySelectorAll(".color-swatch"));

  function applyColorPreset(preset) {
    const valid = ["blueprint", "emerald", "terracotta", "indigo", "sand"];
    const p = valid.indexOf(preset) >= 0 ? preset : "blueprint";
    document.body.setAttribute("data-color-preset", p);
    colorSwatches.forEach(function (sw) {
      sw.classList.toggle("active", sw.getAttribute("data-preset") === p);
    });
    try {
      localStorage.setItem("site-color-preset", p);
    } catch (_) {}
  }

  function applySiteTheme(mode) {
    const isLight = mode === "light";
    const isColor = mode === "color";
    document.body.classList.toggle("theme-light", isLight);
    document.body.classList.toggle("theme-color", isColor);
    if (themeModeDark) themeModeDark.classList.toggle("active", !isLight && !isColor);
    if (themeModeLight) themeModeLight.classList.toggle("active", isLight);
    if (themeModeColor) themeModeColor.classList.toggle("active", isColor);
    try {
      localStorage.setItem("site-theme", isLight ? "light" : (isColor ? "color" : "dark"));
    } catch (_) {}
  }

  try {
    const savedPreset = localStorage.getItem("site-color-preset");
    applyColorPreset(savedPreset || "blueprint");
    const saved = localStorage.getItem("site-theme");
    if (saved === "light" || saved === "dark" || saved === "color") applySiteTheme(saved);
  } catch (_) {
    applyColorPreset("blueprint");
  }

  if (themeModeDark) {
    themeModeDark.addEventListener("click", function () { applySiteTheme("dark"); });
  }
  if (themeModeLight) {
    themeModeLight.addEventListener("click", function () { applySiteTheme("light"); });
  }
  if (themeModeColor) {
    themeModeColor.addEventListener("click", function () { applySiteTheme("color"); });
  }
  colorSwatches.forEach(function (sw) {
    sw.addEventListener("click", function () {
      applyColorPreset(sw.getAttribute("data-preset"));
      applySiteTheme("color");
    });
  });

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

  // Live 4-Mode Architectural & BIM Interactive Hero Showcase
  const pCanvas = document.getElementById("parametricCanvas");
  if (pCanvas) {
    const ctx = pCanvas.getContext("2d");
    const modeButtons = Array.from(document.querySelectorAll(".hero-mode-tab"));
    let activeMode = "tower";
    let cw = 0;
    let ch = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animId = null;
    let isHeroVisible = true;
    let pointerX = 0.55;
    let pointerY = 0.45;
    let pointerActive = false;
    let modeStartTime = performance.now();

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

    modeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const nextMode = btn.getAttribute("data-mode");
        if (!nextMode) return;
        activeMode = nextMode;
        modeStartTime = performance.now();
        modeButtons.forEach(function (b) {
          const isAct = b === btn;
          b.classList.toggle("active", isAct);
          b.setAttribute("aria-selected", isAct ? "true" : "false");
        });
      });
    });

    pCanvas.addEventListener("mousemove", function (e) {
      const rect = pCanvas.getBoundingClientRect();
      pointerX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      pointerY = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      pointerActive = true;
    });
    pCanvas.addEventListener("mouseleave", function () {
      pointerActive = false;
    });
    pCanvas.addEventListener("click", function () {
      if (activeMode === "terminal") {
        modeStartTime = performance.now();
      }
    });

    const heroSec = document.getElementById("hero");
    if (heroSec && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(function (entries) {
        isHeroVisible = entries[0].isIntersecting;
      }, { threshold: 0.05 });
      io.observe(heroSec);
    }

    function getPalette() {
      const isLight = document.body.classList.contains("theme-light");
      const isColor = document.body.classList.contains("theme-color");
      if (isColor) {
        const preset = document.body.getAttribute("data-color-preset") || "blueprint";
        if (preset === "emerald") {
          return {
            ink: "rgba(236, 253, 245, 0.94)",
            mid: "rgba(110, 231, 183, 0.54)",
            faint: "rgba(16, 185, 129, 0.2)",
            fill: "rgba(16, 185, 129, 0.09)",
            card: "#0e2620",
            accent: "#10b981",
            pulse: "#fbbf24"
          };
        }
        if (preset === "terracotta") {
          return {
            ink: "rgba(255, 247, 237, 0.94)",
            mid: "rgba(253, 186, 116, 0.56)",
            faint: "rgba(249, 115, 22, 0.22)",
            fill: "rgba(249, 115, 22, 0.09)",
            card: "#231813",
            accent: "#f97316",
            pulse: "#fcd34d"
          };
        }
        if (preset === "indigo") {
          return {
            ink: "rgba(245, 243, 255, 0.94)",
            mid: "rgba(196, 181, 253, 0.56)",
            faint: "rgba(167, 139, 250, 0.22)",
            fill: "rgba(139, 92, 246, 0.1)",
            card: "#18142e",
            accent: "#a78bfa",
            pulse: "#38bdf8"
          };
        }
        if (preset === "sand") {
          return {
            ink: "rgba(28, 25, 23, 0.92)",
            mid: "rgba(87, 83, 78, 0.52)",
            faint: "rgba(120, 82, 42, 0.18)",
            fill: "rgba(180, 83, 9, 0.06)",
            card: "#fcfaf5",
            accent: "#b45309",
            pulse: "#0f766e"
          };
        }
        return {
          ink: "rgba(224, 242, 254, 0.94)",
          mid: "rgba(125, 211, 252, 0.56)",
          faint: "rgba(56, 189, 248, 0.18)",
          fill: "rgba(14, 165, 233, 0.09)",
          card: "#0f1c31",
          accent: "#38bdf8",
          pulse: "#fbbf24"
        };
      }
      return isLight
        ? {
            ink: "rgba(15, 18, 24, 0.92)",
            mid: "rgba(15, 18, 24, 0.44)",
            faint: "rgba(15, 18, 24, 0.14)",
            fill: "rgba(15, 18, 24, 0.05)",
            card: "#ffffff",
            accent: "#111318",
            pulse: "#2563eb"
          }
        : {
            ink: "rgba(255, 255, 255, 0.92)",
            mid: "rgba(255, 255, 255, 0.42)",
            faint: "rgba(255, 255, 255, 0.13)",
            fill: "rgba(255, 255, 255, 0.05)",
            card: "#111319",
            accent: "#ffffff",
            pulse: "#60a5fa"
          };
    }

    function drawPoly(pts, stroke, fill, lw) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
        else ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw || 1;
        ctx.stroke();
      }
    }

    function isoProj(x, y, z, cx, cy, sc) {
      return [cx + (x - y) * 0.866 * sc, cy + (x + y) * 0.45 * sc - z * sc];
    }

    // MODE 1: Parametric Twist Tower (3D wireframe + structural core + floor plates)
    function drawTwistTower(t, p) {
      const cx = cw * 0.5;
      const cy = ch * 0.53;
      const rotY = pointerActive ? (pointerX - 0.5) * 3.4 : t * 0.42;
      const tilt = pointerActive ? 0.24 + (pointerY - 0.5) * 0.36 : 0.28;
      const floors = 20;
      const towerH = ch * 0.78;
      const rad = Math.min(cw * 0.17, ch * 0.26);

      function proj(x, y, z) {
        const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
        const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
        const y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
        const z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt);
        const f = 460 / (460 + z2);
        return [cx + x1 * f, cy + y2 * f];
      }

      // Subtle base architectural site grid
      ctx.strokeStyle = p.faint;
      ctx.lineWidth = 0.8;
      for (let g = -2; g <= 2; g++) {
        const a = proj(g * rad * 0.85, towerH * 0.5, -rad * 1.7);
        const b = proj(g * rad * 0.85, towerH * 0.5, rad * 1.7);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        const c = proj(-rad * 1.7, towerH * 0.5, g * rad * 0.85);
        const d = proj(rad * 1.7, towerH * 0.5, g * rad * 0.85);
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
      }

      let prevRing = null;
      for (let i = 0; i <= floors; i++) {
        const frac = i / floors;
        const y = towerH * 0.5 - frac * towerH;
        const twist = frac * Math.PI * 0.62;
        const taper = 1 - frac * 0.26;
        const ring = [];
        for (let k = 0; k < 4; k++) {
          const a = twist + (k * Math.PI) / 2 + Math.PI / 4;
          ring.push(proj(Math.cos(a) * rad * taper, y, Math.sin(a) * rad * taper));
        }
        const isMajor = i % 4 === 0 || i === floors;
        drawPoly(ring, isMajor ? p.ink : p.mid, i === floors ? p.fill : null, isMajor ? 1.25 : 0.65);

        if (prevRing) {
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.moveTo(prevRing[k][0], prevRing[k][1]);
            ctx.lineTo(ring[k][0], ring[k][1]);
            ctx.strokeStyle = p.ink;
            ctx.lineWidth = 0.95;
            ctx.stroke();

            // Subtle diagrid cross-bracing every 2nd floor
            if (i % 2 === 0) {
              const nextK = (k + 1) % 4;
              ctx.beginPath();
              ctx.moveTo(prevRing[k][0], prevRing[k][1]);
              ctx.lineTo(ring[nextK][0], ring[nextK][1]);
              ctx.strokeStyle = p.faint;
              ctx.lineWidth = 0.7;
              ctx.stroke();
            }
          }
        }
        prevRing = ring;
      }

      // Central structural core axis
      const cBot = proj(0, towerH * 0.5, 0);
      const cTop = proj(0, -towerH * 0.53, 0);
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(cBot[0], cBot[1]); ctx.lineTo(cTop[0], cTop[1]);
      ctx.strokeStyle = p.mid; ctx.lineWidth = 1; ctx.stroke();
      ctx.setLineDash([]);

      // Minimal architectural elevation tag
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("PARAMETRIC TWIST · 60F · +240.0m", 10, 18);
    }

    // MODE 2: Kinetic Architectural Facade (Al Bahr-inspired responsive louvers)
    function drawKineticFacade(t, p) {
      const cols = cw < 420 ? 8 : 12;
      const rows = 5;
      const padX = cw * 0.06;
      const padY = ch * 0.14;
      const cellW = (cw - padX * 2) / cols;
      const cellH = (ch - padY * 2) / rows;
      const sx = pointerActive ? pointerX * cw : cw * (0.5 + Math.cos(t * 0.85) * 0.36);
      const sy = pointerActive ? pointerY * ch : ch * (0.5 + Math.sin(t * 0.65) * 0.28);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = padX + (c + 0.5) * cellW;
          const cy = padY + (r + 0.5) * cellH;
          const dist = Math.hypot(cx - sx, cy - sy);
          const open = Math.max(0.14, Math.min(0.92, dist / (cw * 0.36)));
          const rx = cellW * 0.44;
          const ry = cellH * 0.44;

          drawPoly(
            [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]],
            p.faint,
            null,
            0.9
          );

          const ix = rx * open;
          const iy = ry * open;
          drawPoly(
            [[cx, cy - iy], [cx + ix, cy], [cx, cy + iy], [cx - ix, cy]],
            p.ink,
            p.fill,
            1.05
          );

          // Inner structural rib
          ctx.beginPath();
          ctx.moveTo(cx, cy - ry); ctx.lineTo(cx, cy - iy);
          ctx.moveTo(cx, cy + ry); ctx.lineTo(cx, cy + iy);
          ctx.strokeStyle = p.faint;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      // Solar attractor reticle
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.strokeStyle = p.pulse;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("KINETIC FACADE · SOLAR RESPONSIVE LOUVERS", 10, 18);
    }

    // MODE 3: Interactive Node Graph (Dynamo / Grasshopper / MCP Pipeline)
    function drawNodeGraph(t, p) {
      const nodes = [
        { x: 0.16, y: 0.33, label: "Point Cloud", sub: "LAS / E57" },
        { x: 0.16, y: 0.72, label: "Revit API", sub: "C# / Python" },
        { x: 0.50, y: 0.52, label: "AI / MCP", sub: "Automation" },
        { x: 0.84, y: 0.33, label: "pyBIM", sub: "96 Tools" },
        { x: 0.84, y: 0.72, label: "BIM Model", sub: "LOD 400" }
      ];
      const edges = [[0, 2], [1, 2], [2, 3], [2, 4], [3, 4]];
      const nw = Math.min(118, cw * 0.24);
      const nh = 44;

      let hovered = -1;
      if (pointerActive) {
        const mx = pointerX * cw;
        const my = pointerY * ch;
        for (let i = 0; i < nodes.length; i++) {
          if (Math.abs(mx - nodes[i].x * cw) < nw * 0.55 && Math.abs(my - nodes[i].y * ch) < nh * 0.65) {
            hovered = i;
            break;
          }
        }
      }

      for (let i = 0; i < edges.length; i++) {
        const a = edges[i][0];
        const b = edges[i][1];
        const na = nodes[a];
        const nb = nodes[b];
        const isVert = Math.abs(na.x - nb.x) < 0.05;
        const x1 = isVert ? na.x * cw : na.x * cw + nw * 0.5;
        const y1 = isVert ? na.y * ch + nh * 0.5 : na.y * ch;
        const x2 = isVert ? nb.x * cw : nb.x * cw - nw * 0.5;
        const y2 = isVert ? nb.y * ch - nh * 0.5 : nb.y * ch;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const active = hovered === a || hovered === b;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        if (isVert) {
          ctx.lineTo(x2, y2);
        } else {
          ctx.bezierCurveTo(mx, y1, mx, y2, x2, y2);
        }
        ctx.strokeStyle = active ? p.pulse : p.mid;
        ctx.lineWidth = active ? 1.8 : 1.1;
        ctx.stroke();

        // Data packet pulse
        const u = (t * 0.42 + i * 0.21) % 1;
        let px, py;
        if (isVert) {
          px = x1 + (x2 - x1) * u;
          py = y1 + (y2 - y1) * u;
        } else {
          const mt = 1 - u;
          px = mt*mt*mt*x1 + 3*mt*mt*u*mx + 3*mt*u*u*mx + u*u*u*x2;
          py = mt*mt*mt*y1 + 3*mt*mt*u*y1 + 3*mt*u*u*y2 + u*u*u*y2;
        }
        ctx.beginPath();
        ctx.arc(px, py, active ? 3.4 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = active ? p.pulse : p.ink;
        ctx.fill();
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const x = n.x * cw - nw * 0.5;
        const y = n.y * ch - nh * 0.5;
        const isH = hovered === i;

        ctx.fillStyle = p.card;
        ctx.strokeStyle = isH ? p.pulse : p.ink;
        ctx.lineWidth = isH ? 1.6 : 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, nw, nh, 7);
        else ctx.rect(x, y, nw, nh);
        ctx.fill();
        ctx.stroke();

        // Port dots
        ctx.beginPath();
        ctx.arc(x, y + nh * 0.5, 2.3, 0, Math.PI * 2);
        ctx.arc(x + nw, y + nh * 0.5, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = isH ? p.pulse : p.mid;
        ctx.fill();

        ctx.fillStyle = p.ink;
        ctx.font = '600 11.5px "Inter", sans-serif';
        ctx.fillText(n.label, x + 10, y + 19);
        ctx.fillStyle = p.mid;
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(n.sub, x + 10, y + 34);
      }

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("BIM AUTOMATION PIPELINE · HOVER NODES", 10, 18);
    }

    // MODE 4: Live pyBIM Terminal + Progressive 3D Auto-Build
    function drawTerminalBuild(t, p) {
      const split = cw * 0.5;
      const phase = (t * 0.62) % 5.2;
      const lines = [
        { cmd: "> pyBIM.create_grids(4, 3)", stat: "OK" },
        { cmd: "> pyBIM.place_columns(12)", stat: "OK" },
        { cmd: "> pyBIM.create_slabs(3)", stat: "OK" },
        { cmd: "> mcp.clash_check()", stat: "0 CLASH" }
      ];

      // Terminal frame
      const tx = 10, ty = 34, tw = split - 18, th = ch - 48;
      ctx.fillStyle = p.fill;
      ctx.strokeStyle = p.faint;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(tx, ty, tw, th, 8);
      else ctx.rect(tx, ty, tw, th);
      ctx.fill();
      ctx.stroke();

      // Terminal header line
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("pyBIM · REVIT MCP CONSOLE", tx + 12, ty + 20);
      ctx.beginPath();
      ctx.moveTo(tx, ty + 30); ctx.lineTo(tx + tw, ty + 30);
      ctx.strokeStyle = p.faint; ctx.stroke();

      ctx.font = '11px "JetBrains Mono", monospace';
      for (let i = 0; i < lines.length; i++) {
        if (phase > i) {
          const isCur = Math.floor(phase) === i;
          const ly = ty + 56 + i * 38;
          ctx.fillStyle = isCur ? p.pulse : p.ink;
          ctx.fillText(lines[i].cmd, tx + 12, ly);
          ctx.fillStyle = isCur ? p.pulse : p.mid;
          ctx.fillText("[" + lines[i].stat + "]", tx + 12, ly + 15);
        }
      }

      // Progressive 3D Isometric Structure on right
      const cx = split + (cw - split) * 0.52;
      const cy = ch * 0.74;
      const sc = Math.min(cw * 0.44, ch) * 0.145;

      // Step 0: Structural Grids
      if (phase > 0.1) {
        ctx.strokeStyle = p.faint;
        ctx.lineWidth = 0.9;
        for (let i = -1.5; i <= 1.51; i += 1) {
          const a = isoProj(i, -1.5, 0, cx, cy, sc);
          const b = isoProj(i, 1.5, 0, cx, cy, sc);
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          const c = isoProj(-1.5, i, 0, cx, cy, sc);
          const d = isoProj(1.5, i, 0, cx, cy, sc);
          ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
        }
      }

      // Step 1: Columns rising
      if (phase > 1.0) {
        const colH = Math.min(1, (phase - 1.0) * 1.4) * 2.3;
        const xs = [-1.2, 0, 1.2];
        const ys = [-1.2, 1.2];
        for (let xi = 0; xi < xs.length; xi++) {
          for (let yi = 0; yi < ys.length; yi++) {
            const bot = isoProj(xs[xi], ys[yi], 0, cx, cy, sc);
            const top = isoProj(xs[xi], ys[yi], colH, cx, cy, sc);
            ctx.beginPath(); ctx.moveTo(bot[0], bot[1]); ctx.lineTo(top[0], top[1]);
            ctx.strokeStyle = p.ink; ctx.lineWidth = 1.4; ctx.stroke();
          }
        }
      }

      // Step 2: Slabs appearing floor by floor
      if (phase > 2.0) {
        const levels = [0.75, 1.52, 2.3];
        for (let li = 0; li < levels.length; li++) {
          if (phase > 2.0 + li * 0.25) {
            const z = levels[li];
            const pts = [
              isoProj(-1.32, -1.32, z, cx, cy, sc),
              isoProj(1.32, -1.32, z, cx, cy, sc),
              isoProj(1.32, 1.32, z, cx, cy, sc),
              isoProj(-1.32, 1.32, z, cx, cy, sc)
            ];
            drawPoly(pts, p.ink, p.fill, 1.2);
          }
        }
      }

      // Step 3: Clash check verified
      if (phase > 3.0) {
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillStyle = p.pulse;
        ctx.fillText("✓ MODEL VERIFIED · 0 CLASHES", split + 16, 48);
      }

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("LIVE AUTO-BUILD · CLICK TO REPLAY", 10, 18);
    }

    // MODE 5: Dynamo for Revit Visual Script (Balanced 4-Column, 7-Node Parametric Graph)
    function drawDynamoGraph(t, p) {
      const sliderVal = pointerActive
        ? Math.max(0.08, Math.min(0.95, pointerX))
        : 0.5 + Math.sin(t * 0.9) * 0.36;
      const angleDeg = Math.round(15 + sliderVal * 95);
      const countVal = Math.round(6 + sliderVal * 10);

      // Subtle Dynamo dot-grid canvas background
      ctx.fillStyle = p.faint;
      for (let gx = 16; gx < cw - 10; gx += 22) {
        for (let gy = 30; gy < ch - 10; gy += 22) {
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      // Helper to draw a Dynamo-style node card with header + ports
      function drawDynNode(x, y, w, h, title, inPorts, outPorts, accentHeader) {
        ctx.fillStyle = p.card;
        ctx.strokeStyle = accentHeader ? p.pulse : p.ink;
        ctx.lineWidth = accentHeader ? 1.4 : 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, 6);
        else ctx.rect(x, y, w, h);
        ctx.fill();
        ctx.stroke();

        // Header bar
        ctx.fillStyle = accentHeader ? p.pulse : p.fill;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, 19, [6, 6, 0, 0]);
        else ctx.rect(x, y, w, 19);
        ctx.fill();

        ctx.fillStyle = accentHeader ? "#ffffff" : p.ink;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText(title, x + 7, y + 12.5);

        ctx.font = '9px "JetBrains Mono", monospace';
        const inPts = [];
        for (let i = 0; i < inPorts.length; i++) {
          const py = y + 31 + i * 16;
          ctx.fillStyle = p.mid;
          ctx.fillText(inPorts[i], x + 7, py + 3);
          ctx.beginPath(); ctx.arc(x, py, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = p.ink; ctx.fill();
          inPts.push([x, py]);
        }

        const outPts = [];
        for (let i = 0; i < outPorts.length; i++) {
          const py = y + 31 + i * 16;
          ctx.fillStyle = p.mid;
          const tw = ctx.measureText(outPorts[i]).width;
          ctx.fillText(outPorts[i], x + w - tw - 7, py + 3);
          ctx.beginPath(); ctx.arc(x + w, py, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = accentHeader ? p.pulse : p.ink; ctx.fill();
          outPts.push([x + w, py]);
        }
        return { inPts: inPts, outPts: outPts };
      }

      function drawWire(a, b, idx) {
        const mx = (a[0] + b[0]) * 0.5;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.bezierCurveTo(mx, a[1], mx, b[1], b[0], b[1]);
        ctx.strokeStyle = p.mid;
        ctx.lineWidth = 1.15;
        ctx.stroke();

        const u = (t * 0.52 + idx * 0.19) % 1;
        const mt = 1 - u;
        const px = mt*mt*mt*a[0] + 3*mt*mt*u*mx + 3*mt*u*u*mx + u*u*u*b[0];
        const py = mt*mt*mt*a[1] + 3*mt*mt*u*a[1] + 3*mt*u*u*b[1] + u*u*u*b[1];
        ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = p.pulse; ctx.fill();
      }

      // Perfectly balanced 4-column edge-to-edge layout
      const padX = 12;
      const colGap = Math.max(18, Math.min(34, cw * 0.045));
      const usableW = cw - padX * 2 - colGap * 3;
      const w1 = usableW * 0.23;
      const w2 = usableW * 0.24;
      const w3 = usableW * 0.23;
      const w4 = usableW * 0.30;

      const x1 = padX;
      const x2 = x1 + w1 + colGap;
      const x3 = x2 + w2 + colGap;
      const x4 = x3 + w3 + colGap;

      const topY = 34;
      const areaH = ch - 46;

      // Column 1: 3 Input Nodes (Slider, Floor Count, Code Block)
      const n1 = drawDynNode(x1, topY + areaH * 0.02, w1, 56, "Number Slider", [], [angleDeg + "°"], true);
      const trackX = x1 + 8, trackY = topY + areaH * 0.02 + 43, trackW = w1 - 16;
      ctx.strokeStyle = p.faint; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(trackX, trackY); ctx.lineTo(trackX + trackW, trackY); ctx.stroke();
      ctx.strokeStyle = p.pulse;
      ctx.beginPath(); ctx.moveTo(trackX, trackY); ctx.lineTo(trackX + trackW * sliderVal, trackY); ctx.stroke();
      ctx.beginPath(); ctx.arc(trackX + trackW * sliderVal, trackY, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = p.pulse; ctx.fill();

      const n2 = drawDynNode(x1, topY + areaH * 0.38, w1, 44, "Floor Count", [], [String(countVal)], false);
      const n3 = drawDynNode(x1, topY + areaH * 0.70, w1, 46, "Code Block", [], ["0..#n..3.6"], false);

      // Column 2: 2 Geometry / Level Nodes
      const n4 = drawDynNode(x2, topY + areaH * 0.14, w2, 62, "PolyCurve.Rotate", ["deg", "cnt"], ["curves"], false);
      const n5 = drawDynNode(x2, topY + areaH * 0.58, w2, 54, "Level.ByElev", ["elev"], ["levels"], false);

      // Column 3: Surface & Frame Node
      const n6 = drawDynNode(x3, topY + areaH * 0.32, w3, 74, "Surface.ByLoft", ["curves", "levels"], ["surf", "ribs"], false);

      // Column 4: Revit Output + Live Parametric Preview
      const n7H = Math.min(164, areaH * 0.78);
      const n7Y = topY + (areaH - n7H) * 0.5;
      const n7 = drawDynNode(x4, n7Y, w4, n7H, "Revit.BySurface", ["surf", "ribs"], ["BIM"], false);

      // Connect all 7 wires
      drawWire(n1.outPts[0], n4.inPts[0], 0);
      drawWire(n2.outPts[0], n4.inPts[1], 1);
      drawWire(n3.outPts[0], n5.inPts[0], 2);
      drawWire(n4.outPts[0], n6.inPts[0], 3);
      drawWire(n5.outPts[0], n6.inPts[1], 4);
      drawWire(n6.outPts[0], n7.inPts[0], 5);
      drawWire(n6.outPts[1], n7.inPts[1], 6);

      // Live parametric loft preview inside Revit.BySurface node
      const px0 = x4 + 10, py0 = n7Y + 56, pw = w4 - 20, ph = n7H - 66;
      ctx.strokeStyle = p.faint; ctx.lineWidth = 0.8;
      ctx.strokeRect(px0, py0, pw, ph);
      for (let i = 0; i < countVal; i++) {
        const f = i / Math.max(1, countVal - 1);
        const y = py0 + ph - 7 - f * (ph - 14);
        const shift = Math.sin(f * Math.PI * (angleDeg / 45) + t) * (pw * 0.23);
        const half = (pw * 0.28) * (1 - f * 0.24);
        ctx.beginPath();
        ctx.moveTo(px0 + pw * 0.5 + shift - half, y);
        ctx.lineTo(px0 + pw * 0.5 + shift + half, y);
        ctx.strokeStyle = i % 2 === 0 ? p.ink : p.pulse;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("DYNAMO FOR REVIT · 7-NODE PARAMETRIC GRAPH · MOVE MOUSE TO SLIDE", 10, 18);
    }

    // MODE 6: Architectural Design Process (Hand Sketch -> Concept Massing -> BIM Development)
    function drawDesignProcess(t, p) {
      const isLight = document.body.classList.contains("theme-light");
      const stages = [
        { num: "01", title: "HAND SKETCH", sub: "Form Finding · Freehand" },
        { num: "02", title: "CONCEPT", sub: "Massing · Spatial Study" },
        { num: "03", title: "DEVELOPMENT", sub: "BIM LOD 400 · Technical" }
      ];
      const pad = 10;
      const gap = 16;
      const boxW = (cw - pad * 2 - gap * 2) / 3;
      const boxY = 30;
      const boxH = ch - 42;

      let activeStage = Math.floor((t * 0.42) % 3);
      if (pointerActive) {
        activeStage = Math.max(0, Math.min(2, Math.floor(pointerX * 3)));
      }

      for (let i = 0; i < 3; i++) {
        const bx = pad + i * (boxW + gap);
        const isAct = i === activeStage;

        // Stage container card (high clarity for both active and idle states)
        ctx.fillStyle = isAct
          ? (isLight ? "rgba(37, 99, 235, 0.06)" : "rgba(96, 165, 250, 0.08)")
          : p.fill;
        ctx.strokeStyle = isAct ? p.pulse : p.mid;
        ctx.lineWidth = isAct ? 1.5 : 0.9;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, boxY, boxW, boxH, 8);
        else ctx.rect(bx, boxY, boxW, boxH);
        ctx.fill();
        ctx.stroke();

        // Stage header
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.fillStyle = isAct ? p.pulse : p.ink;
        ctx.fillText(stages[i].num + " · " + stages[i].title, bx + 11, boxY + 21);

        // Subtle divider below header
        ctx.beginPath();
        ctx.moveTo(bx + 10, boxY + 29);
        ctx.lineTo(bx + boxW - 10, boxY + 29);
        ctx.strokeStyle = p.faint;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Stage footer caption (100% English, crisp contrast)
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillStyle = isAct ? p.ink : p.mid;
        ctx.fillText(stages[i].sub, bx + 11, boxY + boxH - 12);

        const cx = bx + boxW * 0.5;
        const cy = boxY + boxH * 0.53;
        const sc = Math.min(boxW, boxH) * 0.35;

        if (i === 0) {
          // 01: Expressive architectural hand sketch (cantilevered pavilion + site contour + sun gesture)
          const prog = isAct ? Math.min(1, ((t * 0.95) % 1.8) / 1.1) : 1;

          // Ground horizon double sketch stroke
          ctx.strokeStyle = isAct ? p.ink : p.mid;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cx - sc * 1.18, cy + sc * 0.56);
          ctx.quadraticCurveTo(cx, cy + sc * 0.5, cx + sc * 1.18, cy + sc * 0.58);
          ctx.stroke();

          // Cantilevered architectural roof sketch (animated stroke)
          ctx.strokeStyle = isAct ? p.ink : p.mid;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          const pts = 26;
          const lim = Math.max(3, Math.floor(pts * prog));
          let tipX = cx, tipY = cy;
          for (let s = 0; s <= lim; s++) {
            const u = s / pts;
            const sx = cx - sc * 1.05 + u * sc * 2.15;
            const sy = cy - sc * 0.1 - Math.sin(u * Math.PI * 0.92) * sc * 0.62 + Math.sin(u * 13) * 1.1;
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
            tipX = sx; tipY = sy;
          }
          ctx.stroke();

          // Secondary gesture curve (interior vault / glazing arc)
          ctx.strokeStyle = isAct ? p.pulse : p.mid;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx - sc * 0.85, cy + sc * 0.52);
          ctx.bezierCurveTo(cx - sc * 0.25, cy - sc * 0.45, cx + sc * 0.3, cy - sc * 0.35, cx + sc * 0.9, cy + sc * 0.52);
          ctx.stroke();

          // Vertical sketch mullions & ground hatching
          ctx.strokeStyle = p.mid;
          ctx.lineWidth = 0.85;
          for (let m = -2; m <= 2; m++) {
            const mx = cx + m * sc * 0.32;
            ctx.beginPath();
            ctx.moveTo(mx, cy - sc * 0.08);
            ctx.lineTo(mx, cy + sc * 0.52);
            ctx.stroke();
          }
          ctx.strokeStyle = p.faint;
          for (let h = -4; h <= 4; h++) {
            ctx.beginPath();
            ctx.moveTo(cx + h * sc * 0.24, cy + sc * 0.56);
            ctx.lineTo(cx + h * sc * 0.24 - 6, cy + sc * 0.74);
            ctx.stroke();
          }
          if (isAct) {
            ctx.beginPath(); ctx.arc(tipX, tipY, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = p.pulse; ctx.fill();
          }
        } else if (i === 1) {
          // 02: Crisp Isometric Multi-Volume Concept Massing
          const lift = isAct ? Math.sin(t * 2.1) * 0.14 : 0;
          const isc = sc * 0.46;
          const baseY = cy + sc * 0.48;

          // Base podium volume
          const b1 = [
            isoProj(-1.2, -0.75, 0, cx, baseY, isc),
            isoProj(1.2, -0.75, 0, cx, baseY, isc),
            isoProj(1.2, 0.75, 0, cx, baseY, isc),
            isoProj(-1.2, 0.75, 0, cx, baseY, isc)
          ];
          const t1 = [
            isoProj(-1.2, -0.75, 0.85, cx, baseY, isc),
            isoProj(1.2, -0.75, 0.85, cx, baseY, isc),
            isoProj(1.2, 0.75, 0.85, cx, baseY, isc),
            isoProj(-1.2, 0.75, 0.85, cx, baseY, isc)
          ];
          drawPoly(b1, p.mid, p.fill, 0.9);
          drawPoly(t1, p.ink, p.fill, 1.2);
          for (let k = 0; k < 4; k++) {
            ctx.beginPath(); ctx.moveTo(b1[k][0], b1[k][1]); ctx.lineTo(t1[k][0], t1[k][1]);
            ctx.strokeStyle = p.ink; ctx.lineWidth = 1; ctx.stroke();
          }

          // Upper cantilevered massing block
          const z2 = 1.05 + lift;
          const b2 = [
            isoProj(-0.55, -0.6, z2, cx, baseY, isc),
            isoProj(1.15, -0.6, z2, cx, baseY, isc),
            isoProj(1.15, 0.45, z2, cx, baseY, isc),
            isoProj(-0.55, 0.45, z2, cx, baseY, isc)
          ];
          const t2 = [
            isoProj(-0.55, -0.6, z2 + 0.75, cx, baseY, isc),
            isoProj(1.15, -0.6, z2 + 0.75, cx, baseY, isc),
            isoProj(1.15, 0.45, z2 + 0.75, cx, baseY, isc),
            isoProj(-0.55, 0.45, z2 + 0.75, cx, baseY, isc)
          ];
          drawPoly(b2, p.mid, null, 0.85);
          drawPoly(t2, isAct ? p.pulse : p.ink, p.fill, 1.35);
          for (let k = 0; k < 4; k++) {
            ctx.beginPath(); ctx.moveTo(b2[k][0], b2[k][1]); ctx.lineTo(t2[k][0], t2[k][1]);
            ctx.strokeStyle = isAct ? p.pulse : p.ink; ctx.lineWidth = 1.05; ctx.stroke();
          }
        } else {
          // 03: Crisp Architectural Technical BIM Plan + Grid Bubbles + Dimensions
          const gw = sc * 1.95, gh = sc * 1.22;
          const gx0 = cx - gw * 0.5, gy0 = cy - gh * 0.44;
          const gridLabels = ["A", "B", "C", "D"];

          // Structural grids + circular bubbles
          ctx.font = '8.5px "JetBrains Mono", monospace';
          for (let c = 0; c <= 3; c++) {
            const x = gx0 + (gw / 3) * c;
            ctx.strokeStyle = p.faint; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(x, gy0 - 12); ctx.lineTo(x, gy0 + gh + 10); ctx.stroke();
            ctx.beginPath(); ctx.arc(x, gy0 + gh + 16, 6, 0, Math.PI * 2);
            ctx.strokeStyle = p.mid; ctx.stroke();
            ctx.fillStyle = p.mid;
            ctx.fillText(gridLabels[c], x - 2.6, gy0 + gh + 19);
          }
          for (let r = 0; r <= 2; r++) {
            const y = gy0 + (gh / 2) * r;
            ctx.strokeStyle = p.faint; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(gx0 - 8, y); ctx.lineTo(gx0 + gw + 8, y); ctx.stroke();
          }

          // Double-line exterior architectural walls
          ctx.strokeStyle = p.ink; ctx.lineWidth = 2;
          ctx.strokeRect(gx0, gy0, gw, gh);
          ctx.strokeStyle = p.mid; ctx.lineWidth = 0.9;
          ctx.strokeRect(gx0 + 3, gy0 + 3, gw - 6, gh - 6);

          // Interior partition & structural columns
          ctx.strokeStyle = p.ink; ctx.lineWidth = 1.1;
          ctx.strokeRect(gx0 + gw / 3, gy0, gw / 3, gh * 0.5);
          for (let c = 0; c <= 3; c++) {
            const x = gx0 + (gw / 3) * c;
            ctx.fillStyle = isAct ? p.pulse : p.ink;
            ctx.fillRect(x - 2.5, gy0 - 2.5, 5, 5);
            ctx.fillRect(x - 2.5, gy0 + gh - 2.5, 5, 5);
          }

          // Crisp dimension line with ticks
          const dy = gy0 - 16;
          ctx.strokeStyle = isAct ? p.pulse : p.mid; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(gx0, dy); ctx.lineTo(gx0 + gw, dy);
          ctx.moveTo(gx0, dy - 3); ctx.lineTo(gx0, dy + 3);
          ctx.moveTo(gx0 + gw, dy - 3); ctx.lineTo(gx0 + gw, dy + 3);
          ctx.stroke();
          ctx.font = '9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = isAct ? p.pulse : p.ink;
          ctx.fillText("18.00m · LOD 400", gx0 + gw * 0.16, dy - 5);
        }

        // Crisp progression arrow between stages
        if (i < 2) {
          const ax1 = bx + boxW + 2;
          const ax2 = bx + boxW + gap - 2;
          const ay = boxY + boxH * 0.5;
          ctx.beginPath();
          ctx.moveTo(ax1, ay); ctx.lineTo(ax2, ay);
          ctx.strokeStyle = i === activeStage ? p.pulse : p.mid;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ax2 - 4, ay - 3.5); ctx.lineTo(ax2, ay); ctx.lineTo(ax2 - 4, ay + 3.5);
          ctx.stroke();
        }
      }

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("ARCHITECTURAL DESIGN PROCESS · HOVER EACH STAGE", 10, 18);
    }

    // MODE 7: ISO 19650 9-Stage BIM Information Management Lifecycle (Clean 3-Phase Diagram)
    function drawIso19650(t, p) {
      const isLight = document.body.classList.contains("theme-light");
      const stages = [
        { num: "01", title: "Need & Scope", tag: "DEFINE", cde: 0 },
        { num: "02", title: "EIR / OIR", tag: "DEFINE", cde: 0 },
        { num: "03", title: "Tender BEP", tag: "TENDER", cde: 0 },
        { num: "04", title: "Appointment", tag: "CONTRACT", cde: 1 },
        { num: "05", title: "Mobilisation", tag: "CDE INIT", cde: 1 },
        { num: "06", title: "BIM Model", tag: "WIP", cde: 1 },
        { num: "07", title: "Clash & QA", tag: "SHARED", cde: 2 },
        { num: "08", title: "Delivery", tag: "PUBLISHED", cde: 3 },
        { num: "09", title: "Archive / AIM", tag: "ARCHIVED", cde: 3 }
      ];
      const phaseLabels = ["DEFINE", "PRODUCE", "DELIVER"];

      const phaseColW = cw < 480 ? 0 : 62;
      const padL = 10 + phaseColW;
      const padR = 10;
      const padTop = 30;
      const padBot = 34;
      const gapX = 18;
      const gapY = 14;
      const cols = 3, rows = 3;
      const cellW = (cw - padL - padR - gapX * (cols - 1)) / cols;
      const cellH = (ch - padTop - padBot - gapY * (rows - 1)) / rows;

      const boxes = [];
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const x = padL + c * (cellW + gapX);
        const y = padTop + r * (cellH + gapY);
        boxes.push({ x: x, y: y, r: r, c: c, cx: x + cellW * 0.5, cy: y + cellH * 0.5 });
      }

      let activeIdx = Math.floor((t * 0.85) % 9);
      if (pointerActive) {
        const mx = pointerX * cw;
        const my = pointerY * ch;
        for (let i = 0; i < 9; i++) {
          const b = boxes[i];
          if (mx >= b.x && mx <= b.x + cellW && my >= b.y && my <= b.y + cellH) {
            activeIdx = i;
            break;
          }
        }
      }

      // Draw left Phase swimlane markers
      if (phaseColW > 0) {
        for (let r = 0; r < 3; r++) {
          const y = padTop + r * (cellH + gapY);
          const isRowAct = Math.floor(activeIdx / 3) === r;
          ctx.fillStyle = isRowAct ? p.pulse : p.faint;
          ctx.fillRect(10, y + 6, 2.5, cellH - 12);
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.fillStyle = isRowAct ? p.pulse : p.mid;
          ctx.fillText(phaseLabels[r], 18, y + cellH * 0.5 + 3);
        }
      }

      // Draw crisp directional connectors with arrowheads
      for (let i = 0; i < 8; i++) {
        const a = boxes[i];
        const b = boxes[i + 1];
        const passed = i < activeIdx;
        const isCurrentLink = i === activeIdx - 1;
        ctx.strokeStyle = passed ? p.pulse : p.mid;
        ctx.lineWidth = isCurrentLink ? 1.8 : (passed ? 1.3 : 0.9);
        ctx.beginPath();
        if (a.r === b.r) {
          const x1 = a.x + cellW;
          const x2 = b.x - 2;
          ctx.moveTo(x1, a.cy);
          ctx.lineTo(x2, b.cy);
          ctx.stroke();
          // Arrowhead
          ctx.beginPath();
          ctx.moveTo(x2 - 4, b.cy - 3);
          ctx.lineTo(x2, b.cy);
          ctx.lineTo(x2 - 4, b.cy + 3);
          ctx.stroke();
        } else {
          // Clean stepped connector from end of row to start of next row
          const midY = a.y + cellH + gapY * 0.5;
          ctx.moveTo(a.cx, a.y + cellH);
          ctx.lineTo(a.cx, midY);
          ctx.lineTo(b.cx, midY);
          ctx.lineTo(b.cx, b.y - 2);
          ctx.stroke();
          // Downward arrowhead
          ctx.beginPath();
          ctx.moveTo(b.cx - 3, b.y - 5);
          ctx.lineTo(b.cx, b.y - 1);
          ctx.lineTo(b.cx + 3, b.y - 5);
          ctx.stroke();
        }
      }

      // Draw the 9 stage cards (refined architectural contrast, no washed-out fill)
      for (let i = 0; i < 9; i++) {
        const s = stages[i];
        const b = boxes[i];
        const isAct = i === activeIdx;
        const isDone = i < activeIdx;

        ctx.fillStyle = isAct
          ? (isLight ? "rgba(37, 99, 235, 0.1)" : "rgba(96, 165, 250, 0.16)")
          : p.card;
        ctx.strokeStyle = isAct ? p.pulse : (isDone ? p.ink : p.mid);
        ctx.lineWidth = isAct ? 1.6 : (isDone ? 1.1 : 0.8);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(b.x, b.y, cellW, cellH, 6);
        else ctx.rect(b.x, b.y, cellW, cellH);
        ctx.fill();
        ctx.stroke();

        // Number badge pill on top-left
        const badgeW = 22, badgeH = 15;
        ctx.fillStyle = isAct ? p.pulse : (isDone ? p.ink : p.faint);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(b.x + 7, b.y + 7, badgeW, badgeH, 3);
        else ctx.rect(b.x + 7, b.y + 7, badgeW, badgeH);
        ctx.fill();

        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = (isAct || isDone) ? (isLight && isDone && !isAct ? "#ffffff" : (isAct ? "#ffffff" : "#0a0b0e")) : p.ink;
        ctx.fillText(s.num, b.x + 12, b.y + 18);

        // Stage title (high clarity)
        ctx.font = '600 10.5px "Inter", sans-serif';
        ctx.fillStyle = isAct ? p.ink : (isDone ? p.ink : p.mid);
        ctx.fillText(s.title, b.x + 34, b.y + 18.5);

        // CDE / Gate status subtitle
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.fillStyle = isAct ? p.pulse : p.mid;
        ctx.fillText(s.tag, b.x + 8, b.y + cellH - 8);

        // Checkmark for completed stages
        if (isDone) {
          ctx.fillStyle = p.pulse;
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText("✓", b.x + cellW - 15, b.y + cellH - 8);
        }
      }

      // Header
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = p.mid;
      ctx.fillText("ISO 19650 · 9-STAGE BIM INFORMATION MANAGEMENT", 10, 18);

      // Bottom CDE Gate Bar: PRE-BIM -> WIP -> SHARED -> PUBLISHED
      const gates = ["01–03 PRE-BIM", "04–06 WIP", "07 SHARED", "08–09 PUBLISHED"];
      const activeGate = stages[activeIdx].cde;
      const barY = ch - 11;
      let gx = 10;
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      for (let g = 0; g < gates.length; g++) {
        const isG = g === activeGate;
        ctx.fillStyle = isG ? p.pulse : p.mid;
        const lbl = (isG ? "● " : "○ ") + gates[g];
        ctx.fillText(lbl, gx, barY);
        gx += ctx.measureText(lbl).width + 16;
      }
    }

    function renderParametric(now) {
      animId = requestAnimationFrame(renderParametric);
      if (!isHeroVisible || cw < 10) return;

      const elapsed = (now - modeStartTime) * 0.001;
      const p = getPalette();
      ctx.clearRect(0, 0, cw, ch);

      if (activeMode === "tower") {
        drawTwistTower(elapsed, p);
      } else if (activeMode === "facade") {
        drawKineticFacade(elapsed, p);
      } else if (activeMode === "dynamo") {
        drawDynamoGraph(elapsed, p);
      } else if (activeMode === "nodes") {
        drawNodeGraph(elapsed, p);
      } else if (activeMode === "design") {
        drawDesignProcess(elapsed, p);
      } else if (activeMode === "iso") {
        drawIso19650(elapsed, p);
      } else {
        drawTerminalBuild(elapsed, p);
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
      stopAutoFlipPermanently();
      if (pageFlip) pageFlip.flipNext();
    } else if (e.key === "ArrowLeft") {
      stopAutoFlipPermanently();
      if (pageFlip) pageFlip.flipPrev();
    } else if (e.key === "Escape") {
      toggleThumbs(false);
    }
  });

  // Auto-flip Portfolio Book on scroll into view; stop permanently on any user interaction
  let autoFlipTimer = null;
  let autoFlipStartDelay = null;
  let userInteractedWithBook = false;

  function clearAutoFlipTimers() {
    if (autoFlipStartDelay) {
      clearTimeout(autoFlipStartDelay);
      autoFlipStartDelay = null;
    }
    if (autoFlipTimer) {
      clearInterval(autoFlipTimer);
      autoFlipTimer = null;
    }
  }

  function stopAutoFlipPermanently() {
    userInteractedWithBook = true;
    clearAutoFlipTimers();
  }

  function startAutoFlip() {
    if (userInteractedWithBook || autoFlipTimer || autoFlipStartDelay) return;
    autoFlipStartDelay = setTimeout(function () {
      autoFlipStartDelay = null;
      if (userInteractedWithBook || !pageFlip) return;
      if (currentPageIndex < TOTAL_PAGES - 1) {
        try { pageFlip.flipNext(); } catch (_) {}
      }
      autoFlipTimer = setInterval(function () {
        if (userInteractedWithBook || !pageFlip) {
          clearAutoFlipTimers();
          return;
        }
        if (currentPageIndex >= TOTAL_PAGES - 1) {
          clearAutoFlipTimers();
          return;
        }
        try { pageFlip.flipNext(); } catch (_) {}
      }, 2800);
    }, 900);
  }

  if (viewerShell) {
    ["pointerdown", "mousedown", "touchstart", "wheel"].forEach(function (evtName) {
      viewerShell.addEventListener(evtName, stopAutoFlipPermanently, { passive: true, capture: true });
    });
  }

  const portfolioSec = document.getElementById("portfolio");
  if (portfolioSec && "IntersectionObserver" in window) {
    const pfObserver = new IntersectionObserver(function (entries) {
      if (userInteractedWithBook) return;
      if (entries[0].isIntersecting) {
        startAutoFlip();
      } else {
        clearAutoFlipTimers();
      }
    }, { threshold: 0.35 });
    pfObserver.observe(portfolioSec);
  }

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
